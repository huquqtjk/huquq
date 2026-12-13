from decimal import Decimal

from django.db.models import Count, Q
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.viewsets import BaseViewSet

from .models import GrammarRule, LanguageCourse, LanguageLesson, LanguageLevel, LanguageProgress, Vocabulary
from .serializers import (GrammarRuleSerializer, LanguageCourseSerializer, LanguageLessonSerializer,
                          LanguageLevelSerializer, LanguageProgressSerializer, VocabularySerializer)

EDITORS = R.CONTENT_STAFF
PASS_PERCENT = Decimal("70")


class LanguageCourseViewSet(BaseViewSet):
    queryset = LanguageCourse.objects.all()
    serializer_class = LanguageCourseSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT
    lookup_field = "code"

    @action(detail=True, methods=["get"])
    def curriculum(self, request, code=None):
        course = self.get_object()
        done = set()
        if request.user.is_authenticated:
            done = set(LanguageProgress.objects.filter(user=request.user, completed=True,
                                                       lesson__level__course=course).values_list("lesson_id", flat=True))
        levels = course.levels.prefetch_related("lessons")
        return Response({
            "course": LanguageCourseSerializer(course).data,
            "levels": LanguageLevelSerializer(levels, many=True, context={"request": request, "completed_ids": done}).data,
            "completed": len(done),
        })

    @action(detail=False, methods=["get"])
    def progress(self, request):
        if not request.user.is_authenticated:
            return Response([])
        rows = LanguageCourse.objects.annotate(
            total=Count("levels__lessons", filter=Q(levels__lessons__status="published"), distinct=True),
            done=Count("levels__lessons__progress", filter=Q(levels__lessons__progress__user=request.user,
                                                             levels__lessons__progress__completed=True), distinct=True))
        return Response([{"code": c.code, "title": c.title, "total": c.total, "done": c.done} for c in rows])


class LanguageLevelViewSet(BaseViewSet):
    queryset = LanguageLevel.objects.all()
    serializer_class = LanguageLevelSerializer
    read_roles = R.PUBLIC
    write_roles = EDITORS
    filterset_fields = ["course"]


class LanguageLessonViewSet(BaseViewSet):
    queryset = LanguageLesson.objects.select_related("level__course").prefetch_related("vocabulary", "grammar_rules")
    serializer_class = LanguageLessonSerializer
    read_roles = R.AUTHENTICATED
    write_roles = EDITORS
    published_field = "status"
    staff_roles = EDITORS
    filterset_fields = ["level", "level__course__code"]
    search_fields = ["title", "grammar_rule", "explanation"]
    action_roles = {"check": R.AUTHENTICATED}

    @action(detail=True, methods=["post"])
    def check(self, request, pk=None):
        """Тести дарсро месанҷад; ≥70% — дарс анҷомёфта ҳисоб мешавад."""
        lesson = self.get_object()
        answers = request.data.get("answers", [])
        if not isinstance(answers, list):
            raise ValidationError({"answers": "Бояд рӯйхат бошад."})
        quiz = lesson.quiz or []
        if not quiz:
            raise ValidationError("Ин дарс тест надорад.")
        results, correct = [], 0
        for i, q in enumerate(quiz):
            given = answers[i] if i < len(answers) else None
            ok = given is not None and int(given) == int(q.get("correct", -1))
            correct += int(ok)
            results.append({"index": i, "correct": ok, "correct_option": q.get("correct"), "explain": q.get("explain", "")})
        pct = (Decimal(correct) * 100 / len(quiz)).quantize(Decimal("0.01"))
        p, _ = LanguageProgress.objects.get_or_create(user=request.user, lesson=lesson)
        p.attempts += 1
        p.best_score = max(p.best_score, pct)
        p.completed = p.completed or pct >= PASS_PERCENT
        p.save()
        return Response({"percent": pct, "passed": pct >= PASS_PERCENT, "results": results,
                         "progress": LanguageProgressSerializer(p).data})


class VocabularyViewSet(BaseViewSet):
    queryset = Vocabulary.objects.all()
    serializer_class = VocabularySerializer
    read_roles = R.AUTHENTICATED
    write_roles = EDITORS
    filterset_fields = ["lesson", "lesson__level__course__code"]
    search_fields = ["word", "translation_tg"]


class GrammarRuleViewSet(BaseViewSet):
    queryset = GrammarRule.objects.all()
    serializer_class = GrammarRuleSerializer
    read_roles = R.AUTHENTICATED
    write_roles = EDITORS
    filterset_fields = ["course", "lesson"]
    search_fields = ["title", "rule"]
