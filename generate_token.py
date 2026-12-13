from jose import jwt
from app.config import settings

# Replace this with the User UID you just copied from Supabase
user_id = "2b66580d-ea3e-409e-89db-b73d87c734bf"

payload = {
    "sub": user_id,
    "aud": "authenticated",
    "role": "authenticated"
}

token = jwt.encode(payload, settings.supabase_jwt_secret, algorithm="HS256")
print(f"Bearer {token}")