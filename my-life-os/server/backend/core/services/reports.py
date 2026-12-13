"""Ҳисоботҳои рӯзона, ҳафтаина ва моҳона + содирот ба Excel (openpyxl) ва PDF (reportlab)."""
import io
import os
from collections import Counter
from datetime import date
from decimal import Decimal

from django.db.models import Avg, Sum

from ..models import DailyTask, Expense, Goal, HealthRecord, Income, Meal, Workout
from .calc import fin_stats, month_bounds, task_stats, total_balance, week_bounds

CAT_TJ = {"food": "Хӯрок", "transport": "Нақлиёт", "internet": "Интернет", "phone": "Телефон", "clothes": "Либос", "health": "Дору ва тиббӣ",
          "sport": "Варзиш", "study": "Таҳсил", "personal": "Хариди шахсӣ", "leisure": "Истироҳат", "savings": "Пасандоз", "debt": "Пардохти қарз",
          "other": "Дигар", "salary": "Музди меҳнат", "business": "Даромади тиҷорат", "received": "Маблағи гирифташуда", "gift": "Тӯҳфа", "other_in": "Дигар даромадҳо"}


def period_bounds(period: str, day: date):
    if period == "week":
        return week_bounds(day)
    if period == "month":
        return month_bounds(day)
    return day, day


def build_report(user, period: str, day: date) -> dict:
    a, b = period_bounds(period, day)
    f = fin_stats(user, a, b)
    ts = task_stats(user, a, b)
    tasks = DailyTask.active.filter(user=user, date__gte=a, date__lte=b)
    reasons = Counter(t.skip_reason for t in tasks.filter(done=False).exclude(skip_reason=""))
    hr = HealthRecord.active.filter(user=user, date__gte=a, date__lte=b)
    weights = list(HealthRecord.active.filter(user=user, date__lte=b, weight_kg__isnull=False).order_by("date").values_list("date", "weight_kg"))
    before = [w for dt, w in weights if dt < a]
    inside = [w for dt, w in weights if dt >= a]
    w0 = before[-1] if before else (inside[0] if inside else None)
    w1 = inside[-1] if inside else None
    meals = Meal.active.filter(user=user, date__gte=a, date__lte=b)
    wos = Workout.active.filter(user=user, date__gte=a, date__lte=b)
    goals = []
    for g in Goal.active.filter(user=user, start_date__lte=b, end_date__gte=a):
        gt = DailyTask.active.filter(user=user, goal=g)
        n, dn = gt.count(), gt.filter(done=True).count()
        goals.append({"title": g.title, "metric": g.metric, "sessions": n, "done": dn, "percent": round(dn * 100 / n) if n else 0})
    avg_sleep = hr.aggregate(v=Avg("sleep_hours"))["v"]
    avg_water = hr.aggregate(v=Avg("water_ml"))["v"]
    recs = []
    if ts["total"] and ts["percent"] < 70:
        recs.append(f"Иҷрои нақша {ts['percent']}% буд. Шумораи вазифаҳоро кам кунед ё вақти бештар ҷудо кунед.")
    if f["income"] > 0 and f["savings"] / f["income"] < Decimal("0.1"):
        recs.append("Кӯшиш кунед ҳадди ақал 10% даромадро пасандоз кунед.")
    if avg_sleep and avg_sleep < user.sleep_goal_h - Decimal("0.5"):
        recs.append(f"Хоби миёна аз {user.sleep_goal_h} соат кам аст. Барвақттар хоб равед.")
    if avg_water and avg_water < user.water_goal_ml * 0.8:
        recs.append("Миқдори об аз меъёр кам аст.")
    if reasons:
        recs.append(f"Сабаби асосии иҷро нашудан: «{reasons.most_common(1)[0][0]}».")
    if not recs:
        recs.append("Натиҷаҳо хубанд. Ҳамин реҷаро идома диҳед.")
    return {
        "period": period, "start": a.isoformat(), "end": b.isoformat(), "tasks": ts,
        "finance": {k: (str(v) if isinstance(v, Decimal) else {c: str(x) for c, x in v.items()}) for k, v in f.items()},
        "balance": str(total_balance(user)),
        "nutrition": {"kcal": meals.aggregate(s=Sum("kcal"))["s"] or 0, "price": str(meals.aggregate(s=Sum("price"))["s"] or Decimal("0.00"))},
        "workouts": {"count": wos.count(), "minutes": wos.aggregate(s=Sum("duration_min"))["s"] or 0, "kcal": wos.aggregate(s=Sum("kcal"))["s"] or 0},
        "health": {"weight_start": str(w0) if w0 else None, "weight_end": str(w1) if w1 else None,
                   "weight_change": str(w1 - w0) if (w0 and w1) else None, "avg_sleep": round(float(avg_sleep), 2) if avg_sleep else None,
                   "avg_water_ml": round(float(avg_water)) if avg_water else None},
        "skip_reasons": dict(reasons), "goals": goals, "recommendations": recs,
    }


def _rows(user, a, b):
    yield "Вазифаҳо", ["Сана", "Вақт", "Ном", "Категория", "Дақ", "Иҷро", "Сабаб"], [
        [t.date, t.time, t.title, t.category, t.duration_min, "ҳа" if t.done else "не", t.skip_reason] for t in DailyTask.active.filter(user=user, date__gte=a, date__lte=b)]
    yield "Даромад", ["Сана", "Ном", "Категория", "Маблағ (TJS)", "Пардохт"], [
        [x.date, x.title, CAT_TJ.get(x.category, x.category), x.amount, x.payment_type] for x in Income.active.filter(user=user, date__gte=a, date__lte=b)]
    yield "Хароҷот", ["Сана", "Ном", "Категория", "Нарх", "Миқдор", "Маблағ (TJS)", "Пардохт"], [
        [x.date, x.title, CAT_TJ.get(x.category, x.category), x.price, x.quantity, x.amount, x.payment_type] for x in Expense.active.filter(user=user, date__gte=a, date__lte=b)]
    yield "Хӯрок", ["Сана", "Навъ", "Ном", "Грамм", "Ккал", "Сафеда", "Равған", "Карбогидрат", "Нарх"], [
        [x.date, x.meal_type, x.name, x.grams, x.kcal, x.protein, x.fat, x.carbs, x.price] for x in Meal.active.filter(user=user, date__gte=a, date__lte=b)]
    yield "Саломатӣ", ["Сана", "Вазн", "Об (мл)", "Хоб", "Сифати хоб", "Қадам", "Ҳиссиёт"], [
        [x.date, x.weight_kg, x.water_ml, x.sleep_hours, x.sleep_quality, x.steps, x.mood] for x in HealthRecord.active.filter(user=user, date__gte=a, date__lte=b)]
    yield "Машқ", ["Сана", "Ном", "Навъ", "Дақ", "Вазн", "Сет", "Такрор", "Ккал"], [
        [x.date, x.name, x.workout_type, x.duration_min, x.weight_kg, x.sets, x.reps, x.kcal] for x in Workout.active.filter(user=user, date__gte=a, date__lte=b)]


def to_xlsx(user, rep: dict) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Font
    wb = Workbook()
    ws = wb.active
    ws.title = "Ҳисобот"
    f, t = rep["finance"], rep["tasks"]
    for row in [["MY LIFE OS", rep["period"]], ["Давра", f"{rep['start']} — {rep['end']}"], ["Иҷрои нақша, %", t["percent"]],
                ["Вазифаҳо", f"{t['done']} / {t['total']}"], ["Даромад", Decimal(f["income"])], ["Хароҷот", Decimal(f["expense"])],
                ["Пасандоз", Decimal(f["savings"])], ["Бақияи умумӣ", Decimal(rep["balance"])], [], ["Тавсияҳо"]] + [[r] for r in rep["recommendations"]]:
        ws.append(row)
    ws["A1"].font = Font(bold=True, size=14)
    ws.column_dimensions["A"].width = 28
    ws.column_dimensions["B"].width = 30
    a, b = date.fromisoformat(rep["start"]), date.fromisoformat(rep["end"])
    for title, head, rows in _rows(user, a, b):
        s = wb.create_sheet(title)
        s.append(head)
        for c in s[1]:
            c.font = Font(bold=True)
        for r in rows:
            s.append(r)
        for col in "ABCDEFGHI":
            s.column_dimensions[col].width = 16
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def to_pdf(user, rep: dict) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    font = "Helvetica"
    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", os.path.join(os.path.dirname(__file__), "DejaVuSans.ttf")):
        if os.path.exists(path):  # ҳарфҳои кириллӣ ва тоҷикӣ (ҳ ҷ ӣ ӯ қ ғ)
            pdfmetrics.registerFont(TTFont("DejaVu", path))
            font = "DejaVu"
            break
    h1 = ParagraphStyle("h1", fontName=font, fontSize=18, leading=22, spaceAfter=8)
    h2 = ParagraphStyle("h2", fontName=font, fontSize=13, leading=16, spaceBefore=10, spaceAfter=4)
    p = ParagraphStyle("p", fontName=font, fontSize=10.5, leading=14)
    f, t = rep["finance"], rep["tasks"]
    names = {"day": "Ҳисоботи рӯзона", "week": "Ҳисоботи ҳафтаина", "month": "Ҳисоботи моҳона"}
    story = [Paragraph(f"MY LIFE OS — {names.get(rep['period'], '')}", h1), Paragraph(f"{rep['start']} — {rep['end']} · {user.first_name or user.username}", p), Spacer(1, 8)]
    data = [["Иҷрои нақша", f"{t['percent']}% ({t['done']}/{t['total']})"], ["Самаранокии вақт", f"{t['efficiency']}%"],
            ["Даромад", f"{f['income']} сомонӣ"], ["Хароҷот", f"{f['expense']} сомонӣ"], ["Пасандоз", f"{f['savings']} сомонӣ"],
            ["Бақияи умумӣ", f"{rep['balance']} сомонӣ"], ["Калория", str(rep["nutrition"]["kcal"])],
            ["Машқҳо", f"{rep['workouts']['count']} · {rep['workouts']['minutes']} дақ"],
            ["Тағйири вазн", f"{rep['health']['weight_change'] or '—'} кг"], ["Хоби миёна", f"{rep['health']['avg_sleep'] or '—'} соат"]]
    tbl = Table(data, colWidths=[200, 280])
    tbl.setStyle(TableStyle([("FONTNAME", (0, 0), (-1, -1), font), ("FONTSIZE", (0, 0), (-1, -1), 10.5),
                             ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#c7cfe6")), ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eef2ff"))]))
    story += [tbl, Paragraph("Хароҷот аз рӯи категория", h2)]
    for c, v in f["by_category"].items():
        story.append(Paragraph(f"• {CAT_TJ.get(c, c)}: {v} сомонӣ", p))
    story.append(Paragraph("Ҳадафҳо", h2))
    for g in rep["goals"]:
        story.append(Paragraph(f"• {g['title']}: {g['percent']}% ({g['done']}/{g['sessions']})", p))
    story.append(Paragraph("Тавсияҳо", h2))
    for r in rep["recommendations"]:
        story.append(Paragraph(f"• {r}", p))
    buf = io.BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, title="MY LIFE OS", leftMargin=40, rightMargin=40, topMargin=40, bottomMargin=40).build(story)
    return buf.getvalue()
