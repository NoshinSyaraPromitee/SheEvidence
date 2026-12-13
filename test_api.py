import httpx
from app.config import settings
from jose import jwt

# Put User A's UID here
user_id = "f05ce8c7-755b-45f0-9dd0-a6a342cd7981"

payload = {"sub": user_id, "aud": "authenticated", "role": "authenticated"}
token = jwt.encode(payload, settings.supabase_jwt_secret, algorithm="HS256")

headers = {
    "Authorization": f"Bearer {token}",
    "Content-Type": "application/json"
}

body = {
    "category": "harassment",
    "narrative": "Test incident via Python script",
    "date_precision": "exact"
}

print("--- Creating Incident ---")
res = httpx.post("http://127.0.0.1:8000/api/incidents", json=body, headers=headers)
print("Status Code:", res.status_code)
print("Response:", res.text)

if res.status_code == 200:
    incident_id = res.json()["id"]
    print(f"\n--- Getting Incident {incident_id} ---")
    res2 = httpx.get(f"http://127.0.0.1:8000/api/incidents/{incident_id}", headers=headers)
    print("Status Code:", res2.status_code)
    print("Response:", res2.text)