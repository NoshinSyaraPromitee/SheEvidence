from supabase import create_client, Client
from .config import settings

# We MUST pass the service key as the second argument
supabase: Client = create_client(
    supabase_url=settings.supabase_url, 
    supabase_key=settings.supabase_service_key
)