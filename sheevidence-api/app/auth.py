import time

import httpx
from fastapi import Header, HTTPException, Request

from .config import DEV_AUTH, SUPABASE_ANON_KEY, SUPABASE_URL
from .security import alert, client_ip, enforce

_cache: dict[str, tuple[float, dict]] = {}


async def current_user(request: Request, authorization: str = Header(default="")) -> dict:
    """Checks the Supabase access token by asking Supabase Auth who it belongs to.
    Every route that uses this only ever sees rows owned by this user's id."""
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not signed in")
    token = authorization[7:].strip()
    if not token or len(token) > 4096:
        raise HTTPException(401, "Not signed in")

    if DEV_AUTH and token.startswith("dev:"):
        email = token[4:] or "dev@example.com"
        import uuid

        user = {"id": str(uuid.uuid5(uuid.NAMESPACE_URL, email)), "email": email}
        request.state.uid = user["id"]
        return user

    hit = _cache.get(token)
    if hit and hit[0] > time.time():
        request.state.uid = hit[1]["id"]
        return hit[1]
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
            )
    except httpx.HTTPError as e:
        alert("auth_unreachable", f"Supabase Auth could not be reached: {type(e).__name__}")
        raise HTTPException(503, "Sign-in service is not answering. Please try again.")
    if r.status_code >= 500:
        alert("auth_unreachable", f"Supabase Auth returned {r.status_code}")
        raise HTTPException(503, "Sign-in service is not answering. Please try again.")
    if r.status_code != 200:
        # Slow down anyone guessing tokens.
        enforce(f"authfail:{client_ip(request)}", 30, 600)
        raise HTTPException(401, "Your sign-in has expired. Please sign in again.")
    data = r.json()
    user = {"id": data["id"], "email": data.get("email") or ""}
    if len(_cache) > 2000:
        _cache.clear()
    _cache[token] = (time.time() + 60, user)
    request.state.uid = user["id"]
    return user