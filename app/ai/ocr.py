import base64, httpx
from ..config import settings

async def run_ocr(image_bytes: bytes, mime: str) -> str:
    b64 = base64.b64encode(image_bytes).decode("utf-8")
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            f"{settings.llm_api_base}/chat/completions",
            headers={"Authorization": f"Bearer {settings.llm_api_key}"},
            json={
                "model": settings.llm_model,
                "messages": [{
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Extract all text exactly as it appears. Preserve line breaks. If no text, return 'NO TEXT'."},
                        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                    ],
                }],
                "temperature": 0,
            },
        )
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]