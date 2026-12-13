from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from . import models

OWNED_EXCLUDE = ("user", "deleted_at")


class OwnedSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        """Иҷозатҳо: пайванд танҳо ба сабтҳои худи корбар (масалан, рӯйхати хариди каси дигар манъ аст)."""
        uid = self.context["request"].user.id
        for name, value in attrs.items():
            if hasattr(value, "user_id") and value.user_id not in (None, uid):
                raise serializers.ValidationError({name: "Not found"})
        return attrs


def owned(model_cls):
    """Serializer барои ҷадвали шахсӣ: user аз токен гузошта мешавад, deleted_at пинҳон аст."""
    meta = type("Meta", (), {"model": model_cls, "exclude": OWNED_EXCLUDE, "read_only_fields": ("created_at", "updated_at")})
    return type(f"{model_cls.__name__}Serializer", (OwnedSerializer,), {"Meta": meta})


MonthlyPlanSerializer = owned(models.MonthlyPlan)
GoalSerializer = owned(models.Goal)
ScheduleSerializer = owned(models.Schedule)
DailyTaskSerializer = owned(models.DailyTask)
IncomeSerializer = owned(models.Income)
ExpenseSerializer = owned(models.Expense)
ShoppingListSerializer = owned(models.ShoppingList)
ShoppingItemSerializer = owned(models.ShoppingItem)
MealSerializer = owned(models.Meal)
HealthRecordSerializer = owned(models.HealthRecord)
WorkoutSerializer = owned(models.Workout)
DebtSerializer = owned(models.Debt)


class BudgetSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Budget
        exclude = ("user",)


class ReminderSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Reminder
        exclude = ("user",)


class FoodItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.FoodItem
        exclude = ("user",)


class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Report
        exclude = ("user",)


class AIConversationSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.AIConversation
        exclude = ("user",)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "first_name", "email", "lang", "height_cm", "birth_year", "timezone", "currency", "start_balance",
                  "month_budget", "savings_goal", "water_goal_ml", "sleep_goal_h", "kcal_goal", "steps_goal")
        read_only_fields = ("id", "username")


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    lang = serializers.ChoiceField(choices=["tj", "ru"], default="tj")

    def validate_username(self, v):
        if get_user_model().objects.filter(username=v).exists():
            raise serializers.ValidationError("Ин ном аллакай банд аст / Имя уже занято")
        return v

    def validate(self, data):
        validate_password(data["password"], get_user_model()(username=data["username"]))
        return data

    def create(self, data):
        return get_user_model().objects.create_user(username=data["username"], password=data["password"],
                                                    first_name=data.get("first_name", ""), lang=data.get("lang", "tj"))
