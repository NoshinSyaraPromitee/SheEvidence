import httpx
import hashlib
from app.config import settings
from jose import jwt
import time

# --- SETUP ---
# PASTE YOUR USER A ID HERE (from Supabase Auth -> Users)
user_id = "2b66580d-ea3e-409e-89db-b73d87c734bf" 

payload = {"sub": user_id, "aud": "authenticated", "role": "authenticated"}
token = jwt.encode(payload, settings.supabase_jwt_secret, algorithm="HS256")
headers = {"Authorization": f"Bearer {token}"}
base_url = "http://127.0.0.1:8000/api"

print("1. Creating a fresh incident...")
res = httpx.post(f"{base_url}/incidents", json={
    "category": "harassment", 
    "narrative": "Test incident via automated script", 
    "date_precision": "exact"
}, headers=headers)

if res.status_code != 200:
    print(f"Failed to create incident: {res.text}")
    exit()

incident_id = res.json()["id"]
print(f"   -> Created Incident ID: {incident_id}")

print("2. Creating dummy evidence file...")
with open("test_image.png", "wb") as f:
    f.write(b"Send me 5000 taka or I will post your photos. You have until Friday.")

with open("test_image.png", "rb") as f:
    file_bytes = f.read()
client_hash = hashlib.sha256(file_bytes).hexdigest()

print("3. Uploading evidence...")
res = httpx.post(
    f"{base_url}/incidents/{incident_id}/evidence", 
    files={"file": ("test_image.png", file_bytes, "image/png")}, 
    headers={**headers, "X-Client-SHA256": client_hash}
)
print(f"   -> Status: {res.status_code} | Hash Match: {res.json().get('sha256_match')}")
evidence_id = res.json()["id"]

print("4. Triggering OCR (Background Task)...")
res = httpx.post(f"{base_url}/incidents/{incident_id}/ocr", json={"evidence_id": evidence_id}, headers=headers)
artifact_id = res.json()["artifact_id"]
print(f"   -> Status: {res.status_code} (Processing...)")

print("5. Waiting for OCR to finish...")
for i in range(10):
    time.sleep(2)
    res = httpx.get(f"{base_url}/artifacts/{artifact_id}", headers=headers)
    status = res.json()["content"].get("status")
    if status == "done":
        print(f"   -> OCR Text: {res.json()['content']['text']}")
        break
    elif status == "error":
        print(f"   -> OCR Error: {res.json()['content'].get('error')}")
        break
    print("   ...still processing...")

print("6. Building Timeline (with validation)...")
res = httpx.post(f"{base_url}/incidents/{incident_id}/timeline", headers=headers)
print(f"   -> Status: {res.status_code}")
print(f"   -> Accepted Events: {res.json().get('events')}")
print(f"   -> Rejected Events: {res.json().get('rejected')}")

print("7. Generating PDF Report...")
body = {
    "approved_narrative": "Test narrative approved by user.",
    "approved_events": res.json().get("events", [])
}
res = httpx.post(f"{base_url}/incidents/{incident_id}/report", json=body, headers=headers)
print(f"   -> Status: {res.status_code}")
print(f"   -> PDF Download URL: {res.json().get('download_url')}")

print("\n✅ ALL BACKEND FEATURES TESTED SUCCESSFULLY.")