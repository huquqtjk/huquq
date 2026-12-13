from django.conf import settings
from django.db import models

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator


class LanguageCourse(TimeStampedModel):
    class Code(models.TextChoices):
        EN = "en", "Англисӣ"
        RU = "ru", "Русӣ"
        DE = "de", "Олмонӣ"
        AR = "ar", "Арабӣ"

    code = models.CharField(max_length=2, choices=Code.choices, unique=True)
    title = models.CharField(max_length=120)
    native_title = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    is_rtl = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "language_courses"
        ordering = ["order"]
        verbose_name = "Курси забон"
        verbose_name_plural = "TJ LANGUAGE ACADEMY"

    def __str__(self):
        return self.title


class LanguageLevel(TimeStampedModel):
    course = models.ForeignKey(LanguageCourse, on_delete=models.CASCADE, related_name="levels")
    code = models.CharField(max_length=8)  # L0, A1, A2, B1, B2, C1, C2
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "language_levels"
        unique_together = [("course", "code")]
        ordering = ["course", "order"]

    def __str__(self):
        return f"{self.course.title} {self.code}"


class LanguageLesson(SourcedModel):
    class Status(models.TextChoices):
        PUBLISHED = "published", "Нашршуда"
        PLANNED = "planned", "Дар ҳоли таҳия"

    level = models.ForeignKey(LanguageLevel, on_delete=models.CASCADE, related_name="lessons")
    order = models.PositiveSmallIntegerField(default=0)
    title = models.CharField(max_length=300)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PLANNED, db_index=True)
    grammar_rule = models.TextField("Қоидаи грамматикӣ", blank=True)
    explanation = models.TextField("Шарҳи мухтасар", blank=True)
    examples = models.JSONField("Мисолҳо", default=list, blank=True, help_text='[{"text": "...", "tg": "..."}]')
    pronunciation = models.TextField("Талаффуз", blank=True)
    reading_text = models.TextField("Матни кӯтоҳ", blank=True)
    reading_translation = models.TextField("Тарҷумаи матн", blank=True)
    writing_exercise = models.TextField("Машқи хаттӣ", blank=True)
    writing_answer = models.TextField("Ҷавоби машқи хаттӣ", blank=True)
    speaking_exercise = models.TextField("Машқи гуфтугӯ", blank=True)
    quiz = models.JSONField("Тест", default=list, blank=True,
                            help_text='[{"q": "...", "options": ["..."], "correct": 0, "explain": "..."}]')
    audio = models.FileField(upload_to=RandomPath("language-audio"), blank=True, validators=[SecureFileValidator("audio")])
    is_final_exam = models.BooleanField("Имтиҳони ҷамъбастии сатҳ", default=False)

    class Meta:
        db_table = "language_lessons"
        ordering = ["level", "order"]
        verbose_name = "Дарси забон"
        verbose_name_plural = "Дарсҳои забон"

    def __str__(self):
        return self.title


class Vocabulary(TimeStampedModel):
    lesson = models.ForeignKey(LanguageLesson, on_delete=models.CASCADE, related_name="vocabulary")
    word = models.CharField(max_length=255)
    transcription = models.CharField(max_length=255, blank=True)
    translation_tg = models.CharField("Тарҷумаи тоҷикӣ", max_length=255)
    example = models.CharField(max_length=500, blank=True)
    example_tg = models.CharField(max_length=500, blank=True)
    audio = models.FileField(upload_to=RandomPath("vocab-audio"), blank=True, validators=[SecureFileValidator("audio")])
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "vocabulary"
        ordering = ["lesson", "order", "id"]
        verbose_name = "Калима"
        verbose_name_plural = "Луғат"

    def __str__(self):
        return f"{self.word} — {self.translation_tg}"


class GrammarRule(TimeStampedModel):
    course = models.ForeignKey(LanguageCourse, on_delete=models.CASCADE, related_name="grammar_rules")
    lesson = models.ForeignKey(LanguageLesson, null=True, blank=True, on_delete=models.SET_NULL,
                               related_name="grammar_rules")
    title = models.CharField(max_length=300)
    rule = models.TextField()
    examples = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "grammar_rules"
        ordering = ["course", "title"]
        verbose_name = "Қоидаи грамматикӣ"
        verbose_name_plural = "Қоидаҳои грамматикӣ"

    def __str__(self):
        return self.title


class LanguageProgress(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="language_progress")
    lesson = models.ForeignKey(LanguageLesson, on_delete=models.CASCADE, related_name="progress")
    best_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    attempts = models.PositiveSmallIntegerField(default=0)
    completed = models.BooleanField(default=False)

    class Meta:
        db_table = "language_progress"
        unique_together = [("user", "lesson")]
