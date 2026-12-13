"""Ҳисобкуниҳои молиявӣ ва пешрафт. Ҳама маблағҳо Decimal (сомонӣ), бо 2 рақами баъд аз вергул."""
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Sum

from ..models import Budget, DailyTask, Expense, Income

ZERO = Decimal("0.00")
CENT = Decimal("0.01")


def q(x) -> Decimal:
    return (x or ZERO).quantize(CENT, rounding=ROUND_HALF_UP)


def month_bounds(day: date):
    return day.replace(day=1), day.replace(day=monthrange(day.year, day.month)[1])


def week_bounds(day: date):
    start = day - timedelta(days=day.weekday())  # Душанбе — рӯзи аввали ҳафта
    return start, start + timedelta(days=6)


def total(qs) -> Decimal:
    return q(qs.aggregate(s=Sum("amount"))["s"])


def fin_stats(user, a: date, b: date) -> dict:
    inc = Income.active.filter(user=user, date__gte=a, date__lte=b)
    exp = Expense.active.filter(user=user, date__gte=a, date__lte=b)
    income, expense = total(inc), total(exp)
    savings = total(exp.filter(category="savings"))
    by_cat = {r["category"]: q(r["s"]) for r in exp.values("category").annotate(s=Sum("amount")).order_by("-s")}
    by_in = {r["category"]: q(r["s"]) for r in inc.values("category").annotate(s=Sum("amount")).order_by("-s")}
    return {"income": income, "expense": expense, "net": income - expense, "savings": savings,
            "spend": expense - savings, "by_category": by_cat, "income_by_category": by_in}


def total_balance(user) -> Decimal:
    return q(user.start_balance + total(Income.active.filter(user=user)) - total(Expense.active.filter(user=user)))


def budget_info(user, day: date) -> dict:
    """Буҷет: сарфшуда (бе пасандоз), боқимонда ва маблағе, ки имрӯз харҷ кардан мумкин аст."""
    first, last = month_bounds(day)
    row = Budget.objects.filter(user=user, month=first, category="__total__").first()
    budget = q(row.limit_amount if row else user.month_budget)
    f = fin_stats(user, first, day)
    today_spend = total(Expense.active.filter(user=user, date=day).exclude(category="savings"))
    before = f["spend"] - today_spend
    days_left = (last - day).days + 1
    allow = q((budget - before) / days_left - today_spend)
    return {"budget": budget, "spent": f["spend"], "remain": budget - f["spend"], "days_left": days_left, "allow_today": allow}


def limit_alerts(user, day: date) -> list:
    first, last = month_bounds(day)
    f = fin_stats(user, first, last)
    out = []
    for b in Budget.objects.filter(user=user, month=first).exclude(category="__total__"):
        spent = f["by_category"].get(b.category, ZERO)
        if b.limit_amount > 0 and spent > b.limit_amount:
            out.append({"category": b.category, "limit": b.limit_amount, "spent": spent, "over": spent - b.limit_amount})
    return out


def task_stats(user, a: date, b: date) -> dict:
    qs = DailyTask.active.filter(user=user, date__gte=a, date__lte=b)
    n, done = qs.count(), qs.filter(done=True).count()
    skipped = qs.filter(done=False).exclude(skip_reason="").count()
    planned = qs.aggregate(s=Sum("duration_min"))["s"] or 0
    done_min = qs.filter(done=True).aggregate(s=Sum("duration_min"))["s"] or 0
    return {"total": n, "done": done, "skipped": skipped, "percent": round(done * 100 / n) if n else 0,
            "planned_min": planned, "done_min": done_min, "efficiency": round(done_min * 100 / planned) if planned else 0}
