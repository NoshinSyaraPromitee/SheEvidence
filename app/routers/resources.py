from fastapi import APIRouter, Query
from ..db import supabase
router = APIRouter()

@router.get("/resources")
def list_resources(country: str = Query(..., pattern="^(BD|PK)$")):
    return supabase.table("resources").select("*").eq("country", country).execute().data