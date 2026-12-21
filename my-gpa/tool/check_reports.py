"""Opens the exported sample files the way Excel and a PDF reader would.

    python3 tool/check_reports.py build/report_samples
"""
import pathlib
import subprocess
import sys

from openpyxl import load_workbook

folder = pathlib.Path(sys.argv[1])
names = {"tg": ("Ҷамъбаст", "Фанҳо"), "ru": ("Сводка", "Предметы")}
for language, sheets in names.items():
    book = load_workbook(folder / f"full_{language}.xlsx")
    assert tuple(book.sheetnames) == sheets, book.sheetnames
    subjects = book[sheets[1]]
    rows = list(subjects.iter_rows(min_row=2, values_only=True))
    assert len(rows) == 64, len(rows)
    assert [r[:2] for r in rows] == [(s, p) for s in range(1, 9) for p in range(1, 9)]
    points = credits = 0.0
    for r in rows:
        r1, r2, exam, total, gpa, credit = r[3], r[4], r[5], r[6], r[8], r[9]
        if total is None:
            assert None in (r1, r2, exam)
            continue
        assert abs(total - (r1 * 25 + r2 * 25 + exam * 50) / 100) < 0.006, r
        points += gpa * credit
        credits += credit
    summary = list(book[sheets[0]].iter_rows(values_only=True))
    overall = [r for r in summary if r[0] in ("GPA-и умумӣ", "Общий GPA")][0]
    assert abs(overall[1] - points / credits) < 1e-9, (overall, points / credits)

    text = subprocess.run(
        ["pdftotext", "-layout", folder / f"full_{language}.pdf", "-"],
        check=True, capture_output=True, text=True,
    ).stdout
    assert "Намуна Намунаев" in text and "Ҳуқуқи конститутсионӣ" in text, text[:800]
    assert f"{points / credits:.2f}" in text
    for name in ("full", "transcript", "semester", "blank"):
        info = subprocess.run(
            ["pdfinfo", folder / f"{name}_{language}.pdf"],
            check=True, capture_output=True, text=True,
        ).stdout
        print(language, name, [l for l in info.splitlines() if l.startswith("Pages")][0])
print("Excel and PDF files are correct")
