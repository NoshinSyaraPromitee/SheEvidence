"""Help numbers. One list for the whole project: read from the frontend's src/data/resources.ts,
so a number fixed there is fixed here too (Render checks out the whole repo)."""
import json
import re
from pathlib import Path

_TS = Path(__file__).resolve().parents[2] / "sheevidence-web" / "src" / "data" / "resources.ts"


def _load() -> list[dict]:
    src = _TS.read_text(encoding="utf-8")
    body = src[src.index("= [") + 2 : src.rindex("]") + 1]
    body = re.sub(r"(\n\s*)(\w+):", r'\1"\2":', body)  # keys -> "keys"
    body = re.sub(r",(\s*[}\]])", r"\1", body)  # no trailing commas
    return json.loads(body)


RESOURCES = _load()