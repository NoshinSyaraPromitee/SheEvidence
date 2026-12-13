from fastapi import Depends, HTTPException, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from .config import settings
from .db import supabase
security = HTTPBearer()
security = HTTPBearer(auto_error=True) 


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    token = credentials.credentials
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
    except JWTError:
        raise HTTPException(401, "Invalid token")
    
    return payload["sub"]

async def get_current_user(authorization: str = Header(...)) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing bearer token")
    token = authorization.removeprefix("Bearer ")
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
    except JWTError:
        raise HTTPException(401, "Invalid token")
    
    return payload["sub"]

def assert_owns_incident(incident_id: str, user_id: str):
    res = supabase.table("incidents").select("id, owner_user_id").eq("id", incident_id).execute()
    if not res.data:
        raise HTTPException(404, "Incident not found")
    if res.data[0]["owner_user_id"] != user_id:
        raise HTTPException(403, "Forbidden: You do not own this incident")