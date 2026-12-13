import time

import httpx
from fastapi import Header, HTTPException

from .config import DEV_AUTH, SUPABASE_ANON_KEY, SUPABASE_URL

_cache: dict[str, tuple[float, dict]] = {}


async def current_user(authorization: str = Header(default="")) -> dict:
    """Checks the Supabase access token by asking Supabase Auth who it belongs to."""
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not signed in")
    token = authorization[7:].strip()

    if DEV_AUTH and token.startswith("dev:"):
        email = token[4:] or "dev@example.com"
        import uuid

        return {"id": str(uuid.uuid5(uuid.NAMESPACE_URL, email)), "email": email}

    hit = _cache.get(token)
    if hit and hit[0] > time.time():
        return hit[1]
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
        )
    if r.status_code != 200:
        raise HTTPException(401, "Your sign-in has expired. Please sign in again.")
    data = r.json()
    user = {"id": data["id"], "email": data.get("email") or ""}
    if len(_cache) > 2000:
        _cache.clear()
    _cache[token] = (time.time() + 60, user)
    return user