from fastapi import APIRouter, Depends
from pydantic import BaseModel
from ..auth import get_current_user, assert_owns_incident
from ..db import supabase
from ..reports.pdf import build_report
from .incidents import _audit

router = APIRouter()

class ReportIn(BaseModel):
    approved_narrative: str
    approved_events: list[dict]
    template_id: str = "default"

@router.post("/incidents/{incident_id}/report")
def generate_report(incident_id: str, body: ReportIn, user_id: str = Depends(get_current_user)):
    assert_owns_incident(incident_id, user_id)
    inc = supabase.table("incidents").select("*").eq("id", incident_id).execute().data[0]
    ev = supabase.table("evidence_items").select("*").eq("incident_id", incident_id).execute().data
    inc_for_pdf = {**inc, "narrative": body.approved_narrative}
    pdf_bytes = build_report(inc_for_pdf, body.approved_events, ev)
    key = f"reports/{incident_id}/{body.template_id}.pdf"
    supabase.storage.from_("evidence").upload(key, pdf_bytes, {"content-type": "application/pdf", "upsert": "true"})
    exp = supabase.table("report_exports").insert({"incident_id": incident_id, "template_id": body.template_id, "object_key": key}).execute()
    url = supabase.storage.from_("evidence").create_signed_url(key, 600)
    return {"export_id": exp.data[0]["id"], "download_url": url["signedURL"]}