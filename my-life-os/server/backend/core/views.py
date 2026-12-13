import re
from datetime import date

from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import models, serializers as s
from .services import ai, reports
from .services.calc import budget_info, fin_stats, limit_alerts, month_bounds, task_stats, total_balance
from .sync import sync_document

DOC_KEY = re.compile(r"^(profile|health|m-\d{4}-\d{2}|rc-[A-Za-z0-9_-]{1,40})$")
MAX_DOC = 8 * 1024 * 1024


def parse_day(request):
    try:
        return date.fromisoformat(request.query_params.get("date", ""))
    except ValueError:
        return timezone.localdate()


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def health(_request):
    return Response({"ok": True, "app": "MY LIFE OS"})


class LoginView(ObtainAuthToken):
    """Воридшавӣ: токени нав медиҳад (токени кӯҳна бекор мешавад)."""
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        ser = self.serializer_class(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        user = ser.validated_data["user"]
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)
        return Response({"token": token.key, "user": s.UserSerializer(user).data})


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "login"

    def post(self, request):
        ser = s.RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        return Response({"token": Token.objects.create(user=user).key}, status=status.HTTP_201_CREATED)


class MeView(APIView):
    def get(self, request):
        return Response(s.UserSerializer(request.user).data)

    def patch(self, request):
        ser = s.UserSerializer(request.user, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class DocumentView(APIView):
    """Синхронкунии PWA: GET/PUT /api/docs/<key>/  (profile, health, m-YYYY-MM, rc-<id>)."""

    def check_key(self, key):
        if not DOC_KEY.match(key):
            raise ValidationError({"key": "invalid"})

    def get(self, request, key):
        self.check_key(key)
        doc = models.UserDocument.objects.filter(user=request.user, key=key).first()
        if not doc:
            return Response({"detail": "not found"}, status=404)
        return Response({"key": key, "data": doc.data, "ts": doc.ts})

    def put(self, request, key):
        self.check_key(key)
        data = request.data
        if not isinstance(data, dict):
            raise ValidationError({"data": "object expected"})
        if int(request.META.get("CONTENT_LENGTH") or 0) > MAX_DOC:
            raise ValidationError({"data": "too large"})
        ts = int(data.get("_ts") or 0)
        with transaction.atomic():
            doc, _ = models.UserDocument.objects.select_for_update().get_or_create(user=request.user, key=key)
            if doc.ts and ts and ts < doc.ts:  # нусхаи кӯҳна навтаринро пахш намекунад
                return Response({"detail": "stale", "ts": doc.ts}, status=409)
            doc.data, doc.ts = data, ts
            doc.save()
            sync_document(request.user, key, data)
        return Response({"ok": True, "ts": doc.ts})


class OwnedViewSet(viewsets.ModelViewSet):
    """CRUD барои ҷадвалҳои шахсӣ. Ҳазф = soft delete ва танҳо бо ?confirm=1."""
    model = None

    def get_queryset(self):
        qs = self.model.active.filter(user=self.request.user)
        for f in ("date", "category", "status"):
            v = self.request.query_params.get(f)
            if v and f in [x.name for x in self.model._meta.fields]:
                qs = qs.filter(**{f: v})
        a, b = self.request.query_params.get("from"), self.request.query_params.get("to")
        if a and b and "date" in [x.name for x in self.model._meta.fields]:
            qs = qs.filter(date__gte=a, date__lte=b)
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        if request.query_params.get("confirm") != "1":
            return Response({"detail": "Тасдиқ лозим: ?confirm=1 / Нужно подтверждение"}, status=400)
        self.get_object().soft_delete()
        return Response(status=204)


def owned_viewset(model_cls, serializer_cls):
    return type(f"{model_cls.__name__}ViewSet", (OwnedViewSet,), {"model": model_cls, "serializer_class": serializer_cls})


MonthlyPlanViewSet = owned_viewset(models.MonthlyPlan, s.MonthlyPlanSerializer)
GoalViewSet = owned_viewset(models.Goal, s.GoalSerializer)
ScheduleViewSet = owned_viewset(models.Schedule, s.ScheduleSerializer)
DailyTaskViewSet = owned_viewset(models.DailyTask, s.DailyTaskSerializer)
IncomeViewSet = owned_viewset(models.Income, s.IncomeSerializer)
ExpenseViewSet = owned_viewset(models.Expense, s.ExpenseSerializer)
ShoppingListViewSet = owned_viewset(models.ShoppingList, s.ShoppingListSerializer)
ShoppingItemViewSet = owned_viewset(models.ShoppingItem, s.ShoppingItemSerializer)
MealViewSet = owned_viewset(models.Meal, s.MealSerializer)
HealthRecordViewSet = owned_viewset(models.HealthRecord, s.HealthRecordSerializer)
WorkoutViewSet = owned_viewset(models.Workout, s.WorkoutSerializer)
DebtViewSet = owned_viewset(models.Debt, s.DebtSerializer)


class UserScopedViewSet(viewsets.ModelViewSet):
    model = None

    def get_queryset(self):
        return self.model.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class BudgetViewSet(UserScopedViewSet):
    model, serializer_class = models.Budget, s.BudgetSerializer


class ReminderViewSet(UserScopedViewSet):
    model, serializer_class = models.Reminder, s.ReminderSerializer


class ReportViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = s.ReportSerializer

    def get_queryset(self):
        return models.Report.objects.filter(user=self.request.user)


class AIConversationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = s.AIConversationSerializer

    def get_queryset(self):
        return models.AIConversation.objects.filter(user=self.request.user)


class FoodItemViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = s.FoodItemSerializer

    def get_queryset(self):
        from django.db.models import Q
        return models.FoodItem.objects.filter(Q(user__isnull=True) | Q(user=self.request.user))


class SummaryView(APIView):
    """Dashboard: ҳамаи рақамҳои асосии рӯз, ки дар сервер ҳисоб мешаванд."""

    def get(self, request):
        day = parse_day(request)
        u = request.user
        first, last = month_bounds(day)
        h = models.HealthRecord.active.filter(user=u, date=day).first()
        last_w = models.HealthRecord.active.filter(user=u, date__lte=day, weight_kg__isnull=False).order_by("-date").first()
        meals = models.Meal.active.filter(user=u, date=day)
        return Response({
            "date": day.isoformat(), "tasks_today": task_stats(u, day, day), "tasks_month": task_stats(u, first, last),
            "finance_today": fin_stats(u, day, day), "finance_month": fin_stats(u, first, last), "budget": budget_info(u, day),
            "limit_alerts": limit_alerts(u, day), "balance": total_balance(u),
            "health": {"water_ml": h.water_ml if h else 0, "sleep_hours": h.sleep_hours if h else None,
                       "weight_kg": last_w.weight_kg if last_w else None, "steps": h.steps if h else None},
            "nutrition": {"kcal": sum(m.kcal for m in meals), "goal": u.kcal_goal},
            "workouts": models.Workout.active.filter(user=u, date=day).count(),
        })


class ReportView(APIView):
    """/api/reports/<day|week|month>/?date=YYYY-MM-DD&format=json|xlsx|pdf"""

    def get(self, request, period):
        if period not in ("day", "week", "month"):
            raise ValidationError({"period": "day|week|month"})
        day = parse_day(request)
        rep = reports.build_report(request.user, period, day)
        fmt = request.query_params.get("format", "json")
        models.Report.objects.create(user=request.user, period=period, start_date=rep["start"], end_date=rep["end"], data=rep)
        if fmt == "xlsx":
            resp = HttpResponse(reports.to_xlsx(request.user, rep), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            resp["Content-Disposition"] = f'attachment; filename="MyLifeOS_{period}_{rep["start"]}.xlsx"'
            return resp
        if fmt == "pdf":
            resp = HttpResponse(reports.to_pdf(request.user, rep), content_type="application/pdf")
            resp["Content-Disposition"] = f'attachment; filename="MyLifeOS_{period}_{rep["start"]}.pdf"'
            return resp
        return Response(rep)


class AIView(APIView):
    throttle_scope = "ai"

    def post(self, request):
        q = str(request.data.get("question", "")).strip()[:2000]
        if not q:
            raise ValidationError({"question": "required"})
        return Response({"answer": ai.ask(request.user, q, request.data.get("lang", request.user.lang))})


class ExportView(APIView):
    """Экспорти пурраи маълумоти шахсӣ (JSON)."""

    def get(self, request):
        u = request.user
        out = {"app": "mylifeos", "exported_at": timezone.now().isoformat(), "user": s.UserSerializer(u).data,
               "docs": {d.key: d.data for d in models.UserDocument.objects.filter(user=u)}}
        for name, model, ser in [("goals", models.Goal, s.GoalSerializer), ("daily_tasks", models.DailyTask, s.DailyTaskSerializer),
                                 ("incomes", models.Income, s.IncomeSerializer), ("expenses", models.Expense, s.ExpenseSerializer),
                                 ("meals", models.Meal, s.MealSerializer), ("health_records", models.HealthRecord, s.HealthRecordSerializer),
                                 ("workouts", models.Workout, s.WorkoutSerializer), ("debts", models.Debt, s.DebtSerializer)]:
            out[name] = ser(model.objects.filter(user=u), many=True, context={"request": request}).data
        resp = Response(out)
        resp["Content-Disposition"] = f'attachment; filename="MyLifeOS_export_{timezone.localdate()}.json"'
        return resp
