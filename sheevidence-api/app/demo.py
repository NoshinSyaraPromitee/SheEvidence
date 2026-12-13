"""Demo accounts for judges: one click makes a fresh, private account with sample records.

Each click gets its own account (so judges never see each other's changes), filled with clearly
made-up sample data. Demo accounts and everything in them are deleted after 24 hours."""
import hashlib
import io
import logging
import secrets
import uuid
from datetime import date

import httpx
from reportlab.lib.pagesizes import A5
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from . import ai, report, storage
from .config import DEV_AUTH, SUPABASE_URL
from .db import Jsonb, all_rows, run, transaction
from .security import alert, event

DEMO_DOMAIN = "demo.sheevidence.example"
KEEP_HOURS = 24

CHAT = [
    "Sample chat (made up for the demo)",
    "12/11/2026 10:42 PM Unknown number: তুমি যদি টাকা না পাঠাও, ছবিগুলো সবাইকে পাঠিয়ে দেব।",
    "12/11/2026 10:45 PM Me: Please stop messaging me.",
    "14/11/2026 09:10 AM Unknown number: Last chance. Send 5000 taka on bKash by tonight.",
    "Around 20/11/2026 Same number called three times after midnight.",
]
CHAT_TEXT = "\n".join(CHAT)


def _chat_pdf() -> bytes:
    """A one-page PDF that looks like an exported chat (the sample "proof" file)."""
    ok = report._fonts()
    style = ParagraphStyle("c", fontName="Base" if ok else "Helvetica", fontSize=10, leading=16, shaping=1 if ok else 0)
    head = ParagraphStyle("h", parent=style, fontName="Base-Bold" if ok else "Helvetica-Bold", fontSize=12)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A5, leftMargin=12 * mm, rightMargin=12 * mm, topMargin=12 * mm, bottomMargin=12 * mm)
    story = [Paragraph(report.rich(CHAT[0]), head), Spacer(1, 6)]
    story += [Paragraph(report.rich(line), style) for line in CHAT[1:]]
    doc.build(story)
    return buf.getvalue()


def _create_auth_user() -> tuple[str, str, str]:
    """Make a confirmed Supabase Auth user with a random password. Returns (id, email, password)."""
    email = f"demo-{secrets.token_hex(5)}@{DEMO_DOMAIN}"
    password = secrets.token_urlsafe(24) + "aA1!"  # meets Supabase password rules: lower, upper, digit, symbol
    if DEV_AUTH:  # local development / CI: no Supabase, the API trusts "Bearer dev:<email>"
        return str(uuid.uuid5(uuid.NAMESPACE_URL, email)), email, password
    r = httpx.post(
        f"{SUPABASE_URL}/auth/v1/admin/users",
        headers=storage._headers,
        json={"email": email, "password": password, "email_confirm": True, "user_metadata": {"demo": True}},
        timeout=20,
    )
    if r.status_code >= 300:
        raise RuntimeError(f"Supabase admin create user failed ({r.status_code}): {r.text[:200]}")
    return r.json()["id"], email, password


def _delete_auth_user(user_id: str) -> None:
    if DEV_AUTH:
        return
    httpx.request("DELETE", f"{SUPABASE_URL}/auth/v1/admin/users/{user_id}", headers=storage._headers, timeout=20)


def _seed(uid: str) -> None:
    """Two sample records: one with a proof file, read text, a drafted timeline and a witness statement."""
    inc1, inc2, evid, inv = (str(uuid.uuid4()) for _ in range(4))
    pdf = _chat_pdf()
    key = f"{uid}/{inc1}/{evid}"
    storage.put(key, pdf, "application/pdf")
    sha = hashlib.sha256(pdf).hexdigest()
    tl = ai.sample_timeline({evid: CHAT_TEXT})
    account = "Unknown number +880 1700-000000 (sample)"
    with transaction() as conn:
        conn.execute(
            """insert into incidents (id, owner_user_id, title, category, narrative, occurred_at, date_precision, region_code, involved_accounts)
               values (%s, %s, %s, 'threats', %s, %s, 'exact', 'dhaka', %s)""",
            (
                inc1, uid, "Messages from an unknown number (sample)",
                "Sample record for the demo. An unknown number kept messaging me at night, asked for money and said they would share my photos. "
                "একটি অজানা নম্বর থেকে রাতে মেসেজ আসছিল, টাকা চাইছিল। My friend Rina was with me and saw the messages.",
                date(2026, 11, 12), [account],
            ),
        )
        conn.execute(
            """insert into incidents (id, owner_user_id, title, category, narrative, occurred_at, date_precision, region_code, involved_accounts)
               values (%s, %s, %s, 'harassment', %s, %s, 'approximate', 'dhaka', %s)""",
            (
                inc2, uid, "Calls late at night (sample)",
                "Sample record for the demo. The same number called after midnight and asked me to send money on bKash.",
                date(2026, 11, 20), [account],
            ),
        )
        conn.execute(
            """insert into evidence_items (id, incident_id, owner_user_id, object_key, original_filename, mime, size_bytes, sha256, sha256_client, sha256_match)
               values (%s, %s, %s, %s, 'sample-chat.pdf', 'application/pdf', %s, %s, %s, true)""",
            (evid, inc1, uid, key, len(pdf), sha, sha),
        )
        conn.execute(
            """insert into ai_artifacts (incident_id, evidence_id, artifact_type, status, model, text, review_status)
               values (%s, %s, 'ocr', 'done', 'sample text (demo account)', %s, 'approved')""",
            (inc1, evid, CHAT_TEXT),
        )
        conn.execute(
            """insert into ai_artifacts (incident_id, artifact_type, status, model, events, rejected, summary)
               values (%s, 'timeline', 'done', 'sample timeline (demo account)', %s, %s, %s)""",
            (inc1, Jsonb(tl["events"]), Jsonb(tl["rejected"]), tl["summary"]),
        )
        conn.execute(
            "insert into witness_invites (id, incident_id, label, token, expires_at, used_at) values (%s, %s, 'Rina (sample)', %s, now(), now())",
            (inv, inc1, secrets.token_hex(32)),
        )
        conn.execute(
            "insert into witness_statements (invite_id, incident_id, witness_name, statement) values (%s, %s, 'Rina (sample)', %s)",
            (inv, inc1, "Sample statement. I was with her on 12 November around 10:40 PM when the messages arrived. I saw the threat about the photos."),
        )
        conn.execute("insert into demo_accounts (user_id) values (%s)", (uid,))
        rows = [(inc1, evid, a, d) for a, d in (("uploaded", "sample-chat.pdf (application/pdf)"), ("hash_verified", None), ("ocr_extracted", "sample text"), ("timeline_drafted", "sample timeline"))]
        conn.cursor().executemany("insert into custody_events (incident_id, evidence_id, action, detail) values (%s, %s, %s, %s)", rows)


def cleanup_old() -> int:
    """Delete demo accounts older than 24 hours, with their records and files. Returns how many."""
    old = all_rows(
        "select user_id from demo_accounts where created_at < now() - make_interval(hours => %s) order by created_at limit 20",
        (KEEP_HOURS,),
    )
    for r in old:
        uid = r["user_id"]
        try:
            keys = [x["object_key"] for x in all_rows("select object_key from evidence_items where owner_user_id = %s", (uid,))]
            keys += [
                x["object_key"]
                for x in all_rows(
                    """select f.object_key from witness_files f join incidents i on i.id = f.incident_id where i.owner_user_id = %s
                       union all select e.object_key from report_exports e join incidents i on i.id = e.incident_id where i.owner_user_id = %s""",
                    (uid, uid),
                )
            ]
            storage.remove(keys)
            run("delete from incidents where owner_user_id = %s", (uid,))
            run("delete from consent_records where user_id = %s", (uid,))
            _delete_auth_user(str(uid))
            run("delete from demo_accounts where user_id = %s", (uid,))
        except Exception as e:
            event(logging.WARNING, "demo cleanup failed", error=type(e).__name__)
    return len(old)


def create_demo_account() -> dict:
    try:
        cleanup_old()
    except Exception as e:
        event(logging.WARNING, "demo cleanup skipped", error=type(e).__name__)
    try:
        uid, email, password = _create_auth_user()
    except Exception as e:
        alert("demo_failed", f"Could not create a demo account: {type(e).__name__}: {str(e)[:200]}")
        raise
    try:
        _seed(uid)
    except Exception as e:
        alert("demo_failed", f"Could not fill a demo account: {type(e).__name__}: {str(e)[:200]}")
        _delete_auth_user(uid)
        raise
    event(logging.INFO, "demo account created")
    return {"email": email, "password": password, "keep_hours": KEEP_HOURS}