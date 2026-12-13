"""MY LIFE OS — модели пойгоҳи маълумот (PostgreSQL).

Ҳамаи маблағҳо бо сомонӣ (TJS) дар NUMERIC(12,2) нигоҳ дошта мешаванд — бе хатогиҳои float.
Ҳеҷ сабт ҳазф намешавад: ба ҷои ҳазф `deleted_at` гузошта мешавад (soft delete).
"""
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone

MONEY = dict(max_digits=12, decimal_places=2, default=Decimal("0.00"))


class User(AbstractUser):
    """Ҷадвали users."""
    LANGS = [("tj", "Тоҷикӣ"), ("ru", "Русский")]
    lang = models.CharField(max_length=2, choices=LANGS, default="tj")
    height_cm = models.PositiveSmallIntegerField(null=True, blank=True)
    birth_year = models.PositiveSmallIntegerField(null=True, blank=True)
    timezone = models.CharField(max_length=64, default="Asia/Dushanbe")
    currency = models.CharField(max_length=3, default="TJS")
    start_balance = models.DecimalField(**MONEY)
    month_budget = models.DecimalField(**MONEY)
    savings_goal = models.DecimalField(**MONEY)
    water_goal_ml = models.PositiveIntegerField(default=2500)
    sleep_goal_h = models.DecimalField(max_digits=4, decimal_places=1, default=Decimal("8.0"))
    kcal_goal = models.PositiveIntegerField(default=2200)
    steps_goal = models.PositiveIntegerField(default=8000)

    class Meta:
        db_table = "users"


class ActiveManager(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


class Owned(models.Model):
    """Асоси умумӣ: соҳиб, ID-и муштарӣ (барои синхронкунӣ), вақтҳо ва soft delete."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    client_id = models.CharField(max_length=64, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = models.Manager()
    active = ActiveManager()

    class Meta:
        abstract = True
        constraints = [models.UniqueConstraint(fields=["user", "client_id"], name="%(app_label)s_%(class)s_client_uniq")]

    def soft_delete(self):
        self.deleted_at = timezone.now()
        self.save(update_fields=["deleted_at", "updated_at"])


class MonthlyPlan(Owned):
    month = models.DateField(help_text="Рӯзи якуми моҳ")
    title = models.CharField(max_length=160, blank=True)
    notes = models.TextField(blank=True)
    budget = models.DecimalField(**MONEY)

    class Meta(Owned.Meta):
        db_table = "monthly_plans"
        ordering = ["-month"]


class Goal(Owned):
    PRIO = [("high", "high"), ("mid", "mid"), ("low", "low")]
    STATUS = [("active", "active"), ("paused", "paused"), ("done", "done")]
    METRIC = [("sessions", "sessions"), ("weight", "weight"), ("savings", "savings")]
    monthly_plan = models.ForeignKey(MonthlyPlan, null=True, blank=True, on_delete=models.SET_NULL, related_name="goals")
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=24, default="study")
    start_date = models.DateField()
    end_date = models.DateField()
    priority = models.CharField(max_length=4, choices=PRIO, default="mid")
    days = models.JSONField(default=list, help_text="Рӯзҳои ҳафта: 0=якшанбе … 6=шанбе")
    pref_time = models.TimeField(null=True, blank=True)
    session_minutes = models.PositiveIntegerField(default=60)
    metric = models.CharField(max_length=10, choices=METRIC, default="sessions")
    target_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    start_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=8, choices=STATUS, default="active")

    class Meta(Owned.Meta):
        db_table = "goals"
        ordering = ["start_date", "title"]


class Schedule(Owned):
    """Реҷаи ҳаррӯза (шаблон): бедоршавӣ, хӯрок, дарс, хоб."""
    time = models.TimeField()
    duration_min = models.PositiveIntegerField(default=30)
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=24, default="personal")
    days = models.JSONField(default=list)
    cost = models.DecimalField(**MONEY)

    class Meta(Owned.Meta):
        db_table = "schedules"
        ordering = ["time"]


class DailyTask(Owned):
    goal = models.ForeignKey(Goal, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks")
    date = models.DateField(db_index=True)
    time = models.TimeField()
    duration_min = models.PositiveIntegerField(default=60)
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=24, default="personal")
    cost = models.DecimalField(**MONEY)
    done = models.BooleanField(default=False)
    done_at = models.DateTimeField(null=True, blank=True)
    skip_reason = models.CharField(max_length=300, blank=True)
    remind = models.BooleanField(default=True)
    note = models.TextField(blank=True)
    generated_key = models.CharField(max_length=80, blank=True)

    class Meta(Owned.Meta):
        db_table = "daily_tasks"
        ordering = ["date", "time"]


class MoneyRecord(Owned):
    PAY = [("cash", "cash"), ("card", "card"), ("transfer", "transfer"), ("wallet", "wallet")]
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=24)
    price = models.DecimalField(**MONEY)
    quantity = models.DecimalField(max_digits=12, decimal_places=3, default=Decimal("1"))
    amount = models.DecimalField(**MONEY)
    date = models.DateField(db_index=True)
    time = models.TimeField(null=True, blank=True)
    payment_type = models.CharField(max_length=10, choices=PAY, default="cash")
    note = models.TextField(blank=True)
    receipt = models.ImageField(upload_to="receipts/%Y/%m/", null=True, blank=True)

    class Meta(Owned.Meta):
        abstract = True
        ordering = ["-date", "-time"]


class Income(MoneyRecord):
    class Meta(MoneyRecord.Meta):
        db_table = "incomes"


class ShoppingList(Owned):
    title = models.CharField(max_length=160)
    date = models.DateField()
    status = models.CharField(max_length=6, default="open")

    class Meta(Owned.Meta):
        db_table = "shopping_lists"
        ordering = ["-date"]


class Meal(Owned):
    TYPES = [("breakfast", "breakfast"), ("lunch", "lunch"), ("dinner", "dinner"), ("snack", "snack")]
    date = models.DateField(db_index=True)
    time = models.TimeField(null=True, blank=True)
    meal_type = models.CharField(max_length=10, choices=TYPES, default="lunch")
    name = models.CharField(max_length=160)
    grams = models.DecimalField(max_digits=8, decimal_places=1, default=Decimal("0"))
    kcal = models.PositiveIntegerField(default=0)
    protein = models.DecimalField(max_digits=7, decimal_places=2, default=Decimal("0"))
    fat = models.DecimalField(max_digits=7, decimal_places=2, default=Decimal("0"))
    carbs = models.DecimalField(max_digits=7, decimal_places=2, default=Decimal("0"))
    price = models.DecimalField(**MONEY)

    class Meta(Owned.Meta):
        db_table = "meals"
        ordering = ["date", "time"]


class Expense(MoneyRecord):
    shopping_list = models.ForeignKey(ShoppingList, null=True, blank=True, on_delete=models.SET_NULL, related_name="expenses")
    meal = models.ForeignKey(Meal, null=True, blank=True, on_delete=models.SET_NULL, related_name="expenses")

    class Meta(MoneyRecord.Meta):
        db_table = "expenses"
        # Пешгирӣ аз сабти дукаратаи харид: як рӯйхати харид — танҳо як хароҷоти фаъол
        constraints = MoneyRecord.Meta.constraints + [models.UniqueConstraint(
            fields=["shopping_list"], condition=models.Q(shopping_list__isnull=False, deleted_at__isnull=True), name="expenses_one_per_shopping_list")]


class Budget(models.Model):
    """Лимити хароҷот барои ҳар категория дар моҳ. category='__total__' — буҷети умумии моҳ."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="budgets")
    month = models.DateField()
    category = models.CharField(max_length=24)
    limit_amount = models.DecimalField(**MONEY)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "budgets"
        constraints = [models.UniqueConstraint(fields=["user", "month", "category"], name="budgets_user_month_cat_uniq")]


class ShoppingItem(Owned):
    UNITS = [("pc", "pc"), ("kg", "kg"), ("g", "g"), ("l", "l"), ("pack", "pack")]
    shopping_list = models.ForeignKey(ShoppingList, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=160)
    quantity = models.DecimalField(max_digits=10, decimal_places=3, default=Decimal("1"))
    unit = models.CharField(max_length=5, choices=UNITS, default="pc")
    planned_price = models.DecimalField(**MONEY)
    real_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    bought = models.BooleanField(default=False)

    class Meta(Owned.Meta):
        db_table = "shopping_items"


class FoodItem(models.Model):
    """Китобхонаи хӯрокҳо (арзиши тахминӣ барои 100 г)."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="foods")
    name_tj = models.CharField(max_length=120)
    name_ru = models.CharField(max_length=120)
    kcal_100g = models.DecimalField(max_digits=7, decimal_places=2)
    protein_100g = models.DecimalField(max_digits=6, decimal_places=2)
    fat_100g = models.DecimalField(max_digits=6, decimal_places=2)
    carbs_100g = models.DecimalField(max_digits=6, decimal_places=2)

    class Meta:
        db_table = "food_items"
        ordering = ["name_tj"]


class HealthRecord(Owned):
    date = models.DateField()
    weight_kg = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    water_ml = models.PositiveIntegerField(default=0)
    sleep_hours = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    sleep_quality = models.PositiveSmallIntegerField(null=True, blank=True)
    steps = models.PositiveIntegerField(null=True, blank=True)
    activity_min = models.PositiveIntegerField(null=True, blank=True)
    mood = models.PositiveSmallIntegerField(null=True, blank=True)
    note = models.TextField(blank=True)

    class Meta(Owned.Meta):
        db_table = "health_records"
        ordering = ["date"]
        constraints = Owned.Meta.constraints + [models.UniqueConstraint(fields=["user", "date"], name="health_user_date_uniq")]


class Workout(Owned):
    TYPES = [("strength", "strength"), ("cardio", "cardio"), ("walk", "walk"), ("flex", "flex"), ("sport", "sport"), ("swim", "swim")]
    date = models.DateField(db_index=True)
    time = models.TimeField(null=True, blank=True)
    name = models.CharField(max_length=160)
    workout_type = models.CharField(max_length=10, choices=TYPES, default="strength")
    duration_min = models.PositiveIntegerField(default=0)
    weight_kg = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("0"))
    reps = models.PositiveIntegerField(default=0)
    sets = models.PositiveIntegerField(default=0)
    kcal = models.PositiveIntegerField(default=0)
    result = models.TextField(blank=True)

    class Meta(Owned.Meta):
        db_table = "workouts"
        ordering = ["-date"]


class Debt(Owned):
    TYPES = [("owe", "Ман қарздорам"), ("lent", "Ба ман қарздоранд")]
    person = models.CharField(max_length=120)
    debt_type = models.CharField(max_length=4, choices=TYPES)
    amount = models.DecimalField(**MONEY)
    due_date = models.DateField(null=True, blank=True)
    paid = models.BooleanField(default=False)
    note = models.TextField(blank=True)

    class Meta(Owned.Meta):
        db_table = "debts"


class Reminder(models.Model):
    KINDS = [("wake", "wake"), ("sleep", "sleep"), ("expense", "expense"), ("water", "water"), ("meal", "meal"), ("class", "class"), ("workout", "workout"), ("task", "task")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reminders")
    kind = models.CharField(max_length=10, choices=KINDS)
    time = models.TimeField(null=True, blank=True)
    every_min = models.PositiveIntegerField(null=True, blank=True)
    before_min = models.PositiveIntegerField(default=5)
    enabled = models.BooleanField(default=True)
    label = models.CharField(max_length=160, blank=True)

    class Meta:
        db_table = "reminders"
        constraints = [models.UniqueConstraint(fields=["user", "kind"], name="reminders_user_kind_uniq")]


class Report(models.Model):
    PERIODS = [("day", "day"), ("week", "week"), ("month", "month")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reports")
    period = models.CharField(max_length=5, choices=PERIODS)
    start_date = models.DateField()
    end_date = models.DateField()
    data = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "reports"
        ordering = ["-created_at"]


class AIConversation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ai_messages")
    client_id = models.CharField(max_length=64, blank=True)
    role = models.CharField(max_length=10, choices=[("user", "user"), ("assistant", "assistant")])
    content = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "ai_conversations"
        ordering = ["created_at"]


class UserDocument(models.Model):
    """Ҳуҷҷатҳои барнома (profile, health, m-YYYY-MM, rc-*), ки PWA бо онҳо синхрон мешавад.
    Ҳар PUT ба ҷадвалҳои боло низ гузаронида мешавад (sync.py)."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents")
    key = models.CharField(max_length=80)
    data = models.JSONField(default=dict)
    ts = models.BigIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "user_documents"
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="user_documents_user_key_uniq")]
