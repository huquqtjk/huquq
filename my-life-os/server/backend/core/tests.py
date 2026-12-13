"""Санҷишҳо: python manage.py test core"""
from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from core.models import Budget, DailyTask, Expense, Income
from core.services.calc import budget_info, fin_stats, total_balance
from core.sync import money, sync_document


class MoneyMathTests(TestCase):
    def setUp(self):
        self.u = get_user_model().objects.create_user("t", password="Very-Secret-1", month_budget=Decimal("3000"), start_balance=Decimal("100"))

    def test_rounding(self):
        self.assertEqual(money("7.505"), Decimal("7.51"))
        self.assertEqual(money(0.1) + money(0.2), Decimal("0.30"))

    def test_balance_and_budget(self):
        d = date(2026, 12, 13)
        Income.objects.create(user=self.u, client_id="i1", title="Стипендия", category="salary", amount=Decimal("500"), price=Decimal("500"), date=d)
        Expense.objects.create(user=self.u, client_id="e1", title="Нон", category="food", amount=Decimal("15"), price=Decimal("7.5"), quantity=2, date=d)
        Expense.objects.create(user=self.u, client_id="e2", title="Пасандоз", category="savings", amount=Decimal("100"), price=Decimal("100"), date=d)
        f = fin_stats(self.u, d, d)
        self.assertEqual(f["expense"], Decimal("115.00"))
        self.assertEqual(f["spend"], Decimal("15.00"))
        self.assertEqual(total_balance(self.u), Decimal("485.00"))
        b = budget_info(self.u, d)
        self.assertEqual(b["days_left"], 19)
        self.assertEqual(b["allow_today"], Decimal("142.89"))  # 3000/19 − 15 = 157.894… − 15


class SyncTests(TestCase):
    def setUp(self):
        self.u = get_user_model().objects.create_user("s", password="Very-Secret-1")
        self.c = APIClient()
        self.c.force_authenticate(self.u)

    def test_month_doc_sync_and_soft_delete(self):
        doc = {"_ts": 1, "tasks": [{"id": "t1", "date": "2026-12-13", "time": "15:00", "dur": 60, "title": "Ҳуқуқ", "cat": "study", "done": True}],
               "tx": [{"id": "x1", "type": "out", "title": "Нон", "cat": "food", "price": 7.5, "qty": 2, "amount": 15, "date": "2026-12-13"}],
               "shop": [], "meals": [], "workouts": []}
        r = self.c.put("/api/docs/m-2026-12/", doc, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(DailyTask.active.filter(user=self.u).count(), 1)
        self.assertEqual(Expense.active.get(user=self.u).amount, Decimal("15.00"))
        doc.update(_ts=2, tx=[])
        self.c.put("/api/docs/m-2026-12/", doc, format="json")
        self.assertEqual(Expense.active.filter(user=self.u).count(), 0)
        self.assertEqual(Expense.objects.filter(user=self.u).count(), 1)  # танҳо soft delete
        self.assertEqual(self.c.put("/api/docs/m-2026-12/", dict(doc, _ts=1), format="json").status_code, 409)

    def test_delete_needs_confirm(self):
        sync_document(self.u, "m-2026-12", {"tasks": [{"id": "t9", "date": "2026-12-14", "time": "09:00", "title": "X"}]})
        pk = DailyTask.active.get(user=self.u).pk
        self.assertEqual(self.c.delete(f"/api/daily_tasks/{pk}/").status_code, 400)
        self.assertEqual(self.c.delete(f"/api/daily_tasks/{pk}/?confirm=1").status_code, 204)
        self.assertTrue(DailyTask.objects.get(pk=pk).deleted_at)

    def test_profile_limits(self):
        sync_document(self.u, "profile", {"month_budget": 2800, "limits": {"food": 1200}, "goals": [], "template": [], "debts": [], "rem": {}})
        self.assertTrue(Budget.objects.filter(user=self.u, category="food", limit_amount=Decimal("1200")).exists())
