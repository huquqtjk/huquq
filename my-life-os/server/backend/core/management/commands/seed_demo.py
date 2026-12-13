"""Корбари намунавӣ бо нақшаи моҳона: python manage.py seed_demo --username demo --password 'Demo-2026!'
Пас аз воридшавӣ дар барнома тугмаи «Сохтани ҷадвал»-ро пахш кунед — вазифаҳои ҳаррӯза сохта мешаванд."""
import time as _t
import uuid
from calendar import monthrange

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import UserDocument
from core.sync import sync_document


def uid():
    return uuid.uuid4().hex[:12]


class Command(BaseCommand):
    help = "Create a demo user with a sample monthly plan"

    def add_arguments(self, parser):
        parser.add_argument("--username", default="demo")
        parser.add_argument("--password", default="Demo-2026!")

    def handle(self, *args, username, password, **opts):
        User = get_user_model()
        user, created = User.objects.get_or_create(username=username, defaults={"first_name": "Demo"})
        if created:
            user.set_password(password)
            user.save()
        today = timezone.localdate()
        end = today.replace(day=monthrange(today.year, today.month)[1]).isoformat()
        td = today.isoformat()
        W6, ALL = [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]
        tpl = [("05:30", 15, "Бедоршавӣ", "personal", ALL), ("06:00", 20, "Машқи пагоҳирӯзӣ", "sport", ALL), ("06:30", 30, "Наҳорӣ", "meal", ALL),
               ("07:00", 45, "Омодагӣ ба донишгоҳ", "personal", W6), ("08:00", 300, "Дарсҳо", "study", W6), ("13:30", 30, "Хӯроки нисфирӯзӣ", "meal", ALL),
               ("14:00", 45, "Истироҳат", "rest", ALL), ("19:00", 30, "Шом", "meal", ALL), ("22:00", 15, "Ҷамъбасти рӯз", "personal", ALL),
               ("23:00", 390, "Хоб", "rest", ALL)]
        goals = [("Омӯзиши забони англисӣ", "study", "high", W6, "16:00", 60), ("Омӯзиши ҳуқуқ", "study", "high", W6, "15:00", 60),
                 ("Машқ дар толори варзиш", "sport", "mid", [1, 3, 5], "17:00", 90), ("Омӯзиши барномасозӣ", "study", "mid", [1, 2, 3, 4, 5], "20:00", 60),
                 ("Хондани китоб", "reading", "mid", ALL, "21:00", 45), ("Иҷрои корҳои шахсӣ", "personal", "low", [0], "10:00", 120)]
        now = int(_t.time() * 1000)
        profile = {
            "_ts": now, "setup": True, "lang": "tj", "name": user.first_name, "height": 0, "birth": 0, "water_goal": 2500, "sleep_goal": 8,
            "kcal_goal": 2200, "steps_goal": 8000, "start_balance": 0, "month_budget": 3000, "savings_goal": 1000,
            "limits": {"food": 1200, "transport": 200, "internet": 100, "phone": 50, "clothes": 300, "health": 150, "sport": 100, "study": 200,
                       "personal": 200, "leisure": 150, "other": 150},
            "template": [{"id": uid(), "time": a, "dur": b, "title": c, "cat": d, "days": e} for a, b, c, d, e in tpl],
            "goals": [{"id": uid(), "title": a, "desc": "", "cat": b, "prio": c, "days": d, "time": e, "dur": f, "start": td, "end": end,
                       "status": "active", "metric": "sessions"} for a, b, c, d, e, f in goals]
            + [{"id": uid(), "title": "Пасандози 1 000 сомонӣ", "desc": "", "cat": "finance", "prio": "high", "days": [], "time": "", "dur": 0,
                "start": td, "end": end, "status": "active", "metric": "savings", "mtarget": 1000}],
            "meal_plan": {str(w): {"breakfast": {"name": "Тухм, нон ва чой", "kcal": 450, "price": 8}, "lunch": {"name": "Оши палав", "kcal": 750, "price": 22},
                                   "dinner": {"name": "Мурғ бо биринҷ ва салат", "kcal": 650, "price": 20}, "snack": {"name": "Мева ва йогурт", "kcal": 250, "price": 10}}
                          for w in range(7)},
            "debts": [], "mt": {}, "months": [f"m-{today:%Y-%m}"], "ai": [], "trash": [],
            "rem": {"on": True, "water": True, "water_every": 90, "wake": "05:30", "sleep": "23:00", "expense": "21:30", "before": 5}, "pin": "", "lock_min": 5, "api": "",
        }
        month = {"_ts": now, "tasks": [], "tx": [], "meals": [], "workouts": [], "skip": [], "shop": [{
            "id": uid(), "title": "Хариди ҳафта", "date": td, "status": "open",
            "items": [{"id": uid(), "name": n, "qty": q, "unit": u, "plan": p, "real": None, "bought": False}
                      for n, q, u, p in [("Тухм", 10, "pc", 15), ("Гӯшт", 1, "kg", 100), ("Биринҷ", 2, "kg", 30), ("Мева", 1, "kg", 20), ("Йогурт", 2, "pc", 16)]]}]}
        for key, data in (("profile", profile), (f"m-{today:%Y-%m}", month), ("health", {"_ts": now, "recs": []})):
            UserDocument.objects.update_or_create(user=user, key=key, defaults={"data": data, "ts": now})
            sync_document(user, key, data)
        self.stdout.write(self.style.SUCCESS(f"demo user '{username}' ready"))
