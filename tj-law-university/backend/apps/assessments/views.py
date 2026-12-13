import random

from django.conf import settings
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.audit import audit
from apps.core.models import Notification
from apps.core.viewsets import BaseViewSet

from . import grading, services
from .models import Exam, ExamResult, GradeScale, Question, Test, TicketSet
from .serializers import (AnswerPublicSerializer, ExamResultSerializer, ExamSerializer, GradeScaleSerializer,
                          QuestionStaffSerializer, TestSerializer, TicketSetSerializer)

STAFF = R.ACADEMIC_STAFF


def _subject_ok(user, subject):
    from apps.academics.views import can_edit_subject

    return subject is None and R.has_role(user, R.MANAGEMENT) or (subject is not None and can_edit_subject(user, subject))


class QuestionViewSet(BaseViewSet):
    """Бонки саволҳо — танҳо барои омӯзгорон (калидҳо ба донишҷӯ нишон дода намешаванд)."""

    queryset = Question.objects.prefetch_related("answers")
    serializer_class = QuestionStaffSerializer
    read_roles = STAFF
    write_roles = STAFF
    filterset_fields = ["test", "subject", "topic", "kind", "difficulty"]
    search_fields = ["text"]

    def perform_create(self, serializer):
        subj = serializer.validated_data.get("subject") or getattr(serializer.validated_data.get("test"), "subject", None)
        if not _subject_ok(self.request.user, subj):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        serializer.save()

    def check_object_access(self, request, obj):
        subj = obj.subject or (obj.test.subject if obj.test_id else None)
        return _subject_ok(request.user, subj)


class TestViewSet(BaseViewSet):
    queryset = Test.objects.select_related("subject")
    serializer_class = TestSerializer
    read_roles = R.AUTHENTICATED
    write_roles = STAFF
    published_field = "is_published"
    staff_roles = STAFF
    filterset_fields = ["subject", "topic"]
    search_fields = ["title"]
    action_roles = {"start": R.AUTHENTICATED}

    def perform_create(self, serializer):
        if not _subject_ok(self.request.user, serializer.validated_data.get("subject")):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        serializer.save(created_by=self.request.user)

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS") or self.action == "start":
            return True
        return _subject_ok(request.user, obj.subject)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        test = self.get_object()
        if test.attempts_allowed and test.results.filter(user=request.user).count() >= test.attempts_allowed:
            raise ValidationError("Шумораи кӯшишҳо тамом шуд.")
        open_attempt = test.results.filter(user=request.user, status="in_progress").first()
        if open_attempt:
            return Response({"attempt_id": open_attempt.id})
        try:
            r = services.start_attempt(request.user, test=test)
        except ValueError as e:
            raise ValidationError(str(e))
        return Response({"attempt_id": r.id}, status=201)


class ExamViewSet(BaseViewSet):
    serializer_class = ExamSerializer
    read_roles = R.AUTHENTICATED
    write_roles = STAFF
    filterset_fields = ["subject", "kind", "semester"]
    search_fields = ["title"]
    action_roles = {"start": {R.STUDENT}, "results": STAFF}

    def get_queryset(self):
        qs = Exam.objects.select_related("subject").prefetch_related("groups")
        user = self.request.user
        if R.has_role(user, STAFF):
            return qs
        st = getattr(user, "student_profile", None)
        if not st or not st.group_id:
            return qs.none()
        return qs.filter(is_published=True).filter(Q(groups=st.group) | Q(groups__isnull=True)).distinct()

    def perform_create(self, serializer):
        if not _subject_ok(self.request.user, serializer.validated_data.get("subject")):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        exam = serializer.save(created_by=self.request.user)
        if exam.is_published:
            self._notify(exam)

    def _notify(self, exam):
        from apps.academics.models import Student

        users = Student.objects.filter(group__in=exam.groups.all()).values_list("user_id", flat=True)
        when = timezone.localtime(exam.starts_at).strftime("%d.%m.%Y %H:%M") if exam.starts_at else ""
        Notification.objects.bulk_create([Notification(recipient_id=u, kind=Notification.Kind.EXAM,
                                                       title=f"Имтиҳон: {exam.title}", body=when, link="/exams")
                                          for u in users])

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS") or self.action == "start":
            return True
        return _subject_ok(request.user, obj.subject)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        exam = self.get_object()
        st = getattr(request.user, "student_profile", None)
        if not st or not st.is_verified:
            raise PermissionDenied("Барои супоридани имтиҳон ҳисоби донишҷӯ бояд аз ҷониби деканат тасдиқ шавад.")
        now = timezone.now()
        if exam.starts_at and now < exam.starts_at:
            raise ValidationError("Имтиҳон ҳанӯз оғоз нашудааст.")
        if exam.ends_at and now > exam.ends_at:
            raise ValidationError("Вақти имтиҳон гузаштааст.")
        open_attempt = exam.results.filter(user=request.user, status="in_progress").first()
        if open_attempt:
            return Response({"attempt_id": open_attempt.id})
        if exam.results.filter(user=request.user).count() >= exam.max_attempts:
            raise ValidationError("Шумораи кӯшишҳо тамом шуд.")
        try:
            r = services.start_attempt(request.user, exam=exam)
        except ValueError as e:
            raise ValidationError(str(e))
        audit(request, "exam.started", exam)
        return Response({"attempt_id": r.id}, status=201)

    @action(detail=True, methods=["get"])
    def results(self, request, pk=None):
        exam = self.get_object()
        return Response(ExamResultSerializer(exam.results.select_related("user"), many=True).data)


class AttemptViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Кӯшишҳо (натиҷаҳо). Донишҷӯ танҳо кӯшишҳои худро мебинад."""

    serializer_class = ExamResultSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED
    action_roles = {"grade": STAFF, "stats": R.AUTHENTICATED}
    filterset_fields = ["exam", "test", "status"]

    def get_queryset(self):
        qs = ExamResult.objects.select_related("exam__subject", "test__subject", "user")
        user = self.request.user
        if R.has_role(user, R.MANAGEMENT):
            return qs
        t = getattr(user, "teacher_profile", None)
        if t:
            return qs.filter(Q(user=user) | Q(exam__subject__offerings__teachers=t) |
                             Q(test__subject__offerings__teachers=t) | Q(exam__created_by=user) |
                             Q(test__created_by=user)).distinct()
        return qs.filter(user=user)

    def _own(self, r):
        if r.user_id != self.request.user.id:
            raise PermissionDenied()

    def retrieve(self, request, *args, **kwargs):
        r = self.get_object()
        data = ExamResultSerializer(r).data
        src = r.exam or r.test
        questions = {q.id: q for q in Question.objects.filter(id__in=r.question_ids).prefetch_related("answers")}
        given = {a.question_id: a for a in r.answers.all()}
        is_owner = r.user_id == request.user.id
        reveal = not is_owner or (r.status != "in_progress" and (
            (r.test and r.test.show_answers_after) or (r.exam and r.exam.show_correct_answers)))
        show_score = not is_owner or r.status == "in_progress" or not r.exam or r.exam.show_results_immediately
        items = []
        for qid in r.question_ids:
            q = questions.get(qid)
            if not q:
                continue
            a = given.get(qid)
            item = {"id": q.id, "kind": q.kind, "text": q.text, "points": q.points,
                    "answers": AnswerPublicSerializer(services.ordered_answers(r, q), many=True).data,
                    "selected": a.selected if a else [], "text_answer": a.text_answer if a else ""}
            if r.status != "in_progress" and show_score:
                item["is_correct"] = a.is_correct if a else False
                item["points_awarded"] = a.points_awarded if a else 0
                item["reviewer_comment"] = a.reviewer_comment if a else ""
            if reveal:
                item["correct_ids"] = [x.id for x in q.answers.all() if x.is_correct]
                item["explanation"] = q.explanation
                if not is_owner:
                    item["model_answer"] = q.model_answer
            items.append(item)
        if not show_score:
            for k in ("score", "percent", "grade_letter", "grade_points", "passed"):
                data[k] = None
        data["questions"] = items
        data["source_title"] = src.title if src else ""
        data["server_time"] = timezone.now()
        if r.status != "in_progress" and reveal:
            data["error_analysis"] = services.error_analysis(r)
        return Response(data)

    @action(detail=True, methods=["post"])
    def answer(self, request, pk=None):
        r = self.get_object()
        self._own(r)
        try:
            services.save_answer(r, request.data.get("question"), request.data.get("selected", []),
                                 str(request.data.get("text", "")))
        except (ValueError, TypeError) as e:
            raise ValidationError(str(e))
        return Response({"saved": True})

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        r = self.get_object()
        self._own(r)
        services.submit_attempt(r)
        return Response(ExamResultSerializer(r).data)

    @action(detail=True, methods=["post"])
    def grade(self, request, pk=None):
        """Баҳогузории саволҳои кушода: {"grades": [{"question": id, "points": 2, "comment": ""}], "feedback": ""}"""
        r = self.get_object()
        src = r.exam or r.test
        if not _subject_ok(request.user, src.subject if src else None):
            raise PermissionDenied()
        for g in request.data.get("grades", []):
            a = r.answers.filter(question_id=g.get("question")).select_related("question").first()
            if not a:
                continue
            pts = min(float(g.get("points", 0)), float(a.question.points))
            a.points_awarded = max(0, pts)
            a.is_correct = pts >= float(a.question.points)
            a.reviewer_comment = str(g.get("comment", ""))[:2000]
            a.save()
        r.feedback = str(request.data.get("feedback", r.feedback))[:5000]
        r.status = ExamResult.Status.GRADED
        r.graded_by = request.user
        services.recompute(r)
        Notification.objects.create(recipient=r.user, kind=Notification.Kind.EXAM, title=f"Натиҷа: {src.title}",
                                    body=f"{r.percent}% ({r.grade_letter})", link=f"/exams/attempt/{r.id}")
        return Response(ExamResultSerializer(r).data)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        return Response(services.student_stats(request.user))


class TicketSetViewSet(BaseViewSet):
    queryset = TicketSet.objects.select_related("subject")
    serializer_class = TicketSetSerializer
    read_roles = STAFF
    write_roles = STAFF
    filterset_fields = ["subject", "exam"]

    def perform_create(self, serializer):
        subject = serializer.validated_data["subject"]
        if not _subject_ok(self.request.user, subject):
            raise PermissionDenied("Шумо ин фанро таълим намедиҳед.")
        theory = list(Question.objects.filter(subject=subject, kind__in=["ticket", "open"]).values_list("id", "topic_id"))
        practical = list(Question.objects.filter(subject=subject, kind="practical").values_list("id", flat=True))
        seed = serializer.validated_data.get("seed") or random.randint(1, 10**6)
        try:
            tickets = grading.generate_tickets(theory, practical, serializer.validated_data.get("tickets_count", 25),
                                               serializer.validated_data.get("questions_per_ticket", 3),
                                               serializer.validated_data.get("include_practical", True), seed)
        except ValueError as e:
            raise ValidationError(str(e))
        serializer.save(created_by=self.request.user, tickets=tickets, seed=seed)

    @action(detail=True, methods=["get"])
    def export(self, request, pk=None):
        from apps.practice import rendering

        ts = self.get_object()
        qmap = {q.id: q for q in Question.objects.filter(id__in={i for t in ts.tickets for i in t})}
        lines = [f"Фан: {ts.subject.name}", ""]
        for n, t in enumerate(ts.tickets, start=1):
            lines.append(f"БИЛЕТИ № {n}")
            for i, qid in enumerate(t, start=1):
                q = qmap.get(qid)
                lines.append(f"{i}. {q.text if q else '[савол нест карда шудааст]'}")
            lines.append("")
        text = "\n".join(lines)
        fmt = request.query_params.get("format", "docx")
        if fmt == "pdf":
            content = rendering.to_pdf(ts.title, text, settings.PDF_FONT_PATH, settings.PDF_FONT_BOLD_PATH)
            resp = HttpResponse(content, content_type="application/pdf")
        else:
            content = rendering.to_docx(ts.title, text)
            resp = HttpResponse(content, content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            fmt = "docx"
        resp["Content-Disposition"] = f'attachment; filename="tickets-{ts.id}.{fmt}"'
        return resp


class GradeScaleViewSet(BaseViewSet):
    queryset = GradeScale.objects.all()
    serializer_class = GradeScaleSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ADMINS
    pagination_class = None
