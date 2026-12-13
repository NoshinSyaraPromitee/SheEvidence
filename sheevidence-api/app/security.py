"""Security helpers: input cleaning, rate limiting, logging, alerts and safe response headers."""
import hashlib
import json
import logging
import re
import sys
import threading
import time
import unicodedata
import uuid
from collections import defaultdict, deque

import httpx
from fastapi import HTTPException, Request

from .config import ALERT_WEBHOOK_URL, APP_VERSION

# ---------------- logging (one JSON line per event, never request bodies) ----------------


class _Json(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        out = {"t": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(record.created)), "level": record.levelname, "msg": record.getMessage()}
        out.update(getattr(record, "extra_fields", {}))
        if record.exc_info:
            out["error"] = self.formatException(record.exc_info)[-2000:]
        return json.dumps(out, ensure_ascii=False, default=str)


log = logging.getLogger("sheevidence")
if not log.handlers:
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(_Json())
    log.addHandler(h)
    log.setLevel(logging.INFO)
    log.propagate = False


def event(level: int, msg: str, **fields) -> None:
    log.log(level, msg, extra={"extra_fields": fields})


def user_tag(user_id: str | None) -> str | None:
    """A short one-way tag, so logs can group one user's requests without storing who they are."""
    return hashlib.sha256(user_id.encode()).hexdigest()[:12] if user_id else None


# ---------------- alerts (Discord or Slack webhook), at most one per kind every 5 minutes ----------------
_last_alert: dict[str, float] = {}
_alert_lock = threading.Lock()


def alert(kind: str, message: str) -> None:
    event(logging.ERROR, "ALERT", kind=kind, detail=message[:500])
    if not ALERT_WEBHOOK_URL:
        return
    with _alert_lock:
        if time.time() - _last_alert.get(kind, 0) < 300:
            return
        _last_alert[kind] = time.time()
    text = f"[SheEvidence {APP_VERSION}] {kind}: {message[:900]}"

    def send() -> None:
        try:
            httpx.post(ALERT_WEBHOOK_URL, json={"content": text, "text": text}, timeout=10)
        except Exception:
            event(logging.WARNING, "alert webhook failed", kind=kind)

    threading.Thread(target=send, daemon=True).start()


# ---------------- input cleaning ----------------
# C0 controls and bidi override characters (used to disguise text). Joiners used by Bangla and Urdu are kept.
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")
_TAGS = re.compile(r"[<>]")
_BAD_NAME = re.compile(r'[\\/:*?"<>|\x00-\x1f]')


def clean_text(value: str, max_len: int = 200_000) -> str:
    """Free text (stories, statements, corrected OCR): keep the words exactly, drop invisible control characters."""
    v = unicodedata.normalize("NFC", value or "").replace("\r\n", "\n")
    v = _CONTROL.sub("", v).strip()
    if len(v) > max_len:
        raise ValueError("too long")
    return v


def clean_label(value: str, max_len: int = 120) -> str:
    """Short names and labels: one line, no angle brackets."""
    v = clean_text(value, 10_000).replace("\n", " ")
    v = re.sub(r"\s+", " ", _TAGS.sub("", v)).strip()
    return v[:max_len]


def clean_filename(name: str | None) -> str:
    base = (name or "file").replace("\\", "/").split("/")[-1]
    base = _BAD_NAME.sub("_", clean_label(base, 200)).strip(" .")
    return base[:120] or "file"


# ---------------- rate limiting (sliding window, per IP and per user) ----------------
class RateLimiter:
    def __init__(self) -> None:
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def check(self, key: str, limit: int, window: int) -> int:
        """Returns 0 if allowed, otherwise the seconds to wait."""
        now = time.time()
        with self.lock:
            q = self.hits[key]
            while q and q[0] <= now - window:
                q.popleft()
            if len(q) >= limit:
                return int(q[0] + window - now) + 1
            q.append(now)
            if len(self.hits) > 50_000:  # keep memory bounded
                for k in [k for k, v in self.hits.items() if not v][:25_000]:
                    del self.hits[k]
            return 0


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown")


def enforce(key: str, limit: int, window: int) -> None:
    wait = limiter.check(key, limit, window)
    if wait:
        event(logging.WARNING, "rate limited", key=key.split(":")[0])
        raise HTTPException(429, "Too many tries. Please wait a minute.", headers={"Retry-After": str(wait)})


SECURITY_HEADERS = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Resource-Policy": "same-site",
}


def new_request_id() -> str:
    return uuid.uuid4().hex[:16]