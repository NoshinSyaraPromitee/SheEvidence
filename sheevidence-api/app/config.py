import os
from pathlib import Path


def _load_dotenv() -> None:
    """Read .env next to the app (local runs). Real env vars always win."""
    env = Path(__file__).resolve().parent.parent / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")
STORAGE_BUCKET = os.getenv("STORAGE_BUCKET", "evidence")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")

FRONTEND_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
PUBLIC_API_URL = os.getenv("PUBLIC_API_URL", "http://localhost:8000").rstrip("/")

# Local development only: skip Supabase Auth and treat "Bearer dev:<email>" as a signed-in user.
DEV_AUTH = os.getenv("DEV_AUTH", "false").lower() == "true"
if DEV_AUTH and os.getenv("RENDER"):  # Render sets RENDER=true: test sign-in must never run in production
    raise RuntimeError("DEV_AUTH must not be turned on in production")
# Local development only: keep files on disk instead of Supabase Storage.
LOCAL_STORAGE_DIR = os.getenv("LOCAL_STORAGE_DIR", "")
# Signs local file links (only used when LOCAL_STORAGE_DIR is set).
LOCAL_LINK_SECRET = os.getenv("LOCAL_LINK_SECRET", "change-me-local-only")

# Where critical-failure alerts go: a Discord or Slack "incoming webhook" URL. Empty = log only.
ALERT_WEBHOOK_URL = os.getenv("ALERT_WEBHOOK_URL", "")
# Render sets RENDER_GIT_COMMIT on every deploy; shown in /api/health so you can see which version is live.
APP_VERSION = (os.getenv("RENDER_GIT_COMMIT") or "local")[:7]
# The interactive API docs (/docs) are off unless you turn them on for local work.
ENABLE_DOCS = os.getenv("ENABLE_DOCS", "false").lower() == "true"

ALLOWED_MIME = {"image/png", "image/jpeg", "image/webp", "application/pdf"}
MAX_FILE_BYTES = 10 * 1024 * 1024
SIGNED_URL_SECONDS = 300
COMMUNITY_THRESHOLD = 5