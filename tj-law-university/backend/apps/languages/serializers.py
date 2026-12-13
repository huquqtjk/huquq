from rest_framework import serializers

from apps.core import roles as R

from .models import GrammarRule, LanguageCourse, LanguageLesson, LanguageLevel, LanguageProgress, Vocabulary


class VocabularySerializer(serializers.ModelSerializer):
    class Meta:
        model = Vocabulary
        fields = ["id", "lesson", "word", "transcription", "translation_tg", "example", "example_tg", "audio", "order"]


class GrammarRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = GrammarRule
        fields = ["id", "course", "lesson", "title", "rule", "examples"]


class LessonBriefSerializer(serializers.ModelSerializer):
    completed = serializers.SerializerMethodField()

    class Meta:
        model = LanguageLesson
        fields = ["id", "order", "title", "status", "is_final_exam", "completed"]

    def get_completed(self, obj):
        done = self.context.get("completed_ids")
        return obj.id in done if done is not None else False


class LanguageLevelSerializer(serializers.ModelSerializer):
    lessons = serializers.SerializerMethodField()

    class Meta:
        model = LanguageLevel
        fields = ["id", "course", "code", "title", "description", "order", "lessons"]

    def get_lessons(self, obj):
        return LessonBriefSerializer(obj.lessons.all(), many=True, context=self.context).data


class LanguageCourseSerializer(serializers.ModelSerializer):
    lesson_count = serializers.SerializerMethodField()
    published_count = serializers.SerializerMethodField()

    class Meta:
        model = LanguageCourse
        fields = ["id", "code", "title", "native_title", "description", "is_rtl", "order", "lesson_count",
                  "published_count"]

    def get_lesson_count(self, obj):
        return LanguageLesson.objects.filter(level__course=obj).count()

    def get_published_count(self, obj):
        return LanguageLesson.objects.filter(level__course=obj, status="published").count()


class LanguageLessonSerializer(serializers.ModelSerializer):
    vocabulary = VocabularySerializer(many=True, read_only=True)
    grammar_rules = GrammarRuleSerializer(many=True, read_only=True)
    level_code = serializers.CharField(source="level.code", read_only=True)
    course_code = serializers.CharField(source="level.course.code", read_only=True)
    is_rtl = serializers.BooleanField(source="level.course.is_rtl", read_only=True)
    prev_id = serializers.SerializerMethodField()
    next_id = serializers.SerializerMethodField()

    class Meta:
        model = LanguageLesson
        fields = ["id", "level", "level_code", "course_code", "is_rtl", "order", "title", "status", "grammar_rule",
                  "explanation", "examples", "pronunciation", "reading_text", "reading_translation",
                  "writing_exercise", "writing_answer", "speaking_exercise", "quiz", "audio", "is_final_exam",
                  "vocabulary", "grammar_rules", "prev_id", "next_id", "origin", "source_title"]

    def _sibling(self, obj, direction):
        qs = LanguageLesson.objects.filter(level__course=obj.level.course, status="published")
        items = sorted(qs.values_list("id", "level__order", "order"), key=lambda x: (x[1], x[2]))
        ids = [i for i, *_ in items]
        if obj.id not in ids:
            return None
        idx = ids.index(obj.id) + direction
        return ids[idx] if 0 <= idx < len(ids) else None

    def get_prev_id(self, obj):
        return self._sibling(obj, -1)

    def get_next_id(self, obj):
        return self._sibling(obj, 1)

    def to_representation(self, obj):
        data = super().to_representation(obj)
        req = self.context.get("request")
        if not (req and R.has_role(req.user, R.CONTENT_STAFF)):
            data["quiz"] = [{"q": q.get("q"), "options": q.get("options", [])} for q in (obj.quiz or [])]
            data["writing_answer"] = None
        return data


class LanguageProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = LanguageProgress
        fields = ["id", "lesson", "best_score", "attempts", "completed", "updated_at"]
