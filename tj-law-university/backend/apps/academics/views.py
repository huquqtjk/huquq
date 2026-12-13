import calendar as pycal
import json
import tempfile
from datetime import date, timedelta

from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core import roles as R
from apps.core.audit import audit
from apps.core.models import Notification
from apps.core.viewsets import BaseViewSet, ProtectedFileMixin

from . import services, timetable
from .models import (AcademicCalendarEvent, Assignment, Certificate, Course, ElectiveCourse, GlossaryTerm, Lesson,
                     LessonCompletion, QAEntry, Room, ScheduleChange, ScheduleEntry, ScheduleNote, Semester, Student,
                     StudyGroup, StudySession, Subject, Submission, Topic)
from .serializers import (AssignmentSerializer, CalendarEventSerializer, CertificateSerializer, CourseSerializer,
                          ElectiveCourseSerializer, GlossaryTermSerializer, GradeSubmissionSerializer, LessonSerializer,
                          QAEntrySerializer, RoomSerializer, ScheduleChangeSerializer, ScheduleEntrySerializer,
                          ScheduleNoteSerializer, SemesterSerializer, StudentSerializer, StudyGroupSerializer,
                          SubjectDetailSerializer, SubjectListSerializer, SubjectWriteSerializer, SubmissionSerializer,
                          TopicSerializer)

SCHEDULE_EDITORS = R.MANAGEMENT


def current_semester():
    return Semester.objects.filter(is_current=True).first() or Semester.objects.first()


def teacher_of(user):
    return getattr(user, "teacher_profile", None)


def student_of(user):
    return getattr(user, "student_profile", None)


def can_edit_subject(user, subject):
    if R.has_role(user, R.MANAGEMENT):
        return True
    t = teacher_of(user)
    if not t:
        return False
    if subject.department_id and subject.department.head_id == t.id:
        return True
    return subject.offerings.filter(teachers=t).exists() or subject.schedule.filter(teachers=t).exists()


class CourseViewSet(BaseViewSet):
    queryset = Course.objects.all()
    serializer_class = CourseSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT

    @action(detail=True, methods=["get"])
    def overview(self, request, pk=None):
        course = self.get_object()
        sem = current_semester()
        subjects = Subject.objects.filter(offerings__course=course, offerings__semester=sem).distinct()
        return Response({
            "course": CourseSerializer(course).data,
            "semester": SemesterSerializer(sem).data if sem else None,
            "groups": StudyGroupSerializer(course.groups.all(), many=True).data,
            "subjects": SubjectListSerializer(subjects.prefetch_related("offerings__course"), many=True).data,
            "electives": ElectiveCourseSerializer(course.electives.filter(semester=sem), many=True,
                                                  context={"request": request}).data,
        })


class SemesterViewSet(BaseViewSet):
    queryset = Semester.objects.all()
    serializer_class = SemesterSerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS

    @action(detail=False, methods=["get"])
    def current(self, request):
        sem = current_semester()
        return Response(SemesterSerializer(sem).data if sem else None)


class StudyGroupViewSet(BaseViewSet):
    queryset = StudyGroup.objects.select_related("course")
    serializer_class = StudyGroupSerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS
    filterset_fields = ["course", "language", "shift"]


class RoomViewSet(BaseViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    read_roles = R.AUTHENTICATED
    write_roles = SCHEDULE_EDITORS


class SubjectViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('syllabus_file',)
    read_roles = R.PUBLIC
    write_roles = R.ACADEMIC_STAFF
    lookup_field = "slug"
    filterset_fields = ["department", "is_catalog_only", "origin"]
    search_fields = ["name", "name_ru", "name_en"]

    def get_queryset(self):
        qs = Subject.objects.select_related("department", "main_book").prefetch_related("offerings__course")
        course = self.request.query_params.get("course")
        if course:
            qs = qs.filter(offerings__course__number=course).distinct()
        return qs

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return SubjectWriteSerializer
        return SubjectDetailSerializer if self.action == "retrieve" else SubjectListSerializer

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        if request.method == "DELETE":
            return R.has_role(request.user, R.ADMINS)
        return can_edit_subject(request.user, obj)

    def perform_create(self, serializer):
        if not R.has_role(self.request.user, R.MANAGEMENT | {R.HEAD_OF_DEPARTMENT}):
            raise PermissionDenied("Фанро танҳо роҳбарият ё мудири кафедра илова мекунад.")
        super().perform_create(serializer)


class _SubjectChildViewSet(BaseViewSet):
    """Мавзӯъ, истилоҳ ва саволу ҷавоб: таҳрир — танҳо барои омӯзгорони ҳамон фан."""

    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF

    def _check(self, subject):
        if not can_edit_subject(self.request.user, subject):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")

    def perform_create(self, serializer):
        self._check(serializer.validated_data["subject"])
        super().perform_create(serializer)

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return can_edit_subject(request.user, obj.subject)


class TopicViewSet(_SubjectChildViewSet):
    queryset = Topic.objects.select_related("subject").prefetch_related("law_articles")
    serializer_class = TopicSerializer
    published_field = "is_published"
    filterset_fields = ["subject", "kind"]
    search_fields = ["title", "summary", "content", "key_concepts"]


class GlossaryViewSet(_SubjectChildViewSet):
    queryset = GlossaryTerm.objects.all()
    serializer_class = GlossaryTermSerializer
    read_roles = R.PUBLIC
    filterset_fields = ["subject"]
    search_fields = ["term", "term_ru", "term_en", "definition"]

    def perform_create(self, serializer):
        subj = serializer.validated_data.get("subject")
        if subj is not None:
            self._check(subj)
        elif not R.has_role(self.request.user, R.MANAGEMENT):
            raise PermissionDenied()
        BaseViewSet.perform_create(self, serializer)

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return can_edit_subject(request.user, obj.subject) if obj.subject_id else R.has_role(request.user, R.MANAGEMENT)


class QAViewSet(_SubjectChildViewSet):
    queryset = QAEntry.objects.all()
    serializer_class = QAEntrySerializer
    filterset_fields = ["subject"]
    search_fields = ["question", "answer"]


class ScheduleViewSet(BaseViewSet):
    serializer_class = ScheduleEntrySerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS
    filterset_fields = ["group", "weekday", "subject", "week_parity", "room"]
    pagination_class = None

    def get_queryset(self):
        qs = ScheduleEntry.objects.select_related("group__course", "subject", "room").prefetch_related("teachers")
        p = self.request.query_params
        sem = p.get("semester")
        qs = qs.filter(semester_id=sem) if sem else qs.filter(semester=current_semester())
        if p.get("course"):
            qs = qs.filter(group__course__number=p["course"])
        if p.get("group_code"):
            qs = qs.filter(group__code=p["group_code"])
        if p.get("teacher"):
            qs = qs.filter(teachers=p["teacher"])
        return qs.order_by("weekday", "start_time", "group__code")

    @action(detail=False, methods=["get"], url_path="my")
    def my(self, request):
        user = request.user
        if not user.is_authenticated:
            raise PermissionDenied()
        st, t = student_of(user), teacher_of(user)
        qs = self.get_queryset()
        if st and st.group_id:
            qs = qs.filter(group=st.group)
        elif t:
            qs = qs.filter(teachers=t)
        else:
            qs = qs.none()
        return Response(ScheduleEntrySerializer(qs, many=True).data)

    @action(detail=False, methods=["get"])
    def month(self, request):
        """Ҷадвали моҳона: ҷадвали ҳафтаинаро ба санаҳо паҳн мекунад + тағйирот ва тақвим."""
        try:
            year = int(request.query_params.get("year", timezone.localdate().year))
            month = int(request.query_params.get("month", timezone.localdate().month))
        except ValueError:
            raise ValidationError("year/month нодуруст")
        qs = self.get_queryset()
        group_id = request.query_params.get("group")
        if not group_id and request.user.is_authenticated and student_of(request.user):
            group_id = student_of(request.user).group_id
        if group_id:
            qs = qs.filter(group_id=group_id)
        sem = current_semester()
        entries = list(qs)
        days = []
        _, ndays = pycal.monthrange(year, month)
        changes = ScheduleChange.objects.filter(date__year=year, date__month=month)
        if group_id:
            changes = changes.filter(group_id=group_id)
        changes_by_day = {}
        for c in changes:
            changes_by_day.setdefault(c.date.isoformat(), []).append(ScheduleChangeSerializer(c).data)
        for d in range(1, ndays + 1):
            day = date(year, month, d)
            if sem and sem.start_date and sem.end_date and not (sem.start_date <= day <= sem.end_date):
                lessons = []
            else:
                parity = sem.week_parity(day) if sem else None
                lessons = [e for e in entries if e.weekday == day.weekday()
                           and (parity is None or e.week_parity in ("all", parity))]
            days.append({"date": day.isoformat(), "weekday": day.weekday(),
                         "count": len(lessons), "subjects": sorted({e.subject.name for e in lessons}),
                         "changes": changes_by_day.get(day.isoformat(), [])})
        events = AcademicCalendarEvent.objects.filter(
            Q(start_date__year=year, start_date__month=month) | Q(end_date__year=year, end_date__month=month))
        return Response({"year": year, "month": month, "days": days,
                         "events": CalendarEventSerializer(events, many=True).data})

    def perform_update(self, serializer):
        super().perform_update(serializer)
        entry = serializer.instance
        _notify_group(entry.group, "Тағйир дар ҷадвали дарсҳо",
                      f"{entry.get_weekday_display()}, {entry.start_time:%H:%M}: {entry.subject.name}", "/schedule")


def _notify_group(group, title, body, link):
    users = Student.objects.filter(group=group).values_list("user_id", flat=True)
    Notification.objects.bulk_create([Notification(recipient_id=u, kind=Notification.Kind.SCHEDULE, title=title,
                                                   body=body, link=link) for u in users])


class TimetableImportView(APIView):
    """Боркунии ҷадвали расмӣ: PDF (бо пешнамоиш) ё файли JSON-и омодашуда."""

    read_roles = R.ADMINS
    write_roles = R.ADMINS
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        dry_run = str(request.data.get("dry_run", "true")).lower() in ("1", "true", "yes")
        sem_id = request.data.get("semester")
        semester = Semester.objects.filter(pk=sem_id).first() if sem_id else current_semester()
        if semester is None:
            raise ValidationError("Аввал нимсоларо эҷод кунед.")
        seed = None
        warnings = []
        if "seed" in request.FILES:
            seed = json.load(request.FILES["seed"])
        elif "pdf" in request.FILES:
            f = request.FILES["pdf"]
            if not f.read(5).startswith(b"%PDF-"):
                raise ValidationError("Файл PDF нест.")
            f.seek(0)
            layouts = {}
            if request.data.get("layouts"):
                raw = json.loads(request.data["layouts"])
                layouts = {int(k): [tuple(g) for g in v] for k, v in raw.items()}
            with tempfile.NamedTemporaryFile(suffix=".pdf") as tmp:
                for chunk in f.chunks():
                    tmp.write(chunk)
                tmp.flush()
                entries, warnings = timetable.parse_pdf(tmp.name, layouts=layouts)
            seed = timetable.build_seed(entries, meta={"source": f"PDF: {f.name}"})
        else:
            raise ValidationError("Файли «pdf» ё «seed» лозим аст.")
        summary = {"groups": len(seed["groups"]), "subjects": len(seed["subjects"]),
                   "teachers": len(seed["teachers"]), "entries": len(seed["entries"]),
                   "electives": len(seed.get("electives", [])), "warnings": warnings}
        if dry_run:
            return Response({"dry_run": True, "summary": summary, "preview": seed["entries"][:30]})
        stats = services.import_timetable(seed, semester, replace=True)
        audit(request, "timetable.imported", semester, **stats)
        return Response({"dry_run": False, "summary": summary, "stats": stats}, status=status.HTTP_201_CREATED)


class ElectiveViewSet(BaseViewSet):
    serializer_class = ElectiveCourseSerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS
    filterset_fields = ["course", "weekday"]
    action_roles = {"enroll": {R.STUDENT}}

    def get_queryset(self):
        return ElectiveCourse.objects.filter(semester=current_semester()).select_related("room", "course") \
            .prefetch_related("teachers")

    @action(detail=True, methods=["post"])
    def enroll(self, request, pk=None):
        el = self.get_object()
        st = student_of(request.user)
        if not st or not st.group_id or st.group.course_id != el.course_id:
            raise ValidationError("Ин курси махсус барои курси шумо нест.")
        # дар як вақт танҳо як курси махсус
        for other in st.electives.filter(weekday=el.weekday, start_time=el.start_time).exclude(pk=el.pk):
            other.enrolled_students.remove(st)
        el.enrolled_students.add(st)
        return Response({"detail": "Шумо ба курси махсус сабт шудед."})


class ScheduleNoteViewSet(BaseViewSet):
    queryset = ScheduleNote.objects.all()
    serializer_class = ScheduleNoteSerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS
    pagination_class = None

    def get_queryset(self):
        return ScheduleNote.objects.filter(semester=current_semester())


class ScheduleChangeViewSet(BaseViewSet):
    queryset = ScheduleChange.objects.select_related("group")
    serializer_class = ScheduleChangeSerializer
    read_roles = R.AUTHENTICATED
    write_roles = SCHEDULE_EDITORS
    filterset_fields = ["group", "date", "kind"]

    def perform_create(self, serializer):
        ch = serializer.save(created_by=self.request.user)
        _notify_group(ch.group, f"Тағйири ҷадвал: {ch.get_kind_display()}",
                      f"{ch.date:%d.%m.%Y}. {ch.reason}".strip(), "/schedule")


class CalendarViewSet(BaseViewSet):
    queryset = AcademicCalendarEvent.objects.all()
    serializer_class = CalendarEventSerializer
    read_roles = R.PUBLIC
    write_roles = SCHEDULE_EDITORS
    filterset_fields = ["semester", "kind"]
    pagination_class = None


class LessonViewSet(BaseViewSet):
    serializer_class = LessonSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF
    published_field = "is_published"
    filterset_fields = ["date", "group", "course", "subject"]
    action_roles = {"today": R.AUTHENTICATED, "complete": {R.STUDENT}}

    def get_queryset(self):
        qs = Lesson.objects.select_related("subject", "teacher", "book", "test", "topic")
        qs = self.filter_published(qs)
        st = student_of(self.request.user)
        if st and not self.is_staff_user():
            if not st.group_id:
                return qs.none()
            qs = qs.filter(services.models_q_group(st.group))
        return qs

    def perform_create(self, serializer):
        if not can_edit_subject(self.request.user, serializer.validated_data["subject"]):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        lesson = serializer.save(created_by=self.request.user, teacher=serializer.validated_data.get("teacher")
                                 or teacher_of(self.request.user))
        if lesson.group_id and lesson.is_published:
            _notify_group(lesson.group, f"Дарси нав: {lesson.subject.name}", lesson.title, "/dashboard")

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return can_edit_subject(request.user, obj.subject)

    @action(detail=False, methods=["get"])
    def today(self, request):
        st = student_of(request.user)
        day = request.query_params.get("date")
        day = date.fromisoformat(day) if day else timezone.localdate()
        if not st:
            t = teacher_of(request.user)
            if not t:
                return Response({"date": day, "items": [], "message": "Профили донишҷӯ ё омӯзгор пайваст нашудааст."})
            sem = current_semester()
            entries = ScheduleEntry.objects.filter(semester=sem, teachers=t, weekday=day.weekday()) \
                .select_related("group", "subject", "room").order_by("start_time")
            return Response({"date": day, "items": [{"entry": ScheduleEntrySerializer(e).data, "lesson": None}
                                                    for e in entries]})
        data = services.today_for_student(st, day)
        ctx = {"request": request}
        assignments = Assignment.objects.filter(is_published=True, due_at__date__gte=day).filter(
            Q(group=st.group) | Q(course=st.group.course if st.group_id else None) |
            Q(group__isnull=True, course__isnull=True)).order_by("due_at")[:5] if st.group_id else []
        return Response({
            "date": data["date"], "group": data["group"].code if data.get("group") else None,
            "parity": data.get("parity"), "message": data.get("message"),
            "items": [{"entry": ScheduleEntrySerializer(i["entry"]).data,
                       "lesson": LessonSerializer(i["lesson"], context=ctx).data if i["lesson"] else None}
                      for i in data["items"]],
            "upcoming_assignments": AssignmentSerializer(assignments, many=True, context=ctx).data,
        })

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        lesson = self.get_object()
        st = student_of(request.user)
        LessonCompletion.objects.get_or_create(lesson=lesson, student=st)
        return Response({"detail": "Қайд карда шуд."})


class AssignmentViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('attachment',)
    serializer_class = AssignmentSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF
    published_field = "is_published"
    filterset_fields = ["subject", "group", "course", "kind"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        qs = Assignment.objects.select_related("subject")
        qs = self.filter_published(qs)
        st = student_of(self.request.user)
        if st and not self.is_staff_user():
            if not st.group_id:
                return qs.filter(group__isnull=True, course__isnull=True)
            qs = qs.filter(Q(group=st.group) | Q(course=st.group.course) | Q(group__isnull=True, course__isnull=True))
        return qs

    def perform_create(self, serializer):
        if not can_edit_subject(self.request.user, serializer.validated_data["subject"]):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        a = serializer.save(created_by=self.request.user)
        if a.group_id and a.is_published:
            _notify_group(a.group, f"Супориши нав: {a.subject.name}", a.title, f"/assignments/{a.id}")

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return can_edit_subject(request.user, obj.subject)


class SubmissionViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('file',)
    serializer_class = SubmissionSerializer
    read_roles = R.AUTHENTICATED
    write_roles = {R.STUDENT}
    action_roles = {"grade": R.ACADEMIC_STAFF}
    filterset_fields = ["assignment", "status"]

    def get_queryset(self):
        qs = Submission.objects.select_related("assignment__subject", "student__user")
        user = self.request.user
        st = student_of(user)
        if R.has_role(user, R.MANAGEMENT):
            return qs
        if teacher_of(user):
            t = teacher_of(user)
            return qs.filter(Q(assignment__subject__offerings__teachers=t) | Q(assignment__created_by=user)).distinct()
        if st:
            return qs.filter(student=st)
        return qs.none()

    def perform_create(self, serializer):
        st = student_of(self.request.user)
        if not st:
            raise PermissionDenied("Танҳо донишҷӯ ҷавоб месупорад.")
        a = serializer.validated_data["assignment"]
        if a.due_at and a.due_at < timezone.now():
            raise ValidationError("Мӯҳлати супориш гузаштааст.")
        existing = Submission.objects.filter(assignment=a, student=st).first()
        if existing and existing.status == Submission.Status.GRADED:
            raise ValidationError("Ба ин супориш аллакай баҳо гузошта шудааст.")
        if existing:
            existing.text = serializer.validated_data.get("text", existing.text)
            if serializer.validated_data.get("file"):
                existing.file = serializer.validated_data["file"]
            existing.status = Submission.Status.SUBMITTED
            existing.save()
            serializer.instance = existing
        else:
            serializer.save(student=st)

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        st = student_of(request.user)
        return bool(st and obj.student_id == st.id and obj.status != Submission.Status.GRADED)

    @action(detail=True, methods=["post"])
    def grade(self, request, pk=None):
        sub = self.get_object()
        if not can_edit_subject(request.user, sub.assignment.subject):
            raise PermissionDenied()
        ser = GradeSubmissionSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["score"] > sub.assignment.max_score:
            raise ValidationError(f"Баҳо аз {sub.assignment.max_score} зиёд буда наметавонад.")
        sub.score = ser.validated_data["score"]
        sub.feedback = ser.validated_data.get("feedback", "")
        sub.status = ser.validated_data["status"]
        sub.graded_by = request.user
        sub.graded_at = timezone.now()
        sub.save()
        Notification.objects.create(recipient=sub.student.user, kind=Notification.Kind.ASSIGNMENT,
                                    title=f"Баҳо: {sub.assignment.title}", body=f"{sub.score} / {sub.assignment.max_score}",
                                    link=f"/assignments/{sub.assignment_id}")
        return Response(SubmissionSerializer(sub).data)


class StudentViewSet(BaseViewSet):
    """Маълумоти шахсӣ: танҳо роҳбарият ва мудирони кафедра; донишҷӯ — танҳо худаш (/me)."""

    serializer_class = StudentSerializer
    read_roles = R.PERSONAL_DATA_READERS
    write_roles = R.ADMINS | {R.DEAN, R.VICE_DEAN}
    filterset_fields = ["group", "is_verified", "enrollment_year"]
    search_fields = ["student_number", "user__first_name", "user__last_name", "user__email"]
    action_roles = {"me": R.AUTHENTICATED, "progress": R.AUTHENTICATED}

    def get_queryset(self):
        return Student.objects.select_related("user", "group")

    def perform_update(self, serializer):
        was = serializer.instance.is_verified
        super().perform_update(serializer)
        if not was and serializer.instance.is_verified:
            audit(self.request, "student.verified", serializer.instance)
            Notification.objects.create(recipient=serializer.instance.user, kind=Notification.Kind.SYSTEM,
                                        title="Ҳисоби донишҷӯии шумо тасдиқ шуд", link="/dashboard")

    @action(detail=False, methods=["get"])
    def me(self, request):
        st = student_of(request.user)
        if not st:
            return Response({"detail": "Профили донишҷӯ нест."}, status=404)
        return Response(StudentSerializer(st).data)

    @action(detail=False, methods=["get"])
    def progress(self, request):
        return Response(progress_summary(request.user))


def progress_summary(user):
    from apps.assessments.models import ExamResult
    from apps.library.models import ReadingProgress

    results = ExamResult.objects.filter(user=user).exclude(status="in_progress")
    since = timezone.localdate() - timedelta(days=30)
    seconds = StudySession.objects.filter(user=user).aggregate(s=Sum("seconds"))["s"] or 0
    seconds_30 = StudySession.objects.filter(user=user, date__gte=since).aggregate(s=Sum("seconds"))["s"] or 0
    st = student_of(user)
    subjects = []
    if st and st.group_id:
        subjects = list(Subject.objects.filter(schedule__group=st.group, schedule__semester=current_semester())
                        .distinct().values("id", "name", "slug"))
    return {
        "subjects": subjects,
        "tests_taken": results.count(),
        "tests_passed": results.filter(passed=True).count(),
        "average_percent": round(sum(float(r.percent) for r in results) / results.count(), 2) if results.exists() else None,
        "recent_results": [{"id": r.id, "title": (r.exam or r.test).title if (r.exam or r.test) else "", "percent": r.percent,
                            "grade": r.grade_letter, "date": r.submitted_at} for r in results[:10]],
        "books_read": ReadingProgress.objects.filter(user=user, finished=True).count(),
        "books_in_progress": ReadingProgress.objects.filter(user=user, finished=False).count(),
        "study_hours_total": round(seconds / 3600, 1),
        "study_hours_30_days": round(seconds_30 / 3600, 1),
        "lessons_completed": LessonCompletion.objects.filter(student=st).count() if st else 0,
        "certificates": CertificateSerializer(Certificate.objects.filter(user=user), many=True).data,
        "achievements": st.achievements if st else "",
    }


class CertificateViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('file',)
    serializer_class = CertificateSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.MANAGEMENT

    def get_queryset(self):
        qs = Certificate.objects.all()
        if not R.has_role(self.request.user, R.MANAGEMENT):
            qs = qs.filter(user=self.request.user)
        return qs


class StudySessionSerializer(serializers.Serializer):
    activity = serializers.CharField(max_length=32)
    seconds = serializers.IntegerField(min_value=0)
    object_ref = serializers.CharField(max_length=64, required=False, allow_blank=True)


class StudySessionView(mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = StudySessionSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def create(self, request, *args, **kwargs):
        activity = str(request.data.get("activity", ""))[:32]
        try:
            seconds = max(0, min(int(request.data.get("seconds", 0)), 4 * 3600))
        except (TypeError, ValueError):
            raise ValidationError("seconds нодуруст")
        if activity not in {"reading", "audio", "lesson", "test", "language", "video", "practice"}:
            raise ValidationError("activity нодуруст")
        StudySession.objects.create(user=request.user, date=timezone.localdate(), activity=activity,
                                    object_ref=str(request.data.get("object_ref", ""))[:64], seconds=seconds)
        return Response(status=status.HTTP_201_CREATED)
