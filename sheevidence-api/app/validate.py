"""Timeline quote check, adapted from Alisba's backend (branch backend-setup, app/ai/validate.py).

An AI-drafted event is kept only if its quoted_span really appears in the text of the file it cites.
Every rejected event carries a plain reason, so we can see why the AI's claim was left out."""
from .analysis import is_grounded


def validate_events(events: list[dict], texts_by_evidence: dict[str, str]) -> tuple[list[dict], list[dict]]:
    accepted, rejected = [], []
    for ev in events:
        span = (ev.get("quoted_span") or "").strip()
        src = texts_by_evidence.get(ev.get("source_evidence_id", ""))
        if not ev.get("event"):
            rejected.append({**ev, "reason": "missing event text"})
        elif not span:
            rejected.append({**ev, "reason": "missing quoted_span"})
        elif src is None:
            rejected.append({**ev, "reason": "unknown source file"})
        elif not is_grounded(span, src):
            rejected.append({**ev, "reason": "span not found in OCR text"})
        else:
            accepted.append(ev)
    return accepted, rejected