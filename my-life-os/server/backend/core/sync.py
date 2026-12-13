"""Гузаронидани ҳуҷҷатҳои PWA (JSON) ба ҷадвалҳои релятсионии PostgreSQL.

Қоида: ҳеҷ чиз воқеан ҳазф намешавад. Агар сабт аз ҳуҷҷат нопадид шавад, ба он `deleted_at` гузошта мешавад.
"""
import re
from calendar import monthrange
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone

from .models import (AIConversation, Budget, DailyTask, Debt, Expense, Goal, HealthRecord, Income, Meal,
                     MonthlyPlan, Reminder, Schedule, ShoppingItem, ShoppingList, Workout)

CENT = Decimal("0.01")
MONTH_KEY = re.compile(r"^m-(\d{4})-(\d{2})$")


def money(x) -> Decimal:
    try:
        return Decimal(str(x if x not in (None, "") else 0)).quantize(CENT, rounding=ROUND_HALF_UP)
    except (InvalidOperation, ValueError):
        return Decimal("0.00")


def dec(x, places="0.001"):
    try:
        return Decimal(str(x if x not in (None, "") else 0)).quantize(Decimal(places), rounding=ROUND_HALF_UP)
    except (InvalidOperation, ValueError):
        return Decimal("0")


def num_or_none(x, places="0.01"):
    return None if x in (None, "") else dec(x, places)


def d(s):
    try:
        return date.fromisoformat(str(s)[:10])
    except (TypeError, ValueError):
        return None


def tm(s):
    try:
        return time.fromisoformat(str(s)[:5]) if s else None
    except (TypeError, ValueError):
        return None


def txt(s, n=None):
    s = "" if s is None else str(s)
    return s[:n] if n else s


def _upsert(model, user, cid, values):
    values = dict(values, deleted_at=None)
    obj, _ = model.objects.update_or_create(user=user, client_id=str(cid)[:64], defaults=values)
    return obj


def _retire(qs, keep):
    qs.filter(deleted_at__isnull=True).exclude(client_id__in=list(keep)).update(deleted_at=timezone.now())


@transaction.atomic
def sync_document(user, key: str, data: dict):
    if key == "profile":
        sync_profile(user, data)
    elif key == "health":
        sync_health(user, data)
    else:
        m = MONTH_KEY.match(key)
        if m:
            sync_month(user, int(m.group(1)), int(m.group(2)), data)


def sync_profile(user, p: dict):
    user.first_name = txt(p.get("name"), 150)
    user.lang = "ru" if p.get("lang") == "ru" else "tj"
    user.height_cm = int(float(p["height"])) if p.get("height") else None
    user.birth_year = int(float(p["birth"])) if p.get("birth") else None
    user.start_balance = money(p.get("start_balance"))
    user.month_budget = money(p.get("month_budget"))
    user.savings_goal = money(p.get("savings_goal"))
    user.water_goal_ml = int(float(p.get("water_goal") or 2500))
    user.sleep_goal_h = dec(p.get("sleep_goal") or 8, "0.1")
    user.kcal_goal = int(float(p.get("kcal_goal") or 2200))
    user.steps_goal = int(float(p.get("steps_goal") or 8000))
    user.save()

    keep = []
    for g in p.get("goals") or []:
        start, end = d(g.get("start")), d(g.get("end"))
        if not (g.get("id") and start and end):
            continue
        plan, _ = MonthlyPlan.objects.get_or_create(user=user, client_id=f"plan-{start:%Y-%m}",
                                                    defaults={"month": start.replace(day=1), "title": f"{start:%Y-%m}"})
        _upsert(Goal, user, g["id"], {
            "monthly_plan": plan, "title": txt(g.get("title"), 160), "description": txt(g.get("desc")),
            "category": txt(g.get("cat") or "study", 24), "start_date": start, "end_date": end,
            "priority": g.get("prio") if g.get("prio") in ("high", "mid", "low") else "mid",
            "days": [int(x) for x in (g.get("days") or []) if str(x).isdigit()], "pref_time": tm(g.get("time")),
            "session_minutes": int(float(g.get("dur") or 60)), "metric": g.get("metric") or "sessions",
            "target_value": num_or_none(g.get("mtarget")), "start_value": num_or_none(g.get("mstart")),
            "status": g.get("status") if g.get("status") in ("active", "paused", "done") else "active"})
        keep.append(g["id"])
    _retire(Goal.objects.filter(user=user), keep)

    keep = []
    for s in p.get("template") or []:
        if not s.get("id") or not tm(s.get("time")):
            continue
        _upsert(Schedule, user, s["id"], {"time": tm(s["time"]), "duration_min": int(float(s.get("dur") or 30)), "title": txt(s.get("title"), 160),
                                          "category": txt(s.get("cat") or "personal", 24), "days": s.get("days") or [], "cost": money(s.get("cost"))})
        keep.append(s["id"])
    _retire(Schedule.objects.filter(user=user), keep)

    keep = []
    for x in p.get("debts") or []:
        if not x.get("id"):
            continue
        _upsert(Debt, user, x["id"], {"person": txt(x.get("person"), 120), "debt_type": "lent" if x.get("type") == "lent" else "owe",
                                      "amount": money(x.get("amount")), "due_date": d(x.get("due")), "paid": bool(x.get("paid")), "note": txt(x.get("note"))})
        keep.append(x["id"])
    _retire(Debt.objects.filter(user=user), keep)

    month = timezone.localdate().replace(day=1)
    Budget.objects.update_or_create(user=user, month=month, category="__total__", defaults={"limit_amount": money(p.get("month_budget"))})
    for cat, lim in (p.get("limits") or {}).items():
        Budget.objects.update_or_create(user=user, month=month, category=txt(cat, 24), defaults={"limit_amount": money(lim)})

    rem = p.get("rem") or {}
    on = bool(rem.get("on", True))
    for kind, t_ in (("wake", rem.get("wake")), ("sleep", rem.get("sleep")), ("expense", rem.get("expense"))):
        Reminder.objects.update_or_create(user=user, kind=kind, defaults={"time": tm(t_), "enabled": on, "before_min": int(float(rem.get("before") or 0))})
    Reminder.objects.update_or_create(user=user, kind="water", defaults={"every_min": int(float(rem.get("water_every") or 90)), "enabled": on and bool(rem.get("water"))})

    for m in p.get("ai") or []:
        cid = f"{m.get('role')}-{m.get('t')}"
        if m.get("role") in ("user", "assistant") and not AIConversation.objects.filter(user=user, client_id=cid).exists():
            ts = datetime.fromtimestamp(int(m.get("t") or 0) / 1000, tz=timezone.get_current_timezone()) if m.get("t") else timezone.now()
            AIConversation.objects.create(user=user, client_id=cid, role=m["role"], content=txt(m.get("text")), created_at=ts)


def sync_health(user, h: dict):
    keep = []
    for r in h.get("recs") or []:
        day = d(r.get("date"))
        if not day or not r.get("id"):
            continue
        HealthRecord.objects.update_or_create(user=user, date=day, defaults={
            "client_id": str(r["id"])[:64], "deleted_at": None, "weight_kg": num_or_none(r.get("weight")),
            "water_ml": int(float(r.get("water") or 0)), "sleep_hours": num_or_none(r.get("sleep")),
            "sleep_quality": int(r["sleepq"]) if r.get("sleepq") else None, "steps": int(float(r["steps"])) if r.get("steps") else None,
            "activity_min": int(float(r["activity"])) if r.get("activity") else None, "mood": int(r["mood"]) if r.get("mood") else None,
            "note": txt(r.get("note"))})
        keep.append(str(r["id"])[:64])
    _retire(HealthRecord.objects.filter(user=user), keep)


def sync_month(user, y: int, mo: int, m: dict):
    first, last = date(y, mo, 1), date(y, mo, monthrange(y, mo)[1])
    in_month = dict(date__gte=first, date__lte=last)

    keep = []
    for t in m.get("tasks") or []:
        day = d(t.get("date"))
        if not t.get("id") or not day:
            continue
        goal = Goal.objects.filter(user=user, client_id=t.get("goal")).first() if t.get("goal") else None
        _upsert(DailyTask, user, t["id"], {
            "goal": goal, "date": day, "time": tm(t.get("time")) or time(9, 0), "duration_min": int(float(t.get("dur") or 30)),
            "title": txt(t.get("title"), 160), "category": txt(t.get("cat") or "personal", 24), "cost": money(t.get("cost")),
            "done": bool(t.get("done")), "skip_reason": txt(t.get("skip"), 300), "remind": t.get("remind") is not False,
            "note": txt(t.get("note")), "generated_key": txt(t.get("gen"), 80),
            "done_at": datetime.fromtimestamp(t["done_at"] / 1000, tz=timezone.get_current_timezone()) if t.get("done_at") else None})
        keep.append(t["id"])
    _retire(DailyTask.objects.filter(user=user, **in_month), keep)

    keep_lists = []
    for sl in m.get("shop") or []:
        day = d(sl.get("date"))
        if not sl.get("id") or not day:
            continue
        lst = _upsert(ShoppingList, user, sl["id"], {"title": txt(sl.get("title"), 160), "date": day, "status": "done" if sl.get("status") == "done" else "open"})
        keep_items = []
        for it in sl.get("items") or []:
            if not it.get("id"):
                continue
            _upsert(ShoppingItem, user, it["id"], {"shopping_list": lst, "name": txt(it.get("name"), 160), "quantity": dec(it.get("qty") or 1),
                                                    "unit": it.get("unit") if it.get("unit") in ("pc", "kg", "g", "l", "pack") else "pc",
                                                    "planned_price": money(it.get("plan")), "real_price": num_or_none(it.get("real")), "bought": bool(it.get("bought"))})
            keep_items.append(it["id"])
        _retire(ShoppingItem.objects.filter(user=user, shopping_list=lst), keep_items)
        keep_lists.append(sl["id"])
    _retire(ShoppingList.objects.filter(user=user, **in_month), keep_lists)

    keep = []
    for x in m.get("meals") or []:
        day = d(x.get("date"))
        if not x.get("id") or not day:
            continue
        _upsert(Meal, user, x["id"], {"date": day, "time": tm(x.get("time")), "meal_type": x.get("type") or "lunch", "name": txt(x.get("name"), 160),
                                      "grams": dec(x.get("grams"), "0.1"), "kcal": int(float(x.get("kcal") or 0)), "protein": dec(x.get("p"), "0.01"),
                                      "fat": dec(x.get("f"), "0.01"), "carbs": dec(x.get("c"), "0.01"), "price": money(x.get("price"))})
        keep.append(x["id"])
    _retire(Meal.objects.filter(user=user, **in_month), keep)

    keep_in, keep_out = [], []
    for x in m.get("tx") or []:
        day = d(x.get("date"))
        if not x.get("id") or not day:
            continue
        vals = {"title": txt(x.get("title"), 160), "category": txt(x.get("cat") or "other", 24), "price": money(x.get("price", x.get("amount"))),
                "quantity": dec(x.get("qty") or 1), "amount": money(x.get("amount")), "date": day, "time": tm(x.get("time")),
                "payment_type": x.get("pay") if x.get("pay") in ("cash", "card", "transfer", "wallet") else "cash", "note": txt(x.get("note"))}
        if x.get("type") == "in":
            _upsert(Income, user, x["id"], vals)
            keep_in.append(x["id"])
        else:
            vals["shopping_list"] = ShoppingList.objects.filter(user=user, client_id=x.get("shop")).first() if x.get("shop") else None
            vals["meal"] = Meal.objects.filter(user=user, client_id=x.get("meal")).first() if x.get("meal") else None
            _upsert(Expense, user, x["id"], vals)
            keep_out.append(x["id"])
    _retire(Income.objects.filter(user=user, **in_month), keep_in)
    _retire(Expense.objects.filter(user=user, **in_month), keep_out)

    keep = []
    for w in m.get("workouts") or []:
        day = d(w.get("date"))
        if not w.get("id") or not day:
            continue
        _upsert(Workout, user, w["id"], {"date": day, "time": tm(w.get("time")), "name": txt(w.get("name"), 160), "workout_type": w.get("type") or "strength",
                                         "duration_min": int(float(w.get("dur") or 0)), "weight_kg": dec(w.get("weight"), "0.01"),
                                         "reps": int(float(w.get("reps") or 0)), "sets": int(float(w.get("sets") or 0)),
                                         "kcal": int(float(w.get("kcal") or 0)), "result": txt(w.get("result"))})
        keep.append(w["id"])
    _retire(Workout.objects.filter(user=user, **in_month), keep)
