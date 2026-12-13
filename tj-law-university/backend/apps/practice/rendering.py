"""Пур кардани шаблонҳо ва содироти ҳуҷҷатҳо ба DOCX ва PDF (бе вобастагӣ аз Django)."""
import io
import os
import re

PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}")
EDU_MARK = "НАМУНАИ ТАЪЛИМӢ — TJ LAW UNIVERSITY. Ҳуҷҷати расмӣ нест."


def placeholders(body: str):
    seen, out = set(), []
    for name in PLACEHOLDER_RE.findall(body or ""):
        if name not in seen:
            seen.add(name)
            out.append(name)
    return out


def render(body: str, data: dict) -> str:
    def repl(m):
        val = data.get(m.group(1))
        if val is None or str(val).strip() == "":
            return "[__________]"
        return str(val).replace("{{", "{ {").strip()

    return PLACEHOLDER_RE.sub(repl, body or "")


def missing_required(fields: list, data: dict):
    return [f["name"] for f in fields or [] if f.get("required") and not str(data.get(f["name"], "")).strip()]


def to_docx(title: str, text: str) -> bytes:
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt

    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Times New Roman"
    style.font.size = Pt(12)
    mark = doc.add_paragraph(EDU_MARK)
    mark.alignment = WD_ALIGN_PARAGRAPH.CENTER
    mark.runs[0].font.size = Pt(8)
    mark.runs[0].italic = True
    h = doc.add_paragraph(title)
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h.runs[0].bold = True
    h.runs[0].font.size = Pt(14)
    for block in text.split("\n"):
        p = doc.add_paragraph(block)
        if block.strip().isupper() and len(block.strip()) < 80:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for r in p.runs:
                r.bold = True
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _register_font(font_path, bold_path):
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont

    if "TJ-Regular" in pdfmetrics.getRegisteredFontNames():
        return "TJ-Regular", "TJ-Bold"
    if not font_path or not os.path.exists(font_path):
        raise RuntimeError(
            "Барои PDF ҳуруфи TTF бо ҳарфҳои тоҷикӣ лозим аст (масалан DejaVuSans). PDF_FONT_PATH-ро муайян кунед.")
    pdfmetrics.registerFont(TTFont("TJ-Regular", font_path))
    pdfmetrics.registerFont(TTFont("TJ-Bold", bold_path if bold_path and os.path.exists(bold_path) else font_path))
    return "TJ-Regular", "TJ-Bold"


def to_pdf(title: str, text: str, font_path: str, bold_path: str = "") -> bytes:
    from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
    from xml.sax.saxutils import escape

    regular, bold = _register_font(font_path, bold_path)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=30 * mm, rightMargin=15 * mm, topMargin=20 * mm,
                            bottomMargin=20 * mm, title=title)
    body = ParagraphStyle("body", fontName=regular, fontSize=12, leading=16, alignment=TA_JUSTIFY)
    head = ParagraphStyle("head", fontName=bold, fontSize=14, leading=18, alignment=TA_CENTER, spaceAfter=8)
    mark = ParagraphStyle("mark", fontName=regular, fontSize=7, leading=9, alignment=TA_CENTER, textColor="#711E35")
    story = [Paragraph(escape(EDU_MARK), mark), Spacer(1, 4 * mm), Paragraph(escape(title), head)]
    for block in text.split("\n"):
        if not block.strip():
            story.append(Spacer(1, 3 * mm))
            continue
        style = head if (block.strip().isupper() and len(block.strip()) < 80) else body
        story.append(Paragraph(escape(block), style))
    doc.build(story)
    return buf.getvalue()
