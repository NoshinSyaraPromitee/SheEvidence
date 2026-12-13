import json, httpx
from ..config import settings

TIMELINE_PROMPT = """You extract a chronological timeline from OCR'd evidence.
Return STRICT JSON only: {"events":[{"event": str, "date": str|null,
"precision": "exact"|"approx"|"unknown", "source_evidence_id": str,
"quoted_span": str}]}
Rules: "quoted_span" MUST be an exact substring from the provided text. Do not infer dates. Do not state guilt."""

async def extract_timeline(evidence_texts: list[dict]) -> dict:
    payload = [{"evidence_id": e["evidence_id"], "text": e["text"]} for e in evidence_texts]
    async with httpx.AsyncClient(timeout=90) as client:
        r = await client.post(
            f"{settings.llm_api_base}/chat/completions",
            headers={"Authorization": f"Bearer {settings.llm_api_key}"},
            json={
                "model": settings.llm_model,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "system", "content": TIMELINE_PROMPT}, {"role": "user", "content": json.dumps(payload)}],
                "temperature": 0,
            },
        )
    r.raise_for_status()
    return json.loads(r.json()["choices"][0]["message"]["content"])