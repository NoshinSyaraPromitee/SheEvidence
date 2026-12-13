"""SheEvidence API (FastAPI).

Security rules that every route follows:
- Every /api route except /api/public/* and /api/health needs a Supabase sign-in.
- Every query filters by the signed-in user's id. "Missing" and "not yours" give the same 404.
- Every query uses parameters (never string-built SQL), so input cannot change a query.
- Text input is cleaned (control and direction-override characters removed, lengths capped).
- Requests are rate limited per IP and per user; logs never contain request bodies."""
import hashlib
import logging
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Any

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import AfterValidator, BaseModel, Field

from . import ai, storage
from .analysis import build_manifest, detect_gaps, explain_scam, find_patterns, sniff_mime
from .auth import current_user
from .config import ALLOWED_MIME, APP_VERSION, COMMUNITY_THRESHOLD, ENABLE_DOCS, FRONTEND_ORIGINS, MAX_FILE_BYTES, SIGNED_URL_SECONDS
from .db import Jsonb, all_rows, close_pool, one, open_pool, run, transaction
from .report import build_pdf
from .resources import RESOURCES
from .security import (
    SECURITY_HEADERS,
    alert,
    clean_filename,
    clean_label,
    clean_text,
    client_ip,
    enforce,
    event,
    new_request_id,
    user_tag,
)

# Cleaned input types: free text keeps its words; labels are one short line with no angle brackets.
Text = Annotated[str, AfterValidator(clean_text)]
Label = Annotated[str, AfterValidator(clean_label)]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        open_pool()
    except Exception as e:
        alert("database_down", f"API could not connect to the database at start: {type(e).__name__}")
        raise
    event(logging.INFO, "api started", version=APP_VERSION, ai=ai.MODEL_NAME)
    yield
    close_pool()


app = FastAPI(
    title="SheEvidence API",
    lifespan=lifespan,
    # Hidden in production: no public docs or schema describing the API.
    docs_url="/api/docs" if ENABLE_DOCS else None,
    redoc_url=None,
    openapi_url="/api/openapi.json" if ENABLE_DOCS else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Client-SHA256"],
    max_age=600,
)


@app.middleware("http")
async def guard(request: Request, call_next):
    """Runs around every request: size limit, per-IP rate limit, logging, safe headers, crash handling."""
    rid = new_request_id()
    start = time.perf_counter()
    ip = client_ip(request)
    try:
        size = int(request.headers.get("content-length") or 0)
    except ValueError:
        size = 0
    is_form = request.headers.get("content-type", "").startswith("multipart/form-data")
    if size > (110 * 1024 * 1024 if is_form else 1024 * 1024):
        response = JSONResponse({"detail": "This is too big to send."}, status_code=413)
    elif request.url.path != "/api/health" and (wait := _ip_limited(ip)):
        response = JSONResponse({"detail": "Too many tries. Please wait a minute."}, status_code=429, headers={"Retry-After": str(wait)})
    else:
        try:
            response = await call_next(request)
        except Exception as e:  # anything unexpected: log it, alert, and give a plain message
            event(logging.ERROR, "unhandled error", request_id=rid, path=_route(request), error=type(e).__name__, exc_info=True)
            alert("server_error", f"{type(e).__name__} on {request.method} {_route(request)} (request {rid})")
            response = JSONResponse({"detail": "Something went wrong on our side.", "request_id": rid}, status_code=500)
    for k, v in SECURITY_HEADERS.items():
        response.headers.setdefault(k, v)
    response.headers["X-Request-ID"] = rid
    ms = round((time.perf_counter() - start) * 1000)
    if request.url.path != "/api/health":
        event(
            logging.WARNING if response.status_code >= 500 else logging.INFO,
            "request",
            request_id=rid,
            method=request.method,
            path=_route(request),
            status=response.status_code,
            ms=ms,
            user=user_tag(getattr(request.state, "uid", None)),
        )
    if ms > 20_000:
        event(logging.WARNING, "slow request", path=_route(request), ms=ms)
    return response


def _ip_limited(ip: str) -> int:
    from .security import limiter

    return limiter.check(f"ip:{ip}", 300, 60)


def _route(request: Request) -> str:
    """The route pattern (e.g. /api/public/shares/{token}), never the real path, so links and ids stay out of logs."""
    r = request.scope.get("route")
    return getattr(r, "path", None) or "unmatched"


@app.exception_handler(RequestValidationError)
async def invalid_input(_request: Request, exc: RequestValidationError):
    fields = sorted({".".join(str(p) for p in e.get("loc", [])[1:]) for e in exc.errors()})
    return JSONResponse({"detail": "Some information isn't right. Please check and try again.", "fields": fields[:10]}, status_code=422)


def limited(bucket: str, limit: int, window: int = 600):
    """A signed-in route with its own per-user limit (for slow or costly actions)."""

    async def dep(user=Depends(current_user)):
        enforce(f"{bucket}:{user['id']}", limit, window)
        return user

    return dep

CATEGORIES = ["harassment", "threats", "digital_abuse", "fraud", "workplace", "other"]
REGIONS = ["dhaka", "chattogram", "rajshahi", "khulna", "barishal", "sylhet", "rangpur", "mymensingh"]
LINK_GONE = "This link is not available."


def now() -> datetime:
    return datetime.now(timezone.utc)


def uid(value: str) -> str:
    try:
        return str(uuid.UUID(value))
    except ValueError:
        raise HTTPException(404, "Not found")


def owned(incident_id: str, user: dict) -> dict:
    inc = one("select * from incidents where id = %s and owner_user_id = %s", (uid(incident_id), user["id"]))
    if not inc:
        raise HTTPException(404, "Incident not found")
    return inc


def custody(conn_or_none, incident_id, evidence_ids, action: str, detail: str | None = None) -> None:
    rows = [(incident_id, e, action, detail) for e in evidence_ids]
    if not rows:
        return
    sql = "insert into custody_events (incident_id, evidence_id, action, detail) values (%s, %s, %s, %s)"
    if conn_or_none is None:
        from .db import pool

        with pool.connection() as conn:
            conn.cursor().executemany(sql, rows)
    else:
        conn_or_none.cursor().executemany(sql, rows)


def evidence_ids(incident_id) -> list:
    return [r["id"] for r in all_rows("select id from evidence_items where incident_id = %s order by created_at", (incident_id,))]


async def read_upload(f: UploadFile) -> tuple[bytes, str]:
    data = await f.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, "This file is bigger than 10 MB.")
    mime = sniff_mime(data)
    if not mime or mime not in ALLOWED_MIME:
        raise HTTPException(415, "This kind of file can't be added.")
    return data, mime


# ---------------- health ----------------
@app.get("/api/health")
def health():
    """Used by Render before sending traffic to a new deploy. Fails (503) if the database can't be reached."""
    try:
        one("select 1 as ok")
    except Exception as e:
        alert("database_down", f"Health check could not reach the database: {type(e).__name__}")
        return JSONResponse({"ok": False}, status_code=503)
    return {"ok": True, "version": APP_VERSION}


# ---------------- browser crash reports (no personal data: kind, short message, route) ----------------
class ClientErrorIn(BaseModel):
    kind: Label = Field(max_length=40)
    message: Label = Field(default="", max_length=300)
    path: Label = Field(default="", max_length=120)


@app.post("/api/client-errors", status_code=204)
def client_error(body: ClientErrorIn, request: Request):
    enforce(f"clienterr:{client_ip(request)}", 20, 600)
    event(logging.WARNING, "browser error", kind=body.kind, message=body.message, page=body.path)
    if body.kind == "crash":
        alert("page_crash", f"A page crashed in the browser: {body.message} on {body.path}")
    return Response(status_code=204)


# ---------------- incidents ----------------
class IncidentIn(BaseModel):
    title: Label = Field(default="", max_length=120)
    category: str = Field(max_length=30)
    narrative: Text = Field(default="", max_length=20000)
    occurred_at: date | None = None
    date_precision: str = Field(default="unknown", max_length=20)
    region_code: str | None = Field(default=None, max_length=20)
    share_anonymized: bool = False
    involved_accounts: list[Label] = Field(default_factory=list, max_length=50)


class IncidentPatch(BaseModel):
    title: Label | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, max_length=30)
    narrative: Text | None = Field(default=None, max_length=20000)
    occurred_at: date | None = None
    date_precision: str | None = Field(default=None, max_length=20)
    region_code: str | None = Field(default=None, max_length=20)
    share_anonymized: bool | None = None
    involved_accounts: list[Label] | None = Field(default=None, max_length=50)


def check_incident_fields(d: dict) -> None:
    if "category" in d and d["category"] not in CATEGORIES:
        raise HTTPException(422, "Unknown type")
    if "date_precision" in d and d["date_precision"] not in ("exact", "approximate", "unknown"):
        raise HTTPException(422, "Unknown date precision")
    if d.get("region_code") not in (None, *REGIONS):
        raise HTTPException(422, "Unknown division")
    if "involved_accounts" in d and d["involved_accounts"] is not None:
        d["involved_accounts"] = [a.strip()[:100] for a in d["involved_accounts"] if a.strip()]


@app.get("/api/incidents")
def list_incidents(user=Depends(current_user)):
    return all_rows("select * from incidents where owner_user_id = %s order by created_at desc", (user["id"],))


@app.post("/api/incidents")
def create_incident(body: IncidentIn, user=Depends(limited("create", 30))):
    d = body.model_dump()
    check_incident_fields(d)
    return one(
        """insert into incidents (owner_user_id, title, category, narrative, occurred_at, date_precision,
           region_code, share_anonymized, involved_accounts)
           values (%(owner)s, %(title)s, %(category)s, %(narrative)s, %(occurred_at)s, %(date_precision)s,
           %(region_code)s, %(share_anonymized)s, %(involved_accounts)s) returning *""",
        {**d, "owner": user["id"]},
    )


@app.get("/api/incidents/{incident_id}")
def get_incident(incident_id: str, user=Depends(current_user)):
    return owned(incident_id, user)


@app.patch("/api/incidents/{incident_id}")
def update_incident(incident_id: str, body: IncidentPatch, user=Depends(current_user)):
    inc = owned(incident_id, user)
    d = body.model_dump(exclude_unset=True)
    check_incident_fields(d)
    allowed = ["title", "category", "narrative", "occurred_at", "date_precision", "region_code", "share_anonymized", "involved_accounts"]
    sets = [k for k in allowed if k in d]
    if not sets:
        return inc
    sql = "update incidents set " + ", ".join(f"{k} = %({k})s" for k in sets) + ", updated_at = now() where id = %(id)s returning *"
    return one(sql, {**d, "id": inc["id"]})


@app.delete("/api/incidents/{incident_id}")
def delete_incident(incident_id: str, user=Depends(limited("delete", 20))):
    inc = owned(incident_id, user)
    keys = [r["object_key"] for r in all_rows("select object_key from evidence_items where incident_id = %s", (inc["id"],))]
    keys += [r["object_key"] for r in all_rows("select object_key from witness_files where incident_id = %s", (inc["id"],))]
    keys += [r["object_key"] for r in all_rows("select object_key from report_exports where incident_id = %s", (inc["id"],))]
    run("delete from incidents where id = %s and owner_user_id = %s", (inc["id"], user["id"]))  # cascades to everything linked
    try:
        storage.remove(keys)
    except Exception as e:
        alert("storage_error", f"Files of a deleted record could not be removed: {type(e).__name__}")
    return {"deleted": True}


# ---------------- evidence ----------------
def evidence_out(r: dict) -> dict:
    return {k: r[k] for k in ("id", "incident_id", "object_key", "original_filename", "mime", "size_bytes", "sha256", "sha256_client", "sha256_match", "created_at")}


@app.get("/api/incidents/{incident_id}/evidence")
def list_evidence(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return [evidence_out(r) for r in all_rows("select * from evidence_items where incident_id = %s order by created_at", (inc["id"],))]


@app.post("/api/incidents/{incident_id}/evidence")
async def upload_evidence(
    incident_id: str,
    file: UploadFile = File(...),
    x_client_sha256: str = Header(default="", max_length=64),
    user=Depends(limited("upload", 40)),
):
    inc = owned(incident_id, user)
    data, mime = await read_upload(file)
    server_hash = hashlib.sha256(data).hexdigest()
    client_hash = (x_client_sha256 or "").strip().lower()
    if client_hash and not all(c in "0123456789abcdef" for c in client_hash):
        raise HTTPException(422, "Some information isn't right. Please check and try again.")
    dup = one("select * from evidence_items where incident_id = %s and sha256 = %s", (inc["id"], server_hash))
    if dup:
        return evidence_out(dup)  # same file again: return the first copy
    evid = str(uuid.uuid4())
    key = f"{user['id']}/{inc['id']}/{evid}"
    storage.put(key, data, mime)
    # Re-read what was stored and hash it again, so the check covers the stored bytes.
    stored_hash = hashlib.sha256(storage.get(key)).hexdigest()
    match = stored_hash == client_hash
    name = clean_filename(file.filename)
    with transaction() as conn:
        row = conn.execute(
            """insert into evidence_items (id, incident_id, owner_user_id, object_key, original_filename, mime, size_bytes, sha256, sha256_client, sha256_match)
               values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning *""",
            (evid, inc["id"], user["id"], key, name, mime, len(data), stored_hash, client_hash or stored_hash, match),
        ).fetchone()
        custody(conn, inc["id"], [evid], "uploaded", f"{name} ({mime})")
        custody(conn, inc["id"], [evid], "hash_verified" if match else "hash_mismatch")
    return evidence_out(row)


@app.get("/api/evidence/{evidence_id}/url")
def evidence_url(evidence_id: str, user=Depends(current_user)):
    ev = one("select * from evidence_items where id = %s and owner_user_id = %s", (uid(evidence_id), user["id"]))
    if not ev or not ev["object_key"].startswith(f"{user['id']}/"):
        raise HTTPException(404, "Evidence not found")
    return {"signed_url": storage.signed_url(ev["object_key"], SIGNED_URL_SECONDS)}


# ---------------- consent ----------------
class ConsentIn(BaseModel):
    purpose: Label = Field(max_length=50)
    version: Label = Field(max_length=50)


@app.get("/api/consent")
def get_consent(purpose: Annotated[str, Field(max_length=50)], user=Depends(current_user)):
    return {"granted": bool(one("select 1 from consent_records where user_id = %s and purpose = %s", (user["id"], purpose)))}


@app.post("/api/consent")
def post_consent(body: ConsentIn, user=Depends(limited("consent", 20))):
    run("insert into consent_records (user_id, purpose, version) values (%s, %s, %s)", (user["id"], body.purpose[:50], body.version[:50]))
    return {"granted": True}


# ---------------- OCR + timeline ----------------
def ocr_out(a: dict) -> dict:
    return {
        "artifact_id": a["id"],
        "incident_id": a["incident_id"],
        "evidence_id": a["evidence_id"],
        "status": a["status"],
        "text": a["text"],
        "edited_text": a["edited_text"],
        "review_status": a["review_status"],
        "model": a["model"],
        "error": a["error"],
        "created_at": a["created_at"],
    }


def timeline_out(a: dict) -> dict:
    return {
        "artifact_id": a["id"],
        "incident_id": a["incident_id"],
        "events": a["events"],
        "rejected": a["rejected"],
        "rejected_count": len(a["rejected"] or []),
        "summary": a["summary"],
        "summary_status": a["summary_status"],
        "model": a["model"],
        "created_at": a["created_at"],
    }


class OcrIn(BaseModel):
    evidence_id: str = Field(max_length=64)


def run_ocr(artifact_id: str, incident_id, evidence_id, key: str, mime: str) -> None:
    try:
        text = ai.ocr(storage.get(key), mime)
        run("update ai_artifacts set status = 'done', text = %s, updated_at = now() where id = %s", (text, artifact_id))
        custody(None, incident_id, [evidence_id], "ocr_extracted", ai.MODEL_NAME)
    except Exception as e:  # keep a plain reason for the user, then fail the job
        event(logging.ERROR, "ocr failed", error=type(e).__name__, detail=str(e)[:300])
        alert("ai_ocr_failed", f"Reading a file failed: {type(e).__name__}: {str(e)[:200]}")
        run(
            "update ai_artifacts set status = 'failed', error = %s, updated_at = now() where id = %s",
            ("The text could not be read. Please try again.", artifact_id),
        )


@app.post("/api/incidents/{incident_id}/ocr")
def start_ocr(incident_id: str, body: OcrIn, tasks: BackgroundTasks, user=Depends(limited("ocr", 60))):
    inc = owned(incident_id, user)
    ev = one("select * from evidence_items where id = %s and incident_id = %s", (uid(body.evidence_id), inc["id"]))
    if not ev:
        raise HTTPException(404, "Evidence not found")
    if not one("select 1 from consent_records where user_id = %s and purpose = 'ai_processing'", (user["id"],)):
        raise HTTPException(403, "Please agree to AI processing first.")
    run("delete from ai_artifacts where evidence_id = %s and artifact_type = 'ocr'", (ev["id"],))
    a = one(
        "insert into ai_artifacts (incident_id, evidence_id, artifact_type, status, model) values (%s, %s, 'ocr', 'processing', %s) returning *",
        (inc["id"], ev["id"], ai.MODEL_NAME),
    )
    tasks.add_task(run_ocr, a["id"], inc["id"], ev["id"], ev["object_key"], ev["mime"])
    return ocr_out(a)


@app.get("/api/incidents/{incident_id}/ocr")
def list_ocr(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return [ocr_out(a) for a in all_rows("select * from ai_artifacts where incident_id = %s and artifact_type = 'ocr' order by created_at", (inc["id"],))]


@app.post("/api/incidents/{incident_id}/timeline")
def make_timeline(incident_id: str, user=Depends(limited("timeline", 10))):
    inc = owned(incident_id, user)
    arts = all_rows("select * from ai_artifacts where incident_id = %s and artifact_type = 'ocr' and status = 'done'", (inc["id"],))
    texts = {str(a["evidence_id"]): (a["edited_text"] if a["edited_text"] is not None else a["text"]) for a in arts}
    if not texts:
        raise HTTPException(400, "Add at least one file first.")
    try:
        result = ai.draft_timeline(texts)
    except Exception as e:
        event(logging.ERROR, "timeline failed", error=type(e).__name__, detail=str(e)[:300])
        alert("ai_timeline_failed", f"Drafting a timeline failed: {type(e).__name__}: {str(e)[:200]}")
        raise HTTPException(502, "The AI could not finish. Please try again.")
    with transaction() as conn:
        conn.execute("delete from ai_artifacts where incident_id = %s and artifact_type = 'timeline'", (inc["id"],))
        a = conn.execute(
            """insert into ai_artifacts (incident_id, artifact_type, status, model, events, rejected, summary)
               values (%s, 'timeline', 'done', %s, %s, %s, %s) returning *""",
            (inc["id"], ai.MODEL_NAME, Jsonb(result["events"]), Jsonb(result["rejected"]), result["summary"]),
        ).fetchone()
        custody(conn, inc["id"], list(texts.keys()), "timeline_drafted", ai.MODEL_NAME)
    return timeline_out(a)


@app.get("/api/incidents/{incident_id}/timeline")
def get_timeline(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    a = one("select * from ai_artifacts where incident_id = %s and artifact_type = 'timeline' order by created_at desc limit 1", (inc["id"],))
    if not a:
        raise HTTPException(404, "No timeline yet")
    return timeline_out(a)


def owned_artifact(artifact_id: str, user: dict) -> dict:
    a = one(
        "select a.* from ai_artifacts a join incidents i on i.id = a.incident_id where a.id = %s and i.owner_user_id = %s",
        (uid(artifact_id), user["id"]),
    )
    if not a:
        raise HTTPException(404, "Not found")
    return a


@app.get("/api/artifacts/{artifact_id}")
def get_artifact(artifact_id: str, user=Depends(current_user)):
    a = owned_artifact(artifact_id, user)
    return ocr_out(a) if a["artifact_type"] == "ocr" else timeline_out(a)


class EventIn(BaseModel):
    id: str = Field(max_length=64)
    event: Text | None = Field(default=None, max_length=2000)
    date: Label | None = Field(default=None, max_length=40)
    precision: str | None = Field(default=None, max_length=20)
    review_status: str | None = Field(default=None, max_length=20)


class ArtifactPatch(BaseModel):
    edited_text: Text | None = Field(default=None, max_length=200_000)
    review_status: str | None = Field(default=None, max_length=20)
    events: list[EventIn] | None = Field(default=None, max_length=500)
    summary: Text | None = Field(default=None, max_length=5000)
    summary_status: str | None = Field(default=None, max_length=20)


REVIEW = ("needs_review", "approved", "removed")


@app.patch("/api/artifacts/{artifact_id}")
def patch_artifact(artifact_id: str, body: ArtifactPatch, user=Depends(limited("edit", 200))):
    a = owned_artifact(artifact_id, user)
    if a["artifact_type"] == "ocr":
        status = body.review_status if body.review_status in REVIEW else a["review_status"]
        a = one(
            "update ai_artifacts set edited_text = %s, review_status = %s, updated_at = now() where id = %s returning *",
            (body.edited_text if body.edited_text is not None else a["edited_text"], status, a["id"]),
        )
        return ocr_out(a)
    # Timeline: the user may edit wording, dates and status; the source quote and file stay as drafted.
    old = {e["id"]: e for e in a["events"]}
    events = []
    incoming = [e.model_dump(exclude_unset=True) for e in body.events] if body.events is not None else a["events"]
    for e in incoming:
        base = old.get(str(e.get("id")))
        if not base:
            continue
        events.append(
            {
                **base,
                "event": e.get("event") if e.get("event") is not None else base["event"],
                "date": e.get("date", base["date"]) or None,
                "precision": e.get("precision") if e.get("precision") in ("exact", "approximate", "unknown") else base["precision"],
                "review_status": e.get("review_status") if e.get("review_status") in REVIEW else base["review_status"],
            }
        )
    a = one(
        "update ai_artifacts set events = %s, summary = %s, summary_status = %s, updated_at = now() where id = %s returning *",
        (
            Jsonb(events),
            body.summary if body.summary is not None else a["summary"],
            body.summary_status if body.summary_status in REVIEW else a["summary_status"],
            a["id"],
        ),
    )
    return timeline_out(a)


# ---------------- report ----------------
class ReportIn(BaseModel):
    approved_fields: dict[str, Any]


@app.post("/api/incidents/{incident_id}/report")
def export_report(incident_id: str, body: ReportIn, user=Depends(limited("report", 10))):
    inc = owned(incident_id, user)
    f = body.approved_fields
    country = "PK" if str(f.get("country")) == "PK" else "BD"
    evidence = all_rows("select * from evidence_items where incident_id = %s order by created_at", (inc["id"],))
    tl = one("select * from ai_artifacts where incident_id = %s and artifact_type = 'timeline' order by created_at desc limit 1", (inc["id"],))
    wanted = {str(x)[:64] for x in (f.get("event_ids") or [])[:500]} if isinstance(f.get("event_ids"), list) else set()
    # Only events the user approved go in, whatever the request says.
    events = [e for e in (tl["events"] if tl else []) if e["id"] in wanted and e.get("review_status") == "approved"]
    summary = tl["summary"] if tl and f.get("summary") and tl["summary_status"] == "approved" else None
    pdf = build_pdf(inc, evidence, events, summary, country)
    export_id = str(uuid.uuid4())
    key = f"{user['id']}/{inc['id']}/reports/{export_id}.pdf"
    storage.put(key, pdf, "application/pdf")
    with transaction() as conn:
        conn.execute(
            "insert into report_exports (id, incident_id, object_key, approved_fields) values (%s, %s, %s, %s)",
            (export_id, inc["id"], key, Jsonb(f)),
        )
        custody(conn, inc["id"], [e["id"] for e in evidence], "report_exported")
    return {"export_id": export_id, "download_url": storage.signed_url(key, SIGNED_URL_SECONDS)}


# ---------------- resources ----------------
@app.get("/api/resources")
def resources(country: Annotated[str, Field(max_length=2)] = "BD"):
    return [r for r in RESOURCES if r["country"] == country.upper()]


# ---------------- integrity passport ----------------
@app.get("/api/incidents/{incident_id}/custody")
def list_custody(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return all_rows("select * from custody_events where incident_id = %s order by at, id", (inc["id"],))


@app.post("/api/incidents/{incident_id}/manifest")
def manifest(incident_id: str, user=Depends(limited("manifest", 20))):
    inc = owned(incident_id, user)
    evidence = all_rows("select * from evidence_items where incident_id = %s order by created_at", (inc["id"],))
    custody(None, inc["id"], [e["id"] for e in evidence], "manifest_exported")
    events = all_rows("select * from custody_events where incident_id = %s", (inc["id"],))
    return build_manifest(inc, evidence, events)


# ---------------- gaps ----------------
@app.post("/api/incidents/{incident_id}/gaps")
def gaps(incident_id: str, user=Depends(limited("gaps", 30))):
    inc = owned(incident_id, user)
    n = one("select count(*) as n from evidence_items where incident_id = %s", (inc["id"],))["n"]
    ocr = all_rows("select coalesce(edited_text, text) as t from ai_artifacts where incident_id = %s and artifact_type = 'ocr'", (inc["id"],))
    tl = one("select events from ai_artifacts where incident_id = %s and artifact_type = 'timeline' order by created_at desc limit 1", (inc["id"],))
    w = one("select count(*) as n from witness_statements where incident_id = %s", (inc["id"],))["n"]
    return detect_gaps(inc, n, "\n".join(r["t"] for r in ocr), tl["events"] if tl else [], w)


# ---------------- journey ----------------
class StepIn(BaseModel):
    stage: Label = Field(max_length=40)
    at: Label = Field(default="", max_length=40)
    note: Text = Field(default="", max_length=1000)


class JourneyIn(BaseModel):
    incident_id: str | None = Field(default=None, max_length=64)
    steps: list[StepIn] = Field(default_factory=list, max_length=100)
    reference_no: Label = Field(default="", max_length=200)
    submitted_to: Label = Field(default="", max_length=200)
    follow_up_on: date | None = None


def journey_out(incident_id, j: dict | None) -> dict:
    if not j:
        return {"incident_id": incident_id, "steps": [], "reference_no": "", "submitted_to": "", "follow_up_on": None}
    return {"incident_id": j["incident_id"], "steps": j["steps"], "reference_no": j["reference_no"], "submitted_to": j["submitted_to"], "follow_up_on": j["follow_up_on"]}


@app.get("/api/incidents/{incident_id}/journey")
def get_journey(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return journey_out(inc["id"], one("select * from journeys where incident_id = %s", (inc["id"],)))


@app.put("/api/incidents/{incident_id}/journey")
def put_journey(incident_id: str, body: JourneyIn, user=Depends(limited("journey", 60))):
    inc = owned(incident_id, user)
    steps = [s.model_dump() for s in body.steps]
    j = one(
        """insert into journeys (incident_id, steps, reference_no, submitted_to, follow_up_on) values (%s, %s, %s, %s, %s)
           on conflict (incident_id) do update set steps = excluded.steps, reference_no = excluded.reference_no,
           submitted_to = excluded.submitted_to, follow_up_on = excluded.follow_up_on, updated_at = now() returning *""",
        (inc["id"], Jsonb(steps), body.reference_no, body.submitted_to, body.follow_up_on),
    )
    return journey_out(inc["id"], j)


@app.get("/api/journeys/due")
def journeys_due(user=Depends(current_user)):
    rows = all_rows(
        "select j.steps from journeys j join incidents i on i.id = j.incident_id where i.owner_user_id = %s and j.follow_up_on is not null and j.follow_up_on <= current_date",
        (user["id"],),
    )
    due = sum(1 for r in rows if not r["steps"] or r["steps"][-1].get("stage") not in ("closed", "unresolved"))
    return {"due": due}


# ---------------- trusted circle (shares) ----------------
class ShareIn(BaseModel):
    evidence_ids: list[Annotated[str, Field(max_length=64)]] = Field(max_length=200)
    recipient_label: Label = Field(default="", max_length=80)
    expires_in_hours: int = 24


@app.get("/api/incidents/{incident_id}/shares")
def list_shares(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return all_rows("select * from shares where incident_id = %s order by created_at desc", (inc["id"],))


@app.post("/api/incidents/{incident_id}/shares")
def create_share(incident_id: str, body: ShareIn, user=Depends(limited("share", 20))):
    inc = owned(incident_id, user)
    mine = {str(e) for e in evidence_ids(inc["id"])}
    valid = [e for e in body.evidence_ids if e in mine]
    if not valid:
        raise HTTPException(400, "Choose at least one file")
    hours = min(max(body.expires_in_hours, 1), 720)
    label = body.recipient_label.strip() or "Trusted person"
    with transaction() as conn:
        s = conn.execute(
            "insert into shares (incident_id, evidence_ids, recipient_label, token, expires_at) values (%s, %s, %s, %s, %s) returning *",
            (inc["id"], valid, label, secrets.token_hex(32), now() + timedelta(hours=hours)),
        ).fetchone()
        custody(conn, inc["id"], valid, "shared", label)
    return s


@app.post("/api/shares/{share_id}/revoke")
def revoke_share(share_id: str, user=Depends(limited("revoke", 30))):
    s = one("select s.* from shares s join incidents i on i.id = s.incident_id where s.id = %s and i.owner_user_id = %s", (uid(share_id), user["id"]))
    if not s:
        raise HTTPException(404, "Not found")
    with transaction() as conn:
        conn.execute("update shares set revoked_at = coalesce(revoked_at, now()) where id = %s", (s["id"],))
        custody(conn, s["incident_id"], s["evidence_ids"], "share_revoked", s["recipient_label"])
    return {"revoked": True}


# ---------------- witness portal (owner side) ----------------
class InviteIn(BaseModel):
    label: Label = Field(default="", max_length=80)
    expires_in_hours: int = 72


@app.get("/api/incidents/{incident_id}/witness-invites")
def list_invites(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    return all_rows("select * from witness_invites where incident_id = %s order by created_at desc", (inc["id"],))


@app.post("/api/incidents/{incident_id}/witness-invites")
def create_invite(incident_id: str, body: InviteIn, user=Depends(limited("invite", 20))):
    inc = owned(incident_id, user)
    hours = min(max(body.expires_in_hours, 1), 336)
    return one(
        "insert into witness_invites (incident_id, label, token, expires_at) values (%s, %s, %s, %s) returning *",
        (inc["id"], body.label.strip() or "Witness", secrets.token_hex(32), now() + timedelta(hours=hours)),
    )


@app.get("/api/incidents/{incident_id}/witness-statements")
def list_statements(incident_id: str, user=Depends(current_user)):
    inc = owned(incident_id, user)
    statements = all_rows("select * from witness_statements where incident_id = %s order by submitted_at", (inc["id"],))
    files = all_rows("select id, statement_id, original_filename, mime, size, sha256 from witness_files where incident_id = %s", (inc["id"],))
    for s in statements:
        s["files"] = [{k: f[k] for k in ("id", "original_filename", "mime", "size", "sha256")} for f in files if f["statement_id"] == s["id"]]
    return statements


@app.get("/api/witness-files/{file_id}/url")
def witness_file_url(file_id: str, user=Depends(current_user)):
    f = one(
        "select f.* from witness_files f join incidents i on i.id = f.incident_id where f.id = %s and i.owner_user_id = %s",
        (uid(file_id), user["id"]),
    )
    if not f:
        raise HTTPException(404, "Not found")
    return {"signed_url": storage.signed_url(f["object_key"], SIGNED_URL_SECONDS)}


# ---------------- public (no sign-in) ----------------
def rate_limit(request: Request, limit: int = 10, window: int = 600, bucket: str = "public") -> None:
    enforce(f"{bucket}:{limit}:{client_ip(request)}", limit, window)


@app.get("/api/public/shares/{token}")
def open_share(token: Annotated[str, Field(max_length=128)], request: Request):
    rate_limit(request, 60)
    s = one("select * from shares where token = %s and revoked_at is null and expires_at > now()", (token[:128],))
    if not s:
        raise HTTPException(404, LINK_GONE)
    with transaction() as conn:
        conn.execute("update shares set access_log = access_log || %s where id = %s", (Jsonb([{"at": now().isoformat()}]), s["id"]))
        custody(conn, s["incident_id"], s["evidence_ids"], "viewed_via_share", s["recipient_label"])
    files = all_rows("select * from evidence_items where id = any(%s) order by created_at", (s["evidence_ids"],))
    return {
        "recipient_label": s["recipient_label"],
        "expires_at": s["expires_at"],
        "files": [
            {
                "id": e["id"],
                "original_filename": e["original_filename"],
                "mime": e["mime"],
                "size": e["size_bytes"],
                "sha256": e["sha256"],
                "uploaded_at": e["created_at"],
                "url": storage.signed_url(e["object_key"], 600),
            }
            for e in files
        ],
    }


def live_invite(token: str) -> dict:
    inv = one("select * from witness_invites where token = %s and used_at is null and expires_at > now()", (token[:128],))
    if not inv:
        raise HTTPException(404, LINK_GONE)
    return inv


@app.get("/api/public/witness/{token}")
def check_invite(token: Annotated[str, Field(max_length=128)], request: Request):
    rate_limit(request, 60)
    inv = live_invite(token)
    return {"label": inv["label"], "expires_at": inv["expires_at"]}


@app.post("/api/public/witness/{token}")
async def submit_witness(
    token: str,
    request: Request,
    statement: str = Form(default="", max_length=20000),
    witness_name: str | None = Form(default=None, max_length=100),
    files: list[UploadFile] = File(default=[]),
):
    rate_limit(request, 10)
    inv = live_invite(token)
    try:
        statement = clean_text(statement)
        witness_name = clean_label(witness_name or "", 100)
    except ValueError:
        raise HTTPException(422, "Some information isn't right. Please check and try again.")
    if not statement.strip() and not files:
        raise HTTPException(400, "Write a statement or add a file")
    if len(files) > 10:
        raise HTTPException(400, "Up to 10 files")
    blobs = [(clean_filename(f.filename), *(await read_upload(f))) for f in files]
    # Claim the one-time link first so two sends can't both get in.
    claimed = one("update witness_invites set used_at = now() where id = %s and used_at is null returning id", (inv["id"],))
    if not claimed:
        raise HTTPException(404, LINK_GONE)
    st = one(
        "insert into witness_statements (invite_id, incident_id, witness_name, statement) values (%s, %s, %s, %s) returning *",
        (inv["id"], inv["incident_id"], witness_name or None, statement),
    )
    for name, data, mime in blobs:
        fid = str(uuid.uuid4())
        key = f"witness/{inv['incident_id']}/{fid}"
        storage.put(key, data, mime)
        run(
            "insert into witness_files (id, statement_id, incident_id, object_key, original_filename, mime, size, sha256) values (%s, %s, %s, %s, %s, %s, %s, %s)",
            (fid, st["id"], inv["incident_id"], key, name[:200], mime, len(data), hashlib.sha256(data).hexdigest()),
        )
    return {"ok": True}


# ---------------- demo account for judges ----------------
@app.post("/api/public/demo")
def demo_account(request: Request):
    """Makes a fresh private demo account with sample records. Deleted after 24 hours."""
    enforce(f"demo:{client_ip(request)}", 5, 3600)
    enforce("demo:all", 300, 86400)  # overall cap per day, so nobody can flood Supabase with accounts
    from .demo import create_demo_account

    try:
        return create_demo_account()
    except Exception:
        raise HTTPException(503, "The demo is not available right now. Please try again in a minute.")


# ---------------- insights ----------------
@app.post("/api/patterns")
def patterns(user=Depends(limited("patterns", 20))):
    mine = all_rows("select * from incidents where owner_user_id = %s", (user["id"],))
    for i in mine:
        i["id"] = str(i["id"])
    texts = all_rows(
        """select a.incident_id, string_agg(coalesce(a.edited_text, a.text), E'\\n') as t from ai_artifacts a
           join incidents i on i.id = a.incident_id where i.owner_user_id = %s and a.artifact_type = 'ocr' group by a.incident_id""",
        (user["id"],),
    )
    return find_patterns(mine, {str(r["incident_id"]): r["t"] or "" for r in texts})


@app.get("/api/community/insights")
def community(user=Depends(current_user)):
    cats = {r["k"]: r["n"] for r in all_rows("select category as k, count(*) as n from incidents where share_anonymized group by category")}
    regs = {r["k"]: r["n"] for r in all_rows("select region_code as k, count(*) as n from incidents where share_anonymized and region_code is not null group by region_code")}

    def bucket(label, n):
        return {"label": label, "count": n if n >= COMMUNITY_THRESHOLD else None}

    return {
        "threshold": COMMUNITY_THRESHOLD,
        "by_category": [bucket(c, cats.get(c, 0)) for c in CATEGORIES],
        "by_region": [bucket(r, regs.get(r, 0)) for r in REGIONS],
        "updated_at": now(),
    }


class ScamIn(BaseModel):
    text: Text = Field(max_length=20000)


@app.post("/api/scam-explain")
def scam(body: ScamIn, user=Depends(limited("scam", 30))):
    return explain_scam(body.text)


# ---------------- local development only: serve signed local files ----------------
@app.get("/api/local-files/{key:path}")
def local_file(key: str, exp: int, sig: str):
    import hmac as _hmac

    if not storage.LOCAL or exp < time.time() or not _hmac.compare_digest(sig, storage.local_sig(key, exp)):
        raise HTTPException(404, "Not found")
    data = storage.get(key)
    return Response(data, media_type=sniff_mime(data) or "application/octet-stream")