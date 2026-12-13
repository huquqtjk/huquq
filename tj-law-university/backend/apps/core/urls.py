from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AuditLogViewSet, DashboardStatsView, NotificationViewSet, SiteSettingViewSet

router = DefaultRouter()
router.register("notifications", NotificationViewSet, basename="notification")
router.register("audit-logs", AuditLogViewSet, basename="audit-log")
router.register("settings", SiteSettingViewSet, basename="setting")

urlpatterns = [path("dashboard/", DashboardStatsView.as_view(), name="dashboard-stats")] + router.urls
