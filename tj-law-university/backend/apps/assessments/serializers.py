from django.db import transaction
from rest_framework import serializers

from .models import Answer, Exam, ExamResult, GradeScale, Question, Test, TicketSet


class AnswerStaffSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

    class Meta:
        model = Answer
        fields = ["id", "text", "is_correct", "order"]


class AnswerPublicSerializer(serializers.ModelSerializer):
    """Варианти ҷавоб бе калиди дуруст — барои донишҷӯ."""

    class Meta:
        model = Answer
        fields = ["id", "text"]


class QuestionStaffSerializer(serializers.ModelSerializer):
    answers = AnswerStaffSerializer(many=True, required=False)

    class Meta:
        model = Question
        fields = ["id", "test", "subject", "topic", "kind", "text", "explanation", "model_answer", "points",
                  "difficulty", "order", "answers"]

    def validate(self, attrs):
        kind = attrs.get("kind", getattr(self.instance, "kind", "single"))
        answers = attrs.get("answers")
        if answers is not None and kind in ("single", "multiple"):
            n_correct = sum(1 for a in answers if a.get("is_correct"))
            if len(answers) < 2:
                raise serializers.ValidationError({"answers": "Ҳадди ақал 2 вариант лозим аст."})
            if kind == "single" and n_correct != 1:
                raise serializers.ValidationError({"answers": "Барои саволи як-ҷавоба маҳз 1 ҷавоби дуруст лозим аст."})
            if kind == "multiple" and n_correct < 1:
                raise serializers.ValidationError({"answers": "Ҳадди ақал 1 ҷавоби дуруст лозим аст."})
        return attrs

    @transaction.atomic
    def create(self, data):
        answers = data.pop("answers", [])
        q = Question.objects.create(**data)
        for i, a in enumerate(answers):
            a.pop("id", None)
            Answer.objects.create(question=q, order=a.get("order", i), **{k: v for k, v in a.items() if k != "order"})
        return q

    @transaction.atomic
    def update(self, q, data):
        answers = data.pop("answers", None)
        for k, v in data.items():
            setattr(q, k, v)
        q.save()
        if answers is not None:
            keep = []
            for i, a in enumerate(answers):
                aid = a.pop("id", None)
                a.setdefault("order", i)
                if aid and q.answers.filter(id=aid).exists():
                    q.answers.filter(id=aid).update(**a)
                    keep.append(aid)
                else:
                    keep.append(Answer.objects.create(question=q, **a).id)
            q.answers.exclude(id__in=keep).delete()
        return q


class TestSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", default=None, read_only=True)
    question_count = serializers.IntegerField(source="questions.count", read_only=True)
    my_attempts = serializers.SerializerMethodField()

    class Meta:
        model = Test
        fields = ["id", "title", "subject", "subject_name", "topic", "description", "time_limit_minutes",
                  "shuffle_questions", "shuffle_answers", "attempts_allowed", "pass_percent", "show_answers_after",
                  "is_published", "question_count", "my_attempts", "created_at"]

    def get_my_attempts(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return 0
        return obj.results.filter(user=req.user).count()


class ExamSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", default=None, read_only=True)
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    my_attempts = serializers.SerializerMethodField()

    class Meta:
        model = Exam
        fields = ["id", "title", "subject", "subject_name", "kind", "kind_label", "groups", "semester", "questions",
                  "question_count", "duration_minutes", "starts_at", "ends_at", "max_attempts", "pass_percent",
                  "show_results_immediately", "show_correct_answers", "room", "is_published", "my_attempts"]
        extra_kwargs = {"questions": {"required": False}}

    def get_my_attempts(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return 0
        return obj.results.filter(user=req.user).count()

    def to_representation(self, obj):
        data = super().to_representation(obj)
        req = self.context.get("request")
        from apps.core import roles as R

        if not (req and R.has_role(req.user, R.ACADEMIC_STAFF)):
            data.pop("questions", None)
        return data


class ExamResultSerializer(serializers.ModelSerializer):
    title = serializers.SerializerMethodField()
    username = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = ExamResult
        fields = ["id", "user", "username", "exam", "test", "title", "started_at", "deadline_at", "submitted_at",
                  "status", "score", "max_score", "percent", "grade_letter", "grade_points", "passed", "feedback"]

    def get_title(self, obj):
        src = obj.exam or obj.test
        return src.title if src else ""


class GradeScaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = GradeScale
        fields = ["id", "letter", "min_percent", "points", "label"]


class TicketSetSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", read_only=True)

    class Meta:
        model = TicketSet
        fields = ["id", "title", "subject", "subject_name", "exam", "tickets_count", "questions_per_ticket",
                  "include_practical", "seed", "tickets", "created_at"]
        read_only_fields = ["tickets"]
