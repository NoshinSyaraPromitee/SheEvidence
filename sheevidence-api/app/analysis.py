"""Rule-based helpers (same rules as the frontend mock): suggest and ask, never invent facts or judge a person."""
import re
import unicodedata
from datetime import date, datetime, timezone

THREAT = re.compile(r"\b(threat\w*|blackmail\w*|leak\w*)\b|হুমকি|ভয় দেখা|ছবি.*(পাঠিয়ে|ছড়িয়ে)", re.I)
WITNESS = re.compile(r"\b(witness\w*|saw it|was there|my (friend|colleague|sister|brother) saw)\b|সাক্ষী|দেখেছে", re.I)
MONEY = re.compile(r"\b(taka|tk|bdt|money|payment|paid|send \d+|bkash|nagad|rocket|transfer\w*)\b|টাকা|বিকাশ|নগদ", re.I)
RECEIPT = re.compile(r"\b(receipt|transaction|trx|txn)\b|রসিদ|লেনদেন", re.I)
CONTACT = re.compile(r"\b(call\w*|messag\w*|text\w*|dm|inbox|follow\w*)\b|ফোন|মেসেজ|কল", re.I)


def normalize(s: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s or "")).strip().lower()


def is_grounded(quoted_span: str, source_text: str) -> bool:
    span = normalize(quoted_span)
    return bool(span) and span in normalize(source_text)


def _ts(value) -> float:
    if isinstance(value, datetime):
        return value.timestamp()
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=timezone.utc).timestamp()
    return datetime.fromisoformat(str(value)).timestamp()


def detect_gaps(inc: dict, evidence_count: int, ocr_text: str, events: list[dict], witness_count: int) -> list[dict]:
    gaps = []
    narrative = inc.get("narrative") or ""
    both = f"{narrative}\n{ocr_text}"
    if evidence_count == 0:
        gaps.append({"kind": "no_evidence", "detail": None})
    if THREAT.search(narrative) and evidence_count == 0:
        gaps.append({"kind": "threat_no_message", "detail": None})
    if inc.get("date_precision") == "unknown" or not inc.get("occurred_at"):
        gaps.append({"kind": "date_unclear", "detail": None})
    if WITNESS.search(narrative) and witness_count == 0:
        gaps.append({"kind": "witness_no_account", "detail": None})
    if MONEY.search(both) and not RECEIPT.search(both):
        gaps.append({"kind": "money_no_record", "detail": None})
    dates = sorted(e["date"][:10] for e in events if e.get("review_status") != "removed" and e.get("date"))
    for a, b in zip(dates, dates[1:]):
        try:
            days = (date.fromisoformat(b) - date.fromisoformat(a)).days
        except ValueError:
            continue
        if days > 14:
            gaps.append({"kind": "timeline_gap", "detail": f"{a} - {b}"})
            break
    return gaps


def find_patterns(incidents: list[dict], text_by_id: dict[str, str]) -> list[dict]:
    def text(i):
        return f"{i.get('narrative') or ''}\n{text_by_id.get(i['id'], '')}"

    out = []
    contact = [i for i in incidents if CONTACT.search(text(i))]
    if len(contact) >= 2:
        out.append({"kind": "repeated_contact", "incident_ids": [i["id"] for i in contact], "detail": str(len(contact))})
    money = [i for i in incidents if MONEY.search(text(i))]
    if len(money) >= 2:
        out.append({"kind": "financial_requests", "incident_ids": [i["id"] for i in money], "detail": str(len(money))})

    threats = [
        {"id": i["id"], "t": _ts(i.get("occurred_at") or i["created_at"])}
        for i in incidents
        if i.get("category") == "threats" or THREAT.search(text(i))
    ]
    if len(threats) >= 3:
        latest = max(d["t"] for d in threats)
        month = 30 * 86400
        recent = [d for d in threats if d["t"] > latest - month]
        before = [d for d in threats if latest - 2 * month < d["t"] <= latest - month]
        if len(recent) > len(before):
            out.append({"kind": "threats_increasing", "incident_ids": [d["id"] for d in threats], "detail": f"{len(before)} - {len(recent)}"})

    by_account: dict[str, list[str]] = {}
    for i in incidents:  # only accounts the user typed in; never guess identities
        for a in i.get("involved_accounts") or []:
            key = a.strip().lower()
            if key:
                by_account.setdefault(key, []).append(i["id"])
    for account, ids in by_account.items():
        if len(ids) >= 2:
            out.append({"kind": "same_account", "incident_ids": ids, "detail": account})
    return out


SCAM_RULES = {
    "advance_payment": r"[^.\n]*\b(registration fee|processing fee|security deposit|training fee|pay (?:first|in advance|upfront)|advance payment)\b[^.\n]*|[^।\n]*(জামানত|অগ্রিম|রেজিস্ট্রেশন ফি)[^।\n]*",
    "unclear_employer": r"[^.\n]*\b(confidential (?:company|client)|reputed (?:company|organi[sz]ation)|multinational company|company name will be)\b[^.\n]*",
    "unrealistic_pay": r"[^.\n]*\b(earn|salary|income)\b[^.\n]*\b(\d{2,3},?000|lakh|per day|daily|from home)\b[^.\n]*",
    "sensitive_documents": r"[^.\n]*\b(nid|national id|passport|bank (?:details|account)|otp|pin|photo of (?:you|yourself))\b[^.\n]*|[^।\n]*(এনআইডি|জাতীয় পরিচয়পত্র|পাসপোর্ট|ওটিপি)[^।\n]*",
    "pressure": r"[^.\n]*\b(today only|within 24 hours|limited seats|urgent(?:ly)?|last chance|immediately)\b[^.\n]*",
    "off_platform": r"[^.\n]*\b(whatsapp|telegram|imo|gmail\.com|yahoo\.com)\b[^.\n]*",
}
_SCAM = {k: re.compile(v, re.I) for k, v in SCAM_RULES.items()}


def explain_scam(text: str) -> list[dict]:
    out = []
    for signal, rx in _SCAM.items():
        m = rx.search(text or "")
        if m:
            out.append({"signal": signal, "quote": m.group(0).strip()[:200]})
    return out


def build_manifest(incident: dict, evidence: list[dict], custody: list[dict]) -> dict:
    return {
        "manifest_version": "1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "incident_ref": str(incident["id"])[:8],
        "hash_algorithm": "SHA-256",
        "files": [
            {
                "evidence_id": e["id"],
                "original_filename": e["original_filename"],
                "mime": e["mime"],
                "size_bytes": e["size_bytes"],
                "sha256": e["sha256"],
                "uploaded_at": e["created_at"],
                "history": [
                    {"action": c["action"], "at": c["at"], "detail": c["detail"]}
                    for c in sorted(custody, key=lambda c: c["at"])
                    if c["evidence_id"] == e["id"]
                ],
            }
            for e in evidence
        ],
        "how_to_verify": "Compute the SHA-256 of the received file (Windows: certutil -hashfile FILE SHA256; macOS/Linux: shasum -a 256 FILE) and compare it with the sha256 value here. Equal values mean the file is byte-for-byte the one stored at upload.",
        "limitations": "A matching hash shows the file has not changed since it was uploaded to SheEvidence. It does not prove the file is genuine or when it was originally created.",
    }


def sniff_mime(data: bytes) -> str | None:
    """Check the file really is what it claims, from its first bytes."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return None