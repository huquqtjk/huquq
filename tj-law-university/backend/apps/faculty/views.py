from django.db.models import Count
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.viewsets import BaseViewSet, ProtectedFileMixin

from .models import Department, Event, Faculty, FacultyPage, LeadershipPosition, News, Partnership, Specialty, Teacher
from .serializers import (DepartmentDetailSerializer, DepartmentSerializer, EventSerializer, FacultyPageSerializer,
                          FacultySerializer, LeadershipPositionSerializer, NewsSerializer, PartnershipSerializer,
                          SpecialtySerializer, TeacherSerializer)

PUBLIC_READ = R.PUBLIC
FACULTY_EDITORS = R.MANAGEMENT


class FacultyViewSet(BaseViewSet):
    queryset = Faculty.objects.all()
    serializer_class = FacultySerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS

    @action(detail=True, methods=["get"])
    def overview(self, request, pk=None):
        f = self.get_object()
        return Response({
            "faculty": FacultySerializer(f, context={"request": request}).data,
            "pages": FacultyPageSerializer(f.pages.filter(is_published=True), many=True).data,
            "leadership": LeadershipPositionSerializer(f.positions.all(), many=True).data,
            "departments": DepartmentSerializer(
                f.departments.annotate(teacher_count=Count("teachers")).order_by("order", "name"), many=True).data,
            "specialties": SpecialtySerializer(f.specialties.all(), many=True).data,
        })


class FacultyPageViewSet(BaseViewSet):
    queryset = FacultyPage.objects.all()
    serializer_class = FacultyPageSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS
    published_field = "is_published"
    staff_roles = R.MANAGEMENT
    lookup_field = "slug"
    filterset_fields = ["section", "faculty"]


class DepartmentViewSet(BaseViewSet):
    serializer_class = DepartmentSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS
    search_fields = ["name", "name_ru", "research_area"]
    lookup_field = "slug"

    def get_queryset(self):
        # Meta.ordering дар дархостҳои GROUP BY истифода намешавад — тартиб ошкоро дода мешавад
        qs = Department.objects.select_related("head").annotate(teacher_count=Count("teachers")).order_by("order", "name")
        return qs

    def get_serializer_class(self):
        return DepartmentDetailSerializer if self.action == "retrieve" else DepartmentSerializer

    def check_object_access(self, request, obj):
        # Мудири кафедра танҳо кафедраи худро таҳрир карда метавонад.
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        if R.has_role(request.user, FACULTY_EDITORS):
            return True
        teacher = getattr(request.user, "teacher_profile", None)
        return bool(teacher and obj.head_id == teacher.id)

    action_roles = {"partial_update": FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT},
                    "update": FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT}}


class TeacherViewSet(BaseViewSet):
    serializer_class = TeacherSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT}
    filterset_fields = ["department", "origin", "is_active"]
    search_fields = ["full_name", "short_name", "research_areas"]

    def get_queryset(self):
        qs = Teacher.objects.select_related("department")
        if not self.is_staff_user():
            qs = qs.filter(is_active=True)
        origin = self.request.query_params.get("origin")
        return qs.filter(origin=origin) if origin else qs

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS") or R.has_role(request.user, FACULTY_EDITORS):
            return True
        me = getattr(request.user, "teacher_profile", None)
        if me and me.id == obj.id:
            return True  # омӯзгор профили худро таҳрир мекунад
        return bool(me and obj.department_id and obj.department.head_id == me.id)

    action_roles = {"partial_update": R.ACADEMIC_STAFF, "update": R.ACADEMIC_STAFF}

    @action(detail=True, methods=["get"])
    def schedule(self, request, pk=None):
        from apps.academics.serializers import ScheduleEntrySerializer

        t = self.get_object()
        qs = t.schedule.filter(semester__is_current=True).select_related("group", "subject", "room") \
            .prefetch_related("teachers")
        return Response(ScheduleEntrySerializer(qs, many=True).data)


class LeadershipViewSet(BaseViewSet):
    queryset = LeadershipPosition.objects.all()
    serializer_class = LeadershipPositionSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS
    filterset_fields = ["category"]


class SpecialtyViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('curriculum_file',)
    queryset = Specialty.objects.all()
    serializer_class = SpecialtySerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS
    filterset_fields = ["level", "study_form"]


class NewsViewSet(BaseViewSet):
    queryset = News.objects.select_related("author")
    serializer_class = NewsSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT}
    published_field = "is_published"
    staff_roles = FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT}
    filterset_fields = ["department", "language"]
    search_fields = ["title", "summary", "body"]

    def perform_create(self, serializer):
        extra = {"author": self.request.user}
        if serializer.validated_data.get("is_published") and not serializer.validated_data.get("published_at"):
            extra["published_at"] = timezone.now()
        serializer.save(**extra)
        self._notify(serializer.instance)

    def perform_update(self, serializer):
        was_published = serializer.instance.is_published
        extra = {}
        if serializer.validated_data.get("is_published") and not serializer.instance.published_at:
            extra["published_at"] = timezone.now()
        serializer.save(**extra)
        if not was_published and serializer.instance.is_published:
            self._notify(serializer.instance)

    def _notify(self, news):
        if not news.is_published:
            return
        from apps.accounts.models import User
        from apps.core.models import Notification

        users = User.objects.filter(is_active=True).exclude(role=R.GUEST).values_list("id", flat=True)
        Notification.objects.bulk_create([
            Notification(recipient_id=uid, kind=Notification.Kind.NEWS, title=news.title, body=news.summary[:500],
                         link="/faculty") for uid in users
        ], batch_size=1000)


class EventViewSet(BaseViewSet):
    queryset = Event.objects.all()
    serializer_class = EventSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS | {R.HEAD_OF_DEPARTMENT}
    published_field = "is_published"
    filterset_fields = ["kind", "department"]
    search_fields = ["title", "description"]


class PartnershipViewSet(BaseViewSet):
    queryset = Partnership.objects.all()
    serializer_class = PartnershipSerializer
    read_roles = PUBLIC_READ
    write_roles = FACULTY_EDITORS
    search_fields = ["partner", "country"]
