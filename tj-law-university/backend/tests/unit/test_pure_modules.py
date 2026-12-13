"""Тестҳои модулҳои мустақил (бе Django): pytest tests/unit"""
import io
import os
from decimal import Decimal
from pathlib import Path

import pytest

from apps.ai import assistant
from apps.assessments import grading
from apps.core.filecheck import UploadRejected, check_upload
from apps.core.text import fix_legacy_tajik, fold_for_search
from apps.legislation.parser import article_sort_key, parse_act, parse_amendments
from apps.practice import rendering

BASE = Path(__file__).resolve().parents[2]


# --- матн
def test_legacy_tajik_letters_are_fixed():
    assert fix_legacy_tajik("Њуќуќи љиноятї") == "Ҳуқуқи ҷиноятӣ"


def test_search_folding_treats_tajik_and_russian_variants_equally():
    assert fold_for_search("Иброҳимзода Д.Қ.") == fold_for_search("Иброхимзода Д.К.")


# --- файлҳо
def test_pdf_with_valid_signature_is_accepted():
    assert check_upload("book.pdf", b"%PDF-1.7\n...", 1000, "pdf", 10) == ".pdf"


def test_renamed_executable_is_rejected():
    with pytest.raises(UploadRejected):
        check_upload("book.pdf", b"MZ\x90\x00", 1000, "pdf", 10)


def test_wrong_extension_and_size_rejected():
    with pytest.raises(UploadRejected):
        check_upload("song.exe", b"ID3", 10, "audio", 10)
    with pytest.raises(UploadRejected):
        check_upload("big.mp3", b"ID3", 11 * 1024 * 1024, "audio", 10)


def test_html_with_script_rejected():
    with pytest.raises(UploadRejected):
        check_upload("x.html", b"<html><script>alert(1)</script>", 100, "document", 10)


# --- қонунгузорӣ
SAMPLE_ACT = """ҚОНУНИ ҶУМҲУРИИ ТОҶИКИСТОН
Дар бораи санади намунавӣ
(Ахбори Маҷлиси Олии Ҷумҳурии Тоҷикистон, с. 2009, №3, мод.85)
(Қонуни ҶТ аз 2.01.2018 № 1501, аз 20.06.2024 №2076)

БОБИ 1. МУҚАРРАРОТИ УМУМӢ
Моддаи 1. Мақсади Қонуни мазкур
Мақсади Қонуни мазкур аз фароҳам овардани шароит иборат мебошад.
Моддаи 2. Мафҳумҳои асосӣ
Дар Қонуни мазкур мафҳумҳои зерин истифода мешаванд:
- мафҳуми якум.
12
БОБИ 2. ҚОИДАҲОИ МАХСУС
Моддаи 3. Ҳуқуқҳо
Матни моддаи сеюм.
Моддаи 3(1). Моддаи иловагӣ
Матни моддаи иловагӣ.
"""


def test_act_is_split_into_articles_and_chapters():
    act = parse_act(SAMPLE_ACT)
    numbers = [a.number for a in act.articles]
    assert numbers == ["1", "2", "3", "3(1)"]
    assert act.articles[0].title == "Мақсади Қонуни мазкур"
    assert act.articles[2].chapter.startswith("Боби 2")
    assert "12" not in act.articles[1].text.split()  # рақами саҳифа хориҷ шуд


def test_amendments_are_detected():
    found = parse_amendments(SAMPLE_ACT)
    assert [n for _, n in found] == ["1501", "2076"]
    assert found[0][0].year == 2018


def test_article_sort_key_orders_inserted_articles():
    assert article_sort_key("3") < article_sort_key("3(1)") < article_sort_key("4")


# --- баҳогузорӣ
def test_single_choice_grading():
    assert grading.grade_choice("single", [5], [5], 2) == (True, Decimal("2"))
    assert grading.grade_choice("single", [5], [6], 2) == (False, Decimal("0"))
    assert grading.grade_choice("single", [5], [], 2) == (False, Decimal("0"))


def test_multiple_choice_requires_exact_set():
    assert grading.grade_choice("multiple", [1, 2], [1, 2], 1)[0] is True
    assert grading.grade_choice("multiple", [1, 2], [1], 1)[0] is False
    assert grading.grade_choice("multiple", [1, 2], [1, 2, 3], 1)[0] is False


def test_percent_and_letter():
    assert grading.percent(17, 20) == Decimal("85.00")
    assert grading.letter_for(Decimal("85"))[0] == "B+"
    assert grading.letter_for(Decimal("100"))[0] == "A"
    assert grading.letter_for(Decimal("10"))[0] == "F"


def test_ticket_generator_has_no_duplicates_inside_ticket():
    theory = [(i, i % 5) for i in range(1, 31)]
    tickets = grading.generate_tickets(theory, [101, 102], tickets_count=20, per_ticket=3, seed=7)
    assert len(tickets) == 20
    for t in tickets:
        assert len(t) == 4 and len(set(t[:3])) == 3 and t[3] in (101, 102)
    assert tickets == grading.generate_tickets(theory, [101, 102], tickets_count=20, per_ticket=3, seed=7)


def test_ticket_generator_rejects_small_pool():
    with pytest.raises(ValueError):
        grading.generate_tickets([(1, None)], [], 5, 3)


# --- ҳуҷҷатҳо
def test_template_rendering_marks_missing_fields():
    body = "Ба {{court}}\nаз {{plaintiff}}"
    assert rendering.placeholders(body) == ["court", "plaintiff"]
    assert rendering.render(body, {"court": "Суди ноҳияи Сино"}) == "Ба Суди ноҳияи Сино\nаз [__________]"
    assert rendering.missing_required([{"name": "plaintiff", "required": True}], {}) == ["plaintiff"]


def test_docx_export_contains_tajik_text():
    from docx import Document

    data = rendering.to_docx("Ариза", "Матн бо ҳарфҳои ғ, қ, ҳ, ӯ, ҷ, ӣ")
    doc = Document(io.BytesIO(data))
    text = "\n".join(p.text for p in doc.paragraphs)
    assert "ғ, қ, ҳ, ӯ, ҷ, ӣ" in text and rendering.EDU_MARK in text


@pytest.mark.skipif(not os.path.exists("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"), reason="DejaVu нест")
def test_pdf_export_produces_pdf():
    data = rendering.to_pdf("Хулосаи ҳуқуқӣ", "САВОЛ\nМатни тоҷикӣ: ҳуқуқ",
                            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
    assert data.startswith(b"%PDF-") and len(data) > 1000


# --- зеҳни сунъӣ
def test_ai_without_sources_says_it_has_no_verified_information():
    text, grounded, used_llm = assistant.answer("ask", "Ҷазо барои X чист?", [], "anthropic", "key", "m")
    assert text == assistant.NO_SOURCE_MESSAGE and grounded and not used_llm


def test_ai_extractive_answer_cites_act_article_and_revision():
    sources = [{"title": "КҶ ҶТ, моддаи 1", "text": "Матни модда дар бораи қонунгузории ҷиноятӣ.",
                "citation": {"act": "Кодекси ҷиноятӣ", "article": "1", "revision_date": "2025-01-01"}}]
    text, grounded, used_llm = assistant.answer("ask", "қонунгузории ҷиноятӣ", sources)
    assert "[M1]" in text and "моддаи 1" in text and "2025-01-01" in text and not used_llm


def test_ai_grounding_check():
    assert assistant.is_grounded("Ҷавоб [M1] ва [M2].", 2)
    assert not assistant.is_grounded("Ҷавоб бе иқтибос.", 2)
    assert not assistant.is_grounded("Ҷавоб [M5].", 2)


# --- ҷадвали дарсӣ
PDF = BASE / "seed" / "source" / "timetable_2026_2027_s1.pdf"


@pytest.mark.skipif(not PDF.exists(), reason="PDF-и ҷадвал нест")
def test_official_timetable_pdf_is_parsed():
    pdfplumber = pytest.importorskip("pdfplumber")  # noqa: F841
    from apps.academics import timetable as T

    layouts = {1: [(2, "АБВ", "tg"), (2, "ГДЕ", "tg"), (2, "ЁЖЗ", "tg"), (2, "КЛМ", "tg"), (2, "РУС", "ru"),
                   (4, "АБВ", "tg"), (4, "ГДЕ", "tg"), (4, "ЁЖЗ", "tg"), (4, "КЛМ", "tg"), (4, "РУС", "ru")]}
    entries, warnings = T.parse_pdf(str(PDF), layouts=layouts)
    assert len(entries) > 450
    seed = T.build_seed(entries)
    assert len(seed["groups"]) == 17
    names = {s["name_tg"] for s in seed["subjects"]}
    assert "Криминалистика" in names and "Ҳуқуқи мурофиаи ҷиноятӣ" in names
    assert not any("Уголовное" in n for n in names)  # номҳои русӣ ба фанҳои тоҷикӣ пайваст шуданд
    first = next(e for e in entries if e["group"] == "АБВ" and e["course"] == 1 and e["day"] == "monday")
    assert first["start"] == "13:00" and first["subject"] == "Диншиносӣ" and first["room"] == "F-1"


def test_shipped_timetable_seed_is_consistent():
    import json

    seed = json.loads((BASE / "seed" / "timetable_2026_2027_s1.json").read_text(encoding="utf-8"))
    groups = {g["code"] for g in seed["groups"]}
    subjects = {s["name_tg"] for s in seed["subjects"]}
    teachers = {t["name"] for t in seed["teachers"]}
    assert len(seed["entries"]) == 480 and len(seed["electives"]) == 20
    for e in seed["entries"]:
        assert e["group"] in groups and e["subject"] in subjects
        for t in e["teachers"]:
            assert t.get("group") or t["name"] in teachers
    assert seed["meta"]["dean"] == "Раҳмонзода М.Ҷ."
