def validate_events(events: list[dict], texts_by_evidence: dict[str, str]):
    accepted, rejected = [], []
    for ev in events:
        span = (ev.get("quoted_span") or "").strip()
        src = texts_by_evidence.get(ev.get("source_evidence_id", ""), "")
        if not span:
            rejected.append({**ev, "reason": "missing quoted_span"}); continue
        if " ".join(span.split()) in " ".join(src.split()):
            accepted.append(ev)
        else:
            rejected.append({**ev, "reason": "span not found in OCR text"})
    return accepted, rejected