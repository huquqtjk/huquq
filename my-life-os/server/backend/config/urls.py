from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from core import views as v

router = DefaultRouter()
for prefix, vs in [("monthly_plans", v.MonthlyPlanViewSet), ("goals", v.GoalViewSet), ("schedules", v.ScheduleViewSet),
                   ("daily_tasks", v.DailyTaskViewSet), ("incomes", v.IncomeViewSet), ("expenses", v.ExpenseViewSet),
                   ("budgets", v.BudgetViewSet), ("shopping_lists", v.ShoppingListViewSet), ("shopping_items", v.ShoppingItemViewSet),
                   ("meals", v.MealViewSet), ("food_items", v.FoodItemViewSet), ("health_records", v.HealthRecordViewSet),
                   ("workouts", v.WorkoutViewSet), ("debts", v.DebtViewSet), ("reminders", v.ReminderViewSet),
                   ("reports", v.ReportViewSet), ("ai_conversations", v.AIConversationViewSet)]:
    router.register(prefix, vs, basename=prefix)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", v.health),
    path("api/auth/token/", v.LoginView.as_view()),
    path("api/auth/register/", v.RegisterView.as_view()),
    path("api/me/", v.MeView.as_view()),
    path("api/docs/<str:key>/", v.DocumentView.as_view()),
    path("api/summary/", v.SummaryView.as_view()),
    path("api/reports/<str:period>/", v.ReportView.as_view()),
    path("api/ai/ask/", v.AIView.as_view()),
    path("api/export/", v.ExportView.as_view()),
    path("api/", include(router.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
