from datetime import timedelta

from django.apps import apps
from django.db import connection
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from . import roles as R
from .models import AuditLog, Notification, SiteSetting


class HealthView(APIView):
    permission_classes = []
    authentication_classes = []

    def get(self, request):
        db_ok = True
        try:
            with connection.cursor() as c:
                c.execute("SELECT 1")
        except Exception:  # noqa: BLE001
            db_ok = False
        return Response({"status": "ok" if db_ok else "degraded", "database": db_ok, "time": timezone.now()},
                        status=200 if db_ok else 503)


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "kind", "title", "body", "link", "is_read", "send_at", "created_at"]
        read_only_fields = ["kind", "title", "body", "link", "send_at", "created_at"]


class NotificationViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = NotificationSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def get_queryset(self):
        now = timezone.now()
        qs = Notification.objects.filter(recipient=self.request.user)
        return qs.exclude(send_at__gt=now)

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        n = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({"updated": n})

    @action(detail=False, methods=["get"])
    def unread_count(self, request):
        return Response({"count": self.get_queryset().filter(is_read=False).count()})


class AuditLogSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", default=None, read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "username", "action", "method", "path", "status_code", "object_type", "object_id",
                  "details", "ip_address", "created_at"]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("user")
    serializer_class = AuditLogSerializer
    read_roles = R.ADMINS
    filterset_fields = ["action", "method", "status_code", "user"]
    search_fields = ["path", "action", "user__username"]


class SiteSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSetting
        fields = ["id", "key", "value", "is_public"]


class SiteSettingViewSet(viewsets.ModelViewSet):
    serializer_class = SiteSettingSerializer
    read_roles = R.PUBLIC
    write_roles = R.ADMINS
    lookup_field = "key"

    def get_queryset(self):
        qs = SiteSetting.objects.all()
        if not R.has_role(self.request.user, R.ADMINS):
            qs = qs.filter(is_public=True)
        return qs


STAT_MODELS = [
    ("users", "accounts.User"),
    ("students", "academics.Student"),
    ("teachers", "faculty.Teacher"),
    ("departments", "faculty.Department"),
    ("subjects", "academics.Subject"),
    ("groups", "academics.StudyGroup"),
    ("schedule_entries", "academics.ScheduleEntry"),
    ("books", "library.Book"),
    ("audio", "library.AudioBook"),
    ("videos", "library.Video"),
    ("legislation", "legislation.Legislation"),
    ("legal_articles", "legislation.LegalArticle"),
    ("tests", "assessments.Test"),
    ("exams", "assessments.Exam"),
    ("exam_results", "assessments.ExamResult"),
    ("language_lessons", "languages.LanguageLesson"),
    ("legal_cases", "practice.LegalCase"),
    ("publications", "research_career.ResearchPublication"),
]


class DashboardStatsView(APIView):
    """Ҳисобот барои панели идоракунӣ."""

    read_roles = R.MANAGEMENT | {R.HEAD_OF_DEPARTMENT, R.LIBRARIAN}

    def get(self, request):
        counts = {}
        for key, label in STAT_MODELS:
            try:
                counts[key] = apps.get_model(label).objects.count()
            except LookupError:
                counts[key] = None
        pending = {}
        for key, label in [("departments", "faculty.Department"), ("teachers", "faculty.Teacher"),
                           ("subjects", "academics.Subject"), ("legislation", "legislation.Legislation")]:
            model = apps.get_model(label)
            pending[key] = model.objects.filter(origin="pending").count()
        since = timezone.now() - timedelta(days=7)
        activity = AuditLog.objects.filter(created_at__gte=since).count()
        return Response({"counts": counts, "pending_verification": pending, "actions_last_7_days": activity})
