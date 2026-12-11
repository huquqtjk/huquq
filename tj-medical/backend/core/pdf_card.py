"""PDF export of the medical card (TJ / RU / EN), Unicode-safe for Tajik letters (ғ ӣ қ ӯ ҳ ҷ)."""
from __future__ import annotations

import io
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from . import card_number

ASSETS = Path(__file__).resolve().parent.parent / "assets"
NAVY = colors.HexColor("#0B2A4A")
BLUE = colors.HexColor("#1565C0")
LIGHT = colors.HexColor("#F1F4F8")
RED = colors.HexColor("#C62828")

L = {
    "tj": {"title": "Корти электронии тиббӣ", "card": "Рақами корт", "born": "Санаи таваллуд", "sex": "Ҷинс",
           "male": "мард", "female": "зан", "blood": "Гурӯҳи хун", "inst": "Муассисаи вобаста",
           "generated": "Сана ва вақти тартиб", "none": "Сабт нест", "by": "Муаллиф",
           "foot": "Ҳуҷҷати иттилоотӣ. Аслияти сабтҳо дар сервери TJ MEDICAL бо имзои электронӣ тасдиқ мешавад.",
           "sections": {"allergy": "Аллергия", "condition": "Бемориҳо", "medication": "Доруҳо",
                        "vaccination": "Эмгузаронӣ", "lab_result": "Таҳлилҳо", "diagnostic": "Ташхисҳо",
                        "visit": "Муроҷиат ба духтур", "surgery": "Ҷарроҳиҳо", "hospitalization": "Бистаришавӣ",
                        "document": "Ҳуҷҷатҳо"}},
    "ru": {"title": "Электронная медицинская карта", "card": "Номер карты", "born": "Дата рождения", "sex": "Пол",
           "male": "муж.", "female": "жен.", "blood": "Группа крови", "inst": "Прикреплён к",
           "generated": "Сформировано", "none": "Нет записей", "by": "Автор",
           "foot": "Информационный документ. Подлинность записей подтверждается электронной подписью на сервере TJ MEDICAL.",
           "sections": {"allergy": "Аллергии", "condition": "Заболевания", "medication": "Лекарства",
                        "vaccination": "Вакцинация", "lab_result": "Анализы", "diagnostic": "Диагностика",
                        "visit": "Приёмы врача", "surgery": "Операции", "hospitalization": "Госпитализации",
                        "document": "Документы"}},
    "en": {"title": "Electronic Medical Card", "card": "Card number", "born": "Date of birth", "sex": "Sex",
           "male": "male", "female": "female", "blood": "Blood type", "inst": "Registered with",
           "generated": "Generated", "none": "No records", "by": "Author",
           "foot": "Informational copy. Authenticity of records is verified by electronic signature on the TJ MEDICAL server.",
           "sections": {"allergy": "Allergies", "condition": "Conditions", "medication": "Medications",
                        "vaccination": "Vaccinations", "lab_result": "Laboratory results", "diagnostic": "Diagnostics",
                        "visit": "Doctor visits", "surgery": "Surgeries", "hospitalization": "Hospitalizations",
                        "document": "Documents"}},
}
ENUMS = {
    "tj": {"low": "паст", "moderate": "миёна", "high": "баланд", "critical": "хатарнок", "active": "ҷорӣ",
           "resolved": "шифо ёфт", "chronic": "музмин"},
    "ru": {"low": "низкий", "moderate": "средний", "high": "высокий", "critical": "критический", "active": "активное",
           "resolved": "излечено", "chronic": "хроническое"},
    "en": {"low": "low", "moderate": "moderate", "high": "high", "critical": "critical", "active": "active",
           "resolved": "resolved", "chronic": "chronic"},
}
ORDER = ("allergy", "condition", "medication", "vaccination", "lab_result", "diagnostic", "visit",
         "surgery", "hospitalization", "document")

_fonts_ready = False


def _fonts():
    global _fonts_ready
    if not _fonts_ready:
        pdfmetrics.registerFont(TTFont("DejaVu", str(ASSETS / "fonts" / "DejaVuSans.ttf")))
        pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(ASSETS / "fonts" / "DejaVuSans-Bold.ttf")))
        _fonts_ready = True


def summarize(rec: dict, lang: str = "en") -> str:
    d, s = rec.get("data") or {}, rec["section"]
    en = ENUMS.get(lang, ENUMS["en"])
    if s == "allergy":
        return f"{d.get('substance')} — {en.get(d.get('severity'), d.get('severity'))}" + (f"; {d['reaction']}" if d.get("reaction") else "")
    if s == "condition":
        code = f" ({rec['code']})" if rec.get("code") else ""
        return f"{d.get('name')}{code} — {en.get(d.get('status'), d.get('status'))}" + (f" · {en['chronic']}" if d.get("chronic") else "")
    if s == "medication":
        return f"{d.get('name')} {d.get('dose')} — {d.get('instructions')}"
    if s == "vaccination":
        return f"{d.get('vaccine')} — {d.get('dose')}"
    if s == "lab_result":
        items = ", ".join(f"{i.get('name')}: {i.get('value')} {i.get('unit') or ''}".strip() for i in d.get("items") or [])
        return f"{d.get('lab_name')}: {items}"
    if s == "diagnostic":
        return f"{(d.get('modality') or '').upper()}: {d.get('conclusion')}"
    if s == "visit":
        return f"{d.get('reason')}" + (f" → {d['diagnosis']}" if d.get("diagnosis") else "")
    if s == "surgery":
        return d.get("procedure", "")
    if s == "hospitalization":
        return f"{d.get('reason')} ({d.get('admitted')} – {d.get('discharged') or '…'})"
    return d.get("title", "")


def _date_of(rec: dict) -> str:
    d = rec.get("data") or {}
    return str(d.get("date") or d.get("start") or d.get("onset") or d.get("admitted") or rec.get("effective_date")
               or (rec.get("created_at") or "")[:10] or "")


def build_card_pdf(patient: dict, records: list[dict], lang: str = "tj", generated_at: str = "",
                   institution_name: str = "") -> bytes:
    _fonts()
    t = L.get(lang, L["tj"])
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=14 * mm,
                            bottomMargin=16 * mm, title=t["title"], author="TJ MEDICAL")
    body = ParagraphStyle("b", fontName="DejaVu", fontSize=9.5, leading=13, alignment=TA_LEFT)
    small = ParagraphStyle("s", parent=body, fontSize=8, textColor=colors.HexColor("#5B6B7F"), leading=10)
    h1 = ParagraphStyle("h1", parent=body, fontName="DejaVu-Bold", fontSize=16, textColor=NAVY, leading=20)
    h2 = ParagraphStyle("h2", parent=body, fontName="DejaVu-Bold", fontSize=11.5, textColor=BLUE, leading=15,
                        spaceBefore=8, spaceAfter=3)

    story = []
    logo = ASSETS / "brand" / "logo.png"
    head_left = Image(str(logo), width=20 * mm, height=20 * mm) if logo.exists() else Paragraph("", body)
    fio = " ".join(x for x in (patient.get("last_name"), patient.get("first_name"), patient.get("patronymic")) if x)
    head = Table([[head_left, [Paragraph("TJ MEDICAL · " + t["title"], h1), Paragraph(fio, ParagraphStyle(
        "n", parent=h1, fontSize=13, textColor=colors.black))]]], colWidths=[24 * mm, None])
    head.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story += [head, Spacer(1, 4 * mm)]

    info = [
        [t["card"], card_number.display(patient["card_number"]), t["born"], patient.get("birth_date", "")],
        [t["sex"], t.get(patient.get("sex", ""), "—"), t["blood"], patient.get("blood_type") or "—"],
        [t["inst"], institution_name or "—", t["generated"], generated_at],
    ]
    it = Table([[Paragraph(str(c), body) for c in row] for row in info], colWidths=[30 * mm, 58 * mm, 32 * mm, None])
    it.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), LIGHT), ("BOX", (0, 0), (-1, -1), 0.5, BLUE),
                            ("TEXTCOLOR", (0, 0), (0, -1), NAVY), ("TEXTCOLOR", (2, 0), (2, -1), NAVY),
                            ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story += [it]

    current = [r for r in records if r.get("status") != "entered_in_error"]
    for sec in ORDER:
        rows = sorted((r for r in current if r["section"] == sec), key=_date_of, reverse=True)
        title = t["sections"][sec]
        story.append(Paragraph(title, ParagraphStyle("h2r", parent=h2, textColor=RED) if sec == "allergy" else h2))
        if not rows:
            story.append(Paragraph(t["none"], small))
            continue
        data = []
        for r in rows:
            author = (r.get("author") or {}).get("name", "")
            inst = (r.get("institution") or {}).get("name", "")
            meta = " · ".join(x for x in (author, inst) if x)
            data.append([Paragraph(_date_of(r), body),
                         [Paragraph(summarize(r, lang), body), Paragraph(meta, small) if meta else Spacer(1, 0)]])
        tb = Table(data, colWidths=[24 * mm, None])
        tb.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#D5DCE5")),
                                ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        story.append(tb)

    story += [Spacer(1, 6 * mm), Paragraph(t["foot"], small)]
    doc.build(story)
    return buf.getvalue()
