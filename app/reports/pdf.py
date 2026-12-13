from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors

def build_report(incident: dict, events: list[dict], evidence: list[dict]) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
    styles = getSampleStyleSheet()
    story = [Paragraph("SheEvidence — Incident Report (Draft)", styles["Heading1"])]
    story.append(Paragraph("Draft only. AI-assisted. Not legal advice.", ParagraphStyle("s", parent=styles["BodyText"], fontSize=8, textColor=colors.grey)))
    story.append(Spacer(1, 0.5*cm))
    story.append(Paragraph(f"<b>Category:</b> {incident['category']}", styles["BodyText"]))
    story.append(Paragraph("<b>Narrative:</b>", styles["BodyText"]))
    story.append(Paragraph(incident.get("narrative", "").replace("\n", "<br/>"), styles["BodyText"]))
    story.append(Spacer(1, 0.5*cm))
    story.append(Paragraph("Chronology", styles["Heading2"]))
    for e in events: story.append(Paragraph(f"• <b>{e.get('date') or 'Unknown'}</b> — {e['event']}", styles["BodyText"]))
    story.append(Spacer(1, 0.5*cm))
    story.append(Paragraph("Evidence Index", styles["Heading2"]))
    rows = [["File", "Size", "SHA-256"]]
    for it in evidence: rows.append([it["original_filename"], str(it["size_bytes"]), it["sha256"][:16]])
    t = Table(rows, colWidths=[7*cm, 3*cm, 6*cm])
    t.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.lightgrey), ("GRID", (0,0), (-1,-1), 0.25, colors.grey)]))
    story.append(t)
    doc.build(story)
    return buf.getvalue()