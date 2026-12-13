"""Private file storage: Supabase Storage in production, a local folder for development."""
import hashlib
import hmac
import time
from pathlib import Path
from urllib.parse import quote

import httpx

from .config import (
    LOCAL_LINK_SECRET,
    LOCAL_STORAGE_DIR,
    PUBLIC_API_URL,
    STORAGE_BUCKET,
    SUPABASE_SERVICE_KEY,
    SUPABASE_URL,
)

LOCAL = bool(LOCAL_STORAGE_DIR)
_base = f"{SUPABASE_URL}/storage/v1"
# New secret keys (sb_secret_...) go only in "apikey"; an old service_role JWT also goes in Authorization.
_headers = {"apikey": SUPABASE_SERVICE_KEY}
if SUPABASE_SERVICE_KEY.startswith("eyJ"):
    _headers["Authorization"] = f"Bearer {SUPABASE_SERVICE_KEY}"


def _local_path(key: str) -> Path:
    p = (Path(LOCAL_STORAGE_DIR) / key).resolve()
    if not str(p).startswith(str(Path(LOCAL_STORAGE_DIR).resolve())):
        raise ValueError("bad key")
    return p


def local_sig(key: str, exp: int) -> str:
    return hmac.new(LOCAL_LINK_SECRET.encode(), f"{key}|{exp}".encode(), hashlib.sha256).hexdigest()


def put(key: str, data: bytes, mime: str) -> None:
    if LOCAL:
        p = _local_path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
        return
    r = httpx.post(
        f"{_base}/object/{STORAGE_BUCKET}/{quote(key)}",
        content=data,
        headers={**_headers, "Content-Type": mime, "x-upsert": "false"},
        timeout=60,
    )
    if r.status_code >= 300:
        raise RuntimeError(f"Storage upload failed ({r.status_code}): {r.text[:200]}")


def get(key: str) -> bytes:
    if LOCAL:
        return _local_path(key).read_bytes()
    r = httpx.get(f"{_base}/object/{STORAGE_BUCKET}/{quote(key)}", headers=_headers, timeout=60)
    if r.status_code >= 300:
        raise RuntimeError(f"Storage download failed ({r.status_code})")
    return r.content


def signed_url(key: str, seconds: int, download_name: str | None = None) -> str:
    if LOCAL:
        exp = int(time.time()) + seconds
        return f"{PUBLIC_API_URL}/api/local-files/{quote(key)}?exp={exp}&sig={local_sig(key, exp)}"
    body: dict = {"expiresIn": seconds}
    r = httpx.post(f"{_base}/object/sign/{STORAGE_BUCKET}/{quote(key)}", json=body, headers=_headers, timeout=20)
    if r.status_code >= 300:
        raise RuntimeError(f"Could not make a file link ({r.status_code})")
    url = f"{_base}{r.json()['signedURL']}"
    if download_name:
        url += f"&download={quote(download_name)}"
    return url


def remove(keys: list[str]) -> None:
    if not keys:
        return
    if LOCAL:
        for k in keys:
            _local_path(k).unlink(missing_ok=True)
        return
    httpx.request("DELETE", f"{_base}/object/{STORAGE_BUCKET}", json={"prefixes": keys}, headers=_headers, timeout=30)