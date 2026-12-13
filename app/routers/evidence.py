from fastapi import APIRouter, Depends, UploadFile, File, Header, HTTPException
from ..auth import get_current_user, assert_owns_incident
from ..db import supabase
from ..storage import store_evidence
from .incidents import _audit

router = APIRouter()

@router.post("/incidents/{incident_id}/evidence")
async def upload_evidence(
    incident_id: str,
    file: UploadFile = File(...),
    x_client_sha256: str = Header(None), # Expects hash from the frontend
    user_id: str = Depends(get_current_user),
):
    assert_owns_incident(incident_id, user_id)
    data = await file.read()
    
    try:
        info = store_evidence(incident_id, file.filename, file.content_type, data)
    except ValueError as e:
        raise HTTPException(400, str(e))
        
    row = {"incident_id": incident_id, **info}
    res = supabase.table("evidence_items").insert(row).execute()
    _audit(user_id, "evidence.upload", "evidence_item", res.data[0]["id"])
    
    # Check if the frontend hash matches the server hash
    match_status = x_client_sha256 == info["sha256"] if x_client_sha256 else None
    
    return {**res.data[0], "sha256_match": match_status}

@router.get("/evidence/{evidence_id}/url")
def signed_url(evidence_id: str, user_id: str = Depends(get_current_user)):
    # Fetch evidence and check ownership via the incident table
    res = supabase.table("evidence_items").select("*, incidents!inner(owner_user_id)").eq("id", evidence_id).execute()
    
    if not res.data or res.data[0]["incidents"]["owner_user_id"] != user_id:
        raise HTTPException(404, "Evidence not found")
        
    key = res.data[0]["object_key"]
    # Generate a short-lived signed URL (5 minutes) so the browser can preview it
    url = supabase.storage.from_("evidence").create_signed_url(key, 300)
    return {"signed_url": url["signedURL"]}