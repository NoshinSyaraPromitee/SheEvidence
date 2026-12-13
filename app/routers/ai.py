from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel
from ..auth import get_current_user, assert_owns_incident
from ..db import supabase
from ..ai.ocr import run_ocr
from ..ai.timeline import extract_timeline
from ..ai.validate import validate_events
from .incidents import _audit
from ..config import settings

router = APIRouter()

class OcrIn(BaseModel): 
    evidence_id: str

async def _process_ocr(artifact_id: str, object_key: str, mime: str):
    try:
        # 1. Download file from storage
        raw = supabase.storage.from_("evidence").download(object_key)
        
        # 2. Send to LLM
        text = await run_ocr(raw, mime)
        
        # 3. Save success to DB
        supabase.table("ai_artifacts").update({
            "content": {"text": text, "status": "done"}
        }).eq("id", artifact_id).execute()
        
    except Exception as e:
        # Save error to DB if anything fails
        supabase.table("ai_artifacts").update({
            "content": {"status": "error", "error": str(e)}
        }).eq("id", artifact_id).execute()

@router.post("/incidents/{incident_id}/ocr")
async def start_ocr(incident_id: str, body: OcrIn, bg: BackgroundTasks, user_id: str = Depends(get_current_user)):
    assert_owns_incident(incident_id, user_id)
    
    ev = supabase.table("evidence_items").select("*").eq("id", body.evidence_id).eq("incident_id", incident_id).execute()
    if not ev.data: 
        raise HTTPException(404, "Evidence not found")
        
    item = ev.data[0]
    
    art = supabase.table("ai_artifacts").insert({
        "incident_id": incident_id, 
        "evidence_id": body.evidence_id, 
        "artifact_type": "ocr",
        "model_version": settings.llm_model, 
        "content": {"status": "processing"},
    }).execute()
    
    artifact_id = art.data[0]["id"]
    _audit(user_id, "ai.ocr_start", "ai_artifact", artifact_id)
    
    # Start the background task
    bg.add_task(_process_ocr, artifact_id, item["object_key"], item["mime"])
    
    return {"artifact_id": artifact_id, "status": "processing"}

@router.get("/artifacts/{artifact_id}")
def get_artifact(artifact_id: str, user_id: str = Depends(get_current_user)):
    res = supabase.table("ai_artifacts").select("*").eq("id", artifact_id).execute()
    if not res.data: 
        raise HTTPException(404, "Artifact not found")
    return res.data[0]

@router.post("/incidents/{incident_id}/timeline")
async def build_timeline(incident_id: str, user_id: str = Depends(get_current_user)):
    assert_owns_incident(incident_id, user_id)
    
    # Get all OCR artifacts for this incident
    arts = supabase.table("ai_artifacts").select("evidence_id,content").eq("incident_id", incident_id).eq("artifact_type", "ocr").execute()
    if not arts.data: 
        raise HTTPException(400, "No OCR artifacts found. Please upload evidence and run OCR first.")
    
    texts_by_evidence = {}
    for a in arts.data:
        content = a.get("content", {})
        # Only include successful OCR runs that actually have text
        if content.get("status") == "done" and "text" in content:
            texts_by_evidence[a["evidence_id"]] = content["text"]

    if not texts_by_evidence:
        raise HTTPException(400, "OCR failed or found no text. Please check the OCR artifact for errors.")

    # Send texts to the LLM
    raw = await extract_timeline([{"evidence_id": k, "text": v} for k, v in texts_by_evidence.items()])
    
    # Validate that the spans actually exist in the OCR text
    accepted, rejected = validate_events(raw.get("events", []), texts_by_evidence)
    
    # Save the result
    art = supabase.table("ai_artifacts").insert({
        "incident_id": incident_id, 
        "artifact_type": "timeline", 
        "model_version": settings.llm_model,
        "content": {"events": accepted, "rejected": rejected}, 
        "review_status": "needs_user_review",
    }).execute()
    
    return {"artifact_id": art.data[0]["id"], "events": accepted, "rejected": rejected}