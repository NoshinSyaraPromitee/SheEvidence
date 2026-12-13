import hashlib
from .db import supabase

ALLOWED_MIME = {"image/png", "image/jpeg", "image/webp", "application/pdf"}
MAX_BYTES = 10 * 1024 * 1024  # 10 MB

def store_evidence(incident_id: str, filename: str, mime: str, data: bytes) -> dict:
    if mime not in ALLOWED_MIME:
        raise ValueError("Unsupported file type")
    if len(data) > MAX_BYTES:
        raise ValueError("File too large")
    
    # Compute the server-side hash
    sha = hashlib.sha256(data).hexdigest()
    
    # Create a unique path in the bucket
    key = f"{incident_id}/{sha[:16]}_{filename}"
    
    # Upload to the private 'evidence' bucket
    supabase.storage.from_("evidence").upload(key, data, {"content-type": mime, "upsert": "false"})
    
    return {
        "object_key": key, 
        "sha256": sha, 
        "size_bytes": len(data), 
        "mime": mime, 
        "original_filename": filename
    }