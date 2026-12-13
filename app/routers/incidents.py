from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from ..auth import get_current_user, assert_owns_incident
from ..db import supabase

router = APIRouter()

# 1. Define the shape of the data coming from the frontend
class IncidentIn(BaseModel):
    category: str
    narrative: Optional[str] = None
    occurred_at: Optional[str] = None
    date_precision: str = "unknown"
    region_code: Optional[str] = None

# 2. Helper function for the Audit Log (we will use this everywhere)
def _audit(actor_id: str, action: str, target_type: str, target_id: str, metadata: dict = None):
    supabase.table("audit_events").insert({
        "actor_id": actor_id,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "metadata": metadata or {},
    }).execute()

# 3. List all incidents for the logged-in user
@router.get("/incidents")
def list_incidents(user_id: str = Depends(get_current_user)):
    # Notice we filter by owner_user_id. The user can ONLY see their own.
    res = supabase.table("incidents") \
        .select("*") \
        .eq("owner_user_id", user_id) \
        .order("created_at", desc=True) \
        .execute()
    return res.data

# 4. Create a new incident
@router.post("/incidents")
def create_incident(body: IncidentIn, user_id: str = Depends(get_current_user)):
    # Convert the Pydantic model to a dictionary and add the user_id
    row = {**body.model_dump(), "owner_user_id": user_id}
    
    res = supabase.table("incidents").insert(row).execute()
    new_incident = res.data[0]
    
    # Log the creation
    _audit(user_id, "incident.create", "incident", new_incident["id"])
    
    return new_incident

# 5. Get a single incident (with ownership check)
@router.get("/incidents/{incident_id}")
def get_incident(incident_id: str, user_id: str = Depends(get_current_user)):
    # This function (from auth.py) throws a 404 or 403 if they don't own it
    assert_owns_incident(incident_id, user_id)
    
    res = supabase.table("incidents").select("*").eq("id", incident_id).execute()
    return res.data[0]

# 6. Delete an incident
@router.delete("/incidents/{incident_id}")
def delete_incident(incident_id: str, user_id: str = Depends(get_current_user)):
    assert_owns_incident(incident_id, user_id)
    
    # Delete the incident (Note: We will add storage deletion later in Day 3 when we have files)
    supabase.table("incidents").delete().eq("id", incident_id).execute()
    
    _audit(user_id, "incident.delete", "incident", incident_id)
    
    return {"deleted": True}