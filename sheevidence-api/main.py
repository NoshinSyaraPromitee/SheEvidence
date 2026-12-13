import hashlib, hmac, json, os, re, secrets, sqlite3, time, uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
import httpx
from fastapi import Body, Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

SB_URL, SB_KEY = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_ANON_KEY"]
BASE = os.getenv("PUBLIC_URL", "http://localhost:8000")
SECRET = os.getenv("URL_SECRET", secrets.token_hex(32)).encode()
FILES = Path("data/files"); FILES.mkdir(parents=True, exist_ok=True)
MIMES = {"image/png", "image/jpeg", "image/webp", "application/pdf", "audio/mpeg", "text/plain"}
db = sqlite3.connect("data/app.db", check_same_thread=False, isolation_level=None)
db.execute("create table if not exists d(id text primary key, kind text, owner text, parent text, body text)")

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=[os.getenv("WEB_ORIGIN", "http://localhost:5173")], allow_methods=["*"], allow_headers=["*"])

def now(): return datetime.now(timezone.utc).isoformat()

def save(kind, owner, parent, obj):
    obj.setdefault("id", str(uuid.uuid4()))
    db.execute("replace into d values(?,?,?,?,?)", (obj["id"], kind, owner, parent, json.dumps(obj)))
    return obj

def rows(kind, owner, parent=None):
    q = db.execute("select body from d where kind=? and owner=? and (? is null or parent=?)", (kind, owner, parent, parent))
    return [json.loads(r[0]) for r in q]

def one(kind, owner, id):
    r = db.execute("select body from d where id=? and kind=? and owner=?", (id, kind, owner)).fetchone()
    if not r: raise HTTPException(404, "Not found")
    return json.loads(r[0])

def user(authorization: str = Header("")):
    r = httpx.get(f"{SB_URL}/auth/v1/user", headers={"apikey": SB_KEY, "Authorization": authorization})
    if r.status_code != 200: raise HTTPException(401, "Not signed in")
    return r.json()["id"]

def log(u, e, action, detail=None):
    save("custody", u, e["incident_id"], {"evidence_id": e["id"], "incident_id": e["incident_id"], "action": action, "at": now(), "detail": detail})

def sig(eid, exp): return hmac.new(SECRET, f"{eid}.{exp}".encode(), "sha256").hexdigest()
def signed(eid):
    exp = int(time.time()) + 300
    return f"{BASE}/api/public/files/{eid}?exp={exp}&sig={sig(eid, exp)}"

@app.get("/api/incidents")
def list_incidents(u=Depends(user)): return rows("incident", u)

@app.post("/api/incidents")
def create_incident(b: dict = Body(...), u=Depends(user)):
    base = {"title": "", "category": "other", "narrative": "", "occurred_at": None, "date_precision": "unknown", "region_code": None, "share_anonymized": False, "involved_accounts": []}
    obj = base | {k: v for k, v in b.items() if k in base}
    return save("incident", u, None, obj | {"owner_user_id": u, "status": "draft", "created_at": now(), "updated_at": now()})

@app.get("/api/incidents/{i}")
def get_incident(i: str, u=Depends(user)): return one("incident", u, i)

@app.patch("/api/incidents/{i}")
def patch_incident(i: str, b: dict = Body(...), u=Depends(user)):
    old = one("incident", u, i)
    fixed = {"id", "owner_user_id", "created_at"}
    return save("incident", u, None, old | {k: v for k, v in b.items() if k in old and k not in fixed} | {"updated_at": now()})

@app.delete("/api/incidents/{i}")
def delete_incident(i: str, u=Depends(user)):
    one("incident", u, i)
    for (fid,) in db.execute("select id from d where owner=? and parent=?", (u, i)).fetchall(): (FILES / fid).unlink(missing_ok=True)
    db.execute("delete from d where owner=? and (id=? or parent=?)", (u, i, i))
    return {"deleted": True}

@app.post("/api/incidents/{i}/evidence")
def upload(i: str, file: UploadFile = File(...), x_client_sha256: str = Header(""), u=Depends(user)):
    one("incident", u, i)
    data = file.file.read(10_000_001)
    if len(data) > 10_000_000 or file.content_type not in MIMES: raise HTTPException(415, "File type or size not allowed")
    eid, h = str(uuid.uuid4()), hashlib.sha256(data).hexdigest()
    (FILES / eid).write_bytes(data)
    e = save("evidence", u, i, {"id": eid, "incident_id": i, "object_key": eid, "original_filename": file.filename, "mime": file.content_type,
        "size_bytes": len(data), "sha256": h, "sha256_client": x_client_sha256, "sha256_match": h == x_client_sha256.lower(), "created_at": now()})
    log(u, e, "uploaded"); log(u, e, "hash_verified" if e["sha256_match"] else "hash_mismatch")
    return e

@app.get("/api/incidents/{i}/evidence")
def list_evidence(i: str, u=Depends(user)):
    one("incident", u, i); return rows("evidence", u, i)

@app.get("/api/evidence/{e}/url")
def url(e: str, u=Depends(user)):
    one("evidence", u, e); return {"signed_url": signed(e)}

@app.get("/api/public/files/{e}")
def download(e: str, exp: int, sig: str = ""):
    good = hmac.new(SECRET, f"{e}.{exp}".encode(), "sha256").hexdigest()
    if exp < time.time() or not hmac.compare_digest(sig, good): raise HTTPException(404, "Not found")
    r = db.execute("select body from d where id=? and kind in ('evidence','report','wfile')", (e,)).fetchone()
    if not r: raise HTTPException(404, "Not found")
    m = json.loads(r[0])
    return FileResponse(FILES / e, media_type=m["mime"], filename=m["original_filename"])

@app.get("/api/incidents/{i}/custody")
def custody(i: str, u=Depends(user)):
    one("incident", u, i); return sorted(rows("custody", u, i), key=lambda c: c["at"])

@app.get("/api/consent")
def has_consent(purpose: str, u=Depends(user)):
    return {"granted": any(c["purpose"] == purpose for c in rows("consent", u))}

@app.post("/api/consent")
def consent(b: dict = Body(...), u=Depends(user)):
    save("consent", u, None, {"purpose": b["purpose"], "version": b["version"], "at": now()}); return {"ok": True}

@app.get("/api/incidents/{i}/journey")
def journey(i: str, u=Depends(user)):
    one("incident", u, i)
    found = rows("journey", u, i)
    return found[0] if found else {"incident_id": i, "steps": [], "reference_no": "", "submitted_to": "", "follow_up_on": None}

@app.put("/api/incidents/{i}/journey")
def put_journey(i: str, b: dict = Body(...), u=Depends(user)):
    one("incident", u, i)
    return save("journey", u, i, b | {"id": "j-" + i, "incident_id": i})

@app.get("/api/journeys/due")
def due(u=Depends(user)):
    today = now()[:10]
    return {"due": sum(1 for j in rows("journey", u) if j.get("follow_up_on") and j["follow_up_on"] <= today
        and (not j["steps"] or j["steps"][-1]["stage"] not in ("closed", "unresolved")))}

@app.get("/api/community/insights")
def insights(u=Depends(user)):
    shared = [x for x in (json.loads(r[0]) for r in db.execute("select body from d where kind='incident'")) if x["share_anonymized"]]
    def bucket(key):
        labels = [x[key] for x in shared if x[key]]
        return [{"label": l, "count": n if (n := labels.count(l)) >= 5 else None} for l in sorted(set(labels))]
    return {"threshold": 5, "by_category": bucket("category"), "by_region": bucket("region_code"), "updated_at": now()}

RULES = {"advance_payment": r"fee|deposit|registration|bkash|nagad|ফি|টাকা পাঠ", "unrealistic_pay": r"per day|daily income|দৈনিক আয়",
    "sensitive_documents": r"\bnid\b|passport|otp|\bpin\b|পাসপোর্ট", "pressure": r"urgent|today only|hurry|জরুরি|আজই", "off_platform": r"whatsapp|telegram|imo"}

@app.post("/api/scam-explain")
def scam(b: dict = Body(...), u=Depends(user)):
    text = str(b.get("text", ""))[:5000]
    return [{"signal": s, "quote": m.group(0)} for s, p in RULES.items() if (m := re.search(p, text, re.I))]
import features
app.include_router(features.router)
