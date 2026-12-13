"""OCR and timeline drafting with Gemini. Without GEMINI_API_KEY it runs in a clearly labelled demo mode."""
import base64
import json
import re
import uuid

import httpx

from .validate import validate_events
from .config import GEMINI_API_KEY, GEMINI_MODEL

DEMO = not GEMINI_API_KEY
MODEL_NAME = "demo-sample (no AI key set)" if DEMO else GEMINI_MODEL

OCR_PROMPT = (
    "You are a careful transcription tool. Copy out ALL the text you can see in this file, exactly as written. "
    "Keep the original language and script (English, Bangla, Urdu or mixed). Do not translate, fix, summarise or explain. "
    "Keep line breaks, and keep each chat message with its date/time and sender on its own line when shown. "
    "If some text cannot be read, write [unclear]. Output only the transcribed text."
)

TIMELINE_PROMPT = """You help a person put their own evidence in date order. Below is text taken from their files.
Return JSON only, in this shape:
{"events":[{"event":"...","date":"YYYY-MM-DD" or "YYYY-MM-DD HH:MM" or null,"precision":"exact"|"approximate"|"unknown","source_evidence_id":"...","quoted_span":"..."}],
 "summary":"..."}
Rules:
- One event per thing that happened. "event" is a short, neutral description in the same language as the source.
- "quoted_span" MUST be copied character for character from that file's text. Never change or translate it.
- "source_evidence_id" must be the id of the file the quote comes from.
- Use "approximate" when the text says around/about/maybe; "unknown" with date null when there is no date.
- Do not add anything that is not in the text. Do not guess names, motives or guilt. Do not judge anyone.
- "summary": 2-3 plain sentences describing what the files contain, neutral, no blame, no advice.
FILES:
"""

DEMO_TEXT = "\n".join(
    [
        "[Synthetic demo text - no AI key set]",
        "12/11/2026 10:42 PM Unknown number: তুমি যদি টাকা না পাঠাও, ছবিগুলো সবাইকে পাঠিয়ে দেব।",
        "12/11/2026 10:45 PM Me: Please stop messaging me.",
        "14/11/2026 09:10 AM Unknown number: Last chance. Send 5000 taka by tonight.",
        "Around 20/11/2026 Same number called three times after midnight.",
    ]
)


def _gemini(parts: list[dict], json_out: bool) -> str:
    body: dict = {"contents": [{"role": "user", "parts": parts}]}
    if json_out:
        body["generationConfig"] = {"responseMimeType": "application/json"}
    r = httpx.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
        headers={"x-goog-api-key": GEMINI_API_KEY},
        json=body,
        timeout=120,
    )
    if r.status_code != 200:
        raise RuntimeError(f"Gemini error {r.status_code}: {r.text[:300]}")
    data = r.json()
    try:
        return "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"] if not p.get("thought"))
    except (KeyError, IndexError) as e:
        raise RuntimeError(f"Gemini returned no text: {str(data)[:300]}") from e


def ocr(data: bytes, mime: str) -> str:
    if DEMO:
        return DEMO_TEXT
    text = _gemini([{"inline_data": {"mime_type": mime, "data": base64.b64encode(data).decode()}}, {"text": OCR_PROMPT}], False)
    return text.strip()


_DATE = re.compile(r"^(around\s+)?(\d{1,2})/(\d{1,2})/(\d{4})(\s+\d{1,2}:\d{2}\s*(AM|PM)?)?\s*", re.I)


def _demo_events(texts: dict[str, str]) -> tuple[list[dict], str]:
    events = []
    for evid, text in texts.items():
        for line in (l.strip() for l in text.split("\n")):
            m = _DATE.match(line)
            if not m:
                continue
            around, dd, mm, yyyy, time_ = m.group(1), m.group(2), m.group(3), m.group(4), m.group(5)
            date = f"{yyyy}-{mm.zfill(2)}-{dd.zfill(2)}" + (f" {time_.strip()}" if time_ and not around else "")
            events.append({"event": line[m.end():], "date": date, "precision": "approximate" if around else "exact", "source_evidence_id": evid, "quoted_span": line})
    if texts:  # deliberately ungrounded, to show the source check rejecting it
        events.append({"event": "Sender said they know the user's home address", "date": None, "precision": "unknown", "source_evidence_id": next(iter(texts)), "quoted_span": "I know where you live"})
    return events, ""


def draft_timeline(texts: dict[str, str]) -> dict:
    """texts: evidence_id -> OCR text (user-corrected if they fixed it). Returns kept events, rejected events and a summary."""
    if DEMO:
        candidates, summary = _demo_events(texts)
    else:
        files = "\n\n".join(f'--- file id: {evid} ---\n{text}' for evid, text in texts.items())
        raw = _gemini([{"text": TIMELINE_PROMPT + files}], True)
        try:
            parsed = json.loads(re.sub(r"^```(json)?|```$", "", raw.strip()))
        except json.JSONDecodeError as e:
            raise RuntimeError("The AI answer was not valid JSON. Please try again.") from e
        candidates = parsed.get("events") or []
        summary = str(parsed.get("summary") or "")
    return _finish(candidates, summary, texts)


def sample_timeline(texts: dict[str, str]) -> dict:
    """Timeline for the demo account's sample record: same checks, no AI call (no cost, instant)."""
    candidates, summary = _demo_events(texts)
    return _finish(candidates, summary, texts)


def _finish(candidates: list, summary: str, texts: dict[str, str]) -> dict:
    drafted = []
    for c in candidates:
        if not isinstance(c, dict):
            continue
        ev = {
            "id": str(uuid.uuid4()),
            "event": str(c.get("event") or "").strip(),
            "date": (str(c["date"]).strip() or None) if c.get("date") else None,
            "precision": c.get("precision") if c.get("precision") in ("exact", "approximate", "unknown") else "unknown",
            "source_evidence_id": str(c.get("source_evidence_id") or ""),
            "quoted_span": str(c.get("quoted_span") or ""),
            "review_status": "needs_review",
        }
        drafted.append(ev)
    # The rule that matters: an event is kept only if its quote is really in that file's text.
    kept, rejected = validate_events(drafted, texts)

    kept.sort(key=lambda e: (e["date"] is None, e["date"] or ""))
    if not summary:
        dated = sorted(e["date"][:10] for e in kept if e["date"])
        summary = (
            f"The user uploaded {len(texts)} file(s). The extracted text contains {len(kept)} dated item(s)"
            + (f" between {dated[0]} and {dated[-1]}" if dated else "")
            + ". This draft is based only on the uploaded material and makes no judgement about any person."
        )
    return {"events": kept, "rejected": rejected, "summary": summary}