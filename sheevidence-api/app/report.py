"""PDF report with ReportLab. Bangla and Urdu are shaped with HarfBuzz (uharfbuzz)."""
import io
import re
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

import httpx
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

FONT_DIR = Path(__file__).resolve().parent.parent / "fonts"
# Hind Siliguri covers English and Bangla in one font (needed for correct Bangla shaping); Nastaliq for Urdu.
FONTS = {
    "Base": "https://raw.githubusercontent.com/google/fonts/main/ofl/hindsiliguri/HindSiliguri-Regular.ttf",
    "Base-Bold": "https://raw.githubusercontent.com/google/fonts/main/ofl/hindsiliguri/HindSiliguri-Bold.ttf",
    "Urdu": "https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNastaliqUrdu/hinted/ttf/NotoNastaliqUrdu-Regular.ttf",
}
_ready = False


def _fonts() -> bool:
    """Download the open-licensed fonts once, then register them."""
    global _ready
    if _ready:
        return True
    try:
        FONT_DIR.mkdir(exist_ok=True)
        for name, url in FONTS.items():
            f = FONT_DIR / url.rsplit("/", 1)[1]
            if not f.exists():
                r = httpx.get(url, timeout=60, follow_redirects=True)
                r.raise_for_status()
                f.write_bytes(r.content)
            pdfmetrics.registerFont(TTFont(name, str(f)))
        pdfmetrics.registerFontFamily("Base", normal="Base", bold="Base-Bold", italic="Base", boldItalic="Base-Bold")
        _ready = True
    except Exception:
        _ready = False
    return _ready


_UR = re.compile(r"([\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF \d.,:()\-]*)")


def rich(text: str | None, bold: bool = False) -> str:
    """Escape text; Urdu runs switch to the Nastaliq font."""
    s = escape(text or "")
    if _ready:
        s = _UR.sub(lambda m: f'<font name="Urdu">{m.group(1)}</font>', s)
    return s.replace("\n", "<br/>")


def _size(n: int) -> str:
    return f"{n / 1024 / 1024:.1f} MB" if n >= 1024 * 1024 else f"{n / 1024:.1f} KB"


def build_pdf(incident: dict, evidence: list[dict], events: list[dict], summary: str | None, country: str) -> bytes:
    ok = _fonts()
    base = "Base" if ok else "Helvetica"
    bold = "Base-Bold" if ok else "Helvetica-Bold"
    shp = 1 if ok else 0
    body = ParagraphStyle("body", fontName=base, fontSize=10, leading=15, shaping=shp)
    small = ParagraphStyle("small", parent=body, fontSize=8.5, leading=12, textColor=colors.HexColor("#3f3f46"))
    mono = ParagraphStyle("mono", parent=small, fontName="Courier", fontSize=7.5, leading=10, shaping=0)
    h1 = ParagraphStyle("h1", parent=body, fontName=bold, fontSize=17, leading=22, spaceAfter=4)
    h2 = ParagraphStyle("h2", parent=body, fontName=bold, fontSize=12, leading=16, spaceBefore=12, spaceAfter=6)
    th = ParagraphStyle("th", parent=small, fontName=bold, textColor=colors.black)
    grid = TableStyle(
        [
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#d4d4d8")),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f4f4f5")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]
    )
    made = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    story = [
        Paragraph("PRIVATE - MADE BY THE USER", small),
        Paragraph(rich(f"Record of what happened: {incident.get('title') or ''}", True), h1),
    ]
    meta = Table(
        [
            [Paragraph(x, th) for x in ("Ref", "Type", "Country", "Made on")],
            [Paragraph(x, small) for x in (str(incident["id"])[:8], incident["category"].replace("_", " "), country, made)],
        ],
        colWidths=[40 * mm, 45 * mm, 40 * mm, 45 * mm],
    )
    meta.setStyle(grid)
    story += [meta, Paragraph("In my own words", h2), Paragraph(rich(incident.get("narrative") or "-"), body)]
    when = incident.get("occurred_at")
    story.append(Paragraph(f"When it happened: {when or 'not given'} ({incident.get('date_precision')})", small))

    if summary:
        story += [Paragraph("Short summary (AI draft, checked by the user)", h2), Paragraph(rich(summary), body)]

    story.append(Paragraph("Events in order (AI draft, checked by the user)", h2))
    names = {str(e["id"]): e["original_filename"] for e in evidence}
    if events:
        rows = [[Paragraph(x, th) for x in ("#", "Date", "What happened", "From")]]
        for n, e in enumerate(events, 1):
            rows.append(
                [
                    Paragraph(str(n), small),
                    Paragraph(rich(f"{e.get('date') or '-'}\n({e.get('precision')})"), small),
                    Paragraph(rich(e.get("event")) + "<br/><font color='#52525b'>" + rich(f'"{e.get("quoted_span", "")}"') + "</font>", small),
                    Paragraph(rich(names.get(str(e.get("source_evidence_id")), "-")), small),
                ]
            )
        t = Table(rows, colWidths=[8 * mm, 30 * mm, 100 * mm, 32 * mm], repeatRows=1)
        t.setStyle(grid)
        story.append(t)
    else:
        story.append(Paragraph("No events were checked yet.", small))

    story.append(Paragraph("List of files", h2))
    rows = [[Paragraph(x, th) for x in ("File", "Type", "Size", "Added on (UTC)")]]
    for e in evidence:
        rows.append(
            [
                [Paragraph(rich(e["original_filename"]), small), Paragraph(f"SHA-256: {e['sha256']}", mono)],
                Paragraph(e["mime"], small),
                Paragraph(_size(e["size_bytes"]), small),
                Paragraph(str(e["created_at"])[:19].replace("T", " "), small),
            ]
        )
    t = Table(rows, colWidths=[95 * mm, 25 * mm, 20 * mm, 30 * mm], repeatRows=1)
    t.setStyle(grid)
    story += [
        t,
        Spacer(1, 10),
        Paragraph("Please note", h2),
        Paragraph(
            "Parts marked as AI drafts were made from the person's own files, then checked and fixed by them. "
            "This is not a police report or legal advice. It may or may not be accepted as proof. "
            "A matching SHA-256 shows a file has not changed since it was uploaded; it does not show when the file was made.",
            small,
        ),
    ]
    buf = io.BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm, title="Record of what happened").build(story)
    return buf.getvalue()