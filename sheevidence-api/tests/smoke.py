"""End-to-end checks against a running API started with DEV_AUTH=true and LOCAL_STORAGE_DIR set.
Usage: python tests/smoke.py [base_url]   (default http://localhost:8000)
Covers every route, plus the security rules: owner-only access, input cleaning, rate limits, hidden docs, headers."""
import hashlib
import struct
import sys
import time
import uuid
import zlib

import httpx

B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/") + "/api"
run_id = uuid.uuid4().hex[:8]
A = {"Authorization": f"Bearer dev:alice-{run_id}@test.com"}
BOB = {"Authorization": f"Bearer dev:bob-{run_id}@test.com"}
c = httpx.Client(timeout=60)
passed = 0


def ok(r, code=200):
    global passed
    assert r.status_code == code, (r.request.method, r.request.url.path, r.status_code, r.text[:300])
    passed += 1
    return r.json() if r.content and r.headers.get("content-type", "").startswith("application/json") else r.content


def png() -> bytes:
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + bytes([200, 120, 160]) * 4 for _ in range(4))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 4, 4, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


# --- health, hidden docs, headers ---
h = c.get(B + "/health")
ok(h)
assert h.headers["X-Content-Type-Options"] == "nosniff" and h.headers["Cache-Control"] == "no-store"
ok(c.get(B + "/docs"), 404)
ok(c.get(B + "/openapi.json"), 404)
ok(c.get(B.replace("/api", "") + "/docs"), 404)

# --- sign-in required ---
ok(c.get(B + "/incidents"), 401)
r = c.get(B + "/incidents", headers={"Authorization": "Bearer x"})
assert r.status_code in (401, 503), r.status_code  # 503 when no Supabase is reachable (CI)
passed += 1

# --- create with hostile input: SQL injection text and HTML are stored as plain text, never run ---
evil_title = "Robert'); DROP TABLE incidents;-- <script>alert(1)</script>"
inc = ok(c.post(B + "/incidents", headers=A, json={
    "title": evil_title, "category": "threats",
    "narrative": "He threatened me and asked for money on bkash. My friend saw it.\u202eevil\x00 <img src=x onerror=alert(1)>",
    "occurred_at": "2026-11-12", "date_precision": "exact", "region_code": "dhaka", "share_anonymized": True,
    "involved_accounts": ["@x", " +880 1 "]}))
iid = inc["id"]
assert "<" not in inc["title"] and "DROP TABLE" in inc["title"], inc["title"]  # labels lose < >, text kept
assert "\u202e" not in inc["narrative"] and "\x00" not in inc["narrative"] and "<img" in inc["narrative"]
ok(c.get(B + "/incidents", headers=A))  # table still there
ok(c.post(B + "/incidents", headers=A, json={"title": "x", "category": "nope"}), 422)
ok(c.post(B + "/incidents", headers=A, json={"title": "x" * 500, "category": "other"}), 422)
ok(c.get(f"{B}/incidents/{iid}' or '1'='1", headers=A), 404)

# --- owner-only access: Bob can never see or touch Alice's things ---
ok(c.get(f"{B}/incidents/{iid}", headers=BOB), 404)
ok(c.patch(f"{B}/incidents/{iid}", headers=BOB, json={"title": "hacked"}), 404)
ok(c.delete(f"{B}/incidents/{iid}", headers=BOB), 404)
assert all(i["id"] != iid for i in ok(c.get(B + "/incidents", headers=BOB)))

data = png()
sha = hashlib.sha256(data).hexdigest()
ev = ok(c.post(f"{B}/incidents/{iid}/evidence", headers={**A, "X-Client-SHA256": sha}, files={"file": ("../../etc/<b>.png", data, "image/png")}))
assert ev["sha256_match"] and ev["original_filename"] == "b_.png" or "/" not in ev["original_filename"], ev["original_filename"]
dup = ok(c.post(f"{B}/incidents/{iid}/evidence", headers={**A, "X-Client-SHA256": sha}, files={"file": ("again.png", data, "image/png")}))
assert dup["id"] == ev["id"]
ok(c.post(f"{B}/incidents/{iid}/evidence", headers={**A, "X-Client-SHA256": "x"}, files={"file": ("a.txt", b"hello", "text/plain")}), 415)
ok(c.post(f"{B}/incidents/{iid}/evidence", headers={**A, "X-Client-SHA256": sha}, files={"file": ("fake.png", b"<script>", "image/png")}), 415)
ok(c.post(f"{B}/incidents/{iid}/evidence", headers={**BOB, "X-Client-SHA256": sha}, files={"file": ("s.png", data, "image/png")}), 404)
ok(c.get(f"{B}/incidents/{iid}/evidence", headers=BOB), 404)
ok(c.get(f"{B}/evidence/{ev['id']}/url", headers=BOB), 404)
url = ok(c.get(f"{B}/evidence/{ev['id']}/url", headers=A))["signed_url"]
assert c.get(url).content == data

# --- consent, OCR, timeline, edits ---
ok(c.post(f"{B}/incidents/{iid}/ocr", headers=A, json={"evidence_id": ev["id"]}), 403)
ok(c.post(B + "/consent", headers=A, json={"purpose": "ai_processing", "version": "2026-12-v1"}))
job = ok(c.post(f"{B}/incidents/{iid}/ocr", headers=A, json={"evidence_id": ev["id"]}))
for _ in range(60):
    a = ok(c.get(f"{B}/artifacts/{job['artifact_id']}", headers=A))
    if a["status"] != "processing":
        break
    time.sleep(0.5)
assert a["status"] == "done", a
ok(c.get(f"{B}/artifacts/{job['artifact_id']}", headers=BOB), 404)
tl = ok(c.post(f"{B}/incidents/{iid}/timeline", headers=A))
ok(c.post(f"{B}/incidents/{iid}/timeline", headers=BOB), 404)
ocrs = ok(c.get(f"{B}/incidents/{iid}/ocr", headers=A))
p = ok(c.patch(f"{B}/artifacts/{ocrs[0]['artifact_id']}", headers=A, json={"edited_text": ocrs[0]["text"] + "\nfix", "review_status": "approved"}))
assert p["review_status"] == "approved" and p["text"] == ocrs[0]["text"]
evs = tl["events"]
if evs:
    evs[0].update(review_status="approved", event="edited", quoted_span="HACK")
    t3 = ok(c.patch(f"{B}/artifacts/{tl['artifact_id']}", headers=A, json={"events": evs, "summary": "S", "summary_status": "approved"}))
    assert t3["events"][0]["event"] == "edited" and t3["events"][0]["quoted_span"] != "HACK"
ok(c.patch(f"{B}/artifacts/{tl['artifact_id']}", headers=BOB, json={"summary": "x"}), 404)
rep = ok(c.post(f"{B}/incidents/{iid}/report", headers=A, json={"approved_fields": {"country": "BD", "summary": True, "event_ids": [e["id"] for e in evs]}}))
assert c.get(rep["download_url"]).content[:5] == b"%PDF-"
ok(c.post(f"{B}/incidents/{iid}/report", headers=BOB, json={"approved_fields": {}}), 404)

# --- other features ---
assert len(ok(c.get(B + "/resources?country=BD"))) >= 1
ok(c.get(f"{B}/incidents/{iid}/custody", headers=A))
ok(c.get(f"{B}/incidents/{iid}/custody", headers=BOB), 404)
assert ok(c.post(f"{B}/incidents/{iid}/manifest", headers=A))["files"][0]["sha256"] == sha
ok(c.post(f"{B}/incidents/{iid}/gaps", headers=A))
ok(c.put(f"{B}/incidents/{iid}/journey", headers=A, json={"steps": [{"stage": "prepared", "at": "2026-12-13T10:00:00Z", "note": ""}], "reference_no": "R1", "submitted_to": "Police", "follow_up_on": "2026-12-01"}))
ok(c.get(f"{B}/incidents/{iid}/journey", headers=BOB), 404)
ok(c.get(B + "/journeys/due", headers=A))
sh = ok(c.post(f"{B}/incidents/{iid}/shares", headers=A, json={"evidence_ids": [ev["id"]], "recipient_label": "<b>Lawyer</b>", "expires_in_hours": 24}))
assert "<" not in sh["recipient_label"]
ok(c.post(f"{B}/shares/{sh['id']}/revoke", headers=BOB), 404)
view = ok(c.get(f"{B}/public/shares/{sh['token']}"))
assert c.get(view["files"][0]["url"]).content == data
ok(c.post(f"{B}/shares/{sh['id']}/revoke", headers=A))
ok(c.get(f"{B}/public/shares/{sh['token']}"), 404)
ok(c.get(f"{B}/public/shares/{'x' * 64}"), 404)
inv = ok(c.post(f"{B}/incidents/{iid}/witness-invites", headers=A, json={"label": "Friend", "expires_in_hours": 72}))
ok(c.get(f"{B}/public/witness/{inv['token']}"))
ok(c.post(f"{B}/public/witness/{inv['token']}", data={"statement": "I saw it.\x00", "witness_name": "R"}, files=[("files", ("w.png", data, "image/png"))]))
ok(c.post(f"{B}/public/witness/{inv['token']}", data={"statement": "again"}), 404)  # one-time link
sts = ok(c.get(f"{B}/incidents/{iid}/witness-statements", headers=A))
assert sts[0]["statement"] == "I saw it." and len(sts[0]["files"]) == 1
ok(c.get(f"{B}/witness-files/{sts[0]['files'][0]['id']}/url", headers=BOB), 404)
ok(c.post(B + "/patterns", headers=A))
ok(c.get(B + "/community/insights", headers=A))
assert ok(c.post(B + "/scam-explain", headers=A, json={"text": "Urgent! Pay registration fee today only. Send NID on WhatsApp."}))
ok(c.post(B + "/client-errors", json={"kind": "test", "message": "<x>", "path": "/t"}), 204)

# --- demo account for judges: fresh private account with sample records ---
demo = ok(c.post(B + "/public/demo"))
D = {"Authorization": f"Bearer dev:{demo['email']}"}
d_items = ok(c.get(B + "/incidents", headers=D))
assert len(d_items) == 2 and all("(sample)" in i["title"] for i in d_items), d_items
d_inc = next(i for i in d_items if i["category"] == "threats")
assert len(ok(c.get(f"{B}/incidents/{d_inc['id']}/timeline", headers=D))["events"]) >= 3
ok(c.get(f"{B}/incidents/{d_inc['id']}", headers=A), 404)  # other users still can't see it

# --- size limit and rate limit ---
ok(c.post(B + "/scam-explain", headers=A, content=b"{" + b" " * (1024 * 1024 + 10) + b"}", ), 413)
codes = [c.post(B + "/patterns", headers=A).status_code for _ in range(25)]
assert 429 in codes, codes

# --- delete removes everything ---
ok(c.delete(f"{B}/incidents/{iid}", headers=A))
ok(c.get(f"{B}/incidents/{iid}", headers=A), 404)
print(f"ALL {passed} CHECKS PASSED")