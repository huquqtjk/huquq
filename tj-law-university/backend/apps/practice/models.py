from django.conf import settings
from django.db import models

from apps.core.models import SourcedModel, TimeStampedModel


class Difficulty(models.TextChoices):
    EASY = "easy", "Осон"
    MEDIUM = "medium", "Миёна"
    HARD = "hard", "Мураккаб"
    PROFESSIONAL = "professional", "Касбӣ"


class LegalCase(SourcedModel):
    """Масъалаи ҳуқуқии таълимӣ (TJ LEGAL PRACTICE). Ҳамаи ҳолатҳо шартӣ ва таълимӣ мебошанд."""

    class Branch(models.TextChoices):
        CRIMINAL = "criminal", "Ҳуқуқи ҷиноятӣ"
        CRIMINAL_PROCEDURE = "criminal_procedure", "Мурофиаи ҷиноятӣ"
        CIVIL = "civil", "Ҳуқуқи гражданӣ"
        CIVIL_PROCEDURE = "civil_procedure", "Мурофиаи гражданӣ"
        ADMINISTRATIVE = "administrative", "Ҳуқуқи маъмурӣ"
        FAMILY = "family", "Ҳуқуқи оилавӣ"
        LABOR = "labor", "Ҳуқуқи меҳнатӣ"
        CONSTITUTIONAL = "constitutional", "Ҳуқуқи конститутсионӣ"
        OTHER = "other", "Дигар"

    title = models.CharField(max_length=300)
    branch = models.CharField(max_length=24, choices=Branch.choices, db_index=True)
    difficulty = models.CharField(max_length=16, choices=Difficulty.choices, db_index=True)
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="cases")
    facts = models.TextField("Фабулаи масъала")
    tasks = models.TextField("Саволҳо / супоришҳо")
    analysis_steps = models.JSONField(
        "Қадамҳои таҳлил", default=list, blank=True,
        help_text='[{"key": "object", "label": "Объекти ҷиноят", "model_answer": "..."}]')
    model_answer = models.TextField("Ҷавоби намунавӣ")
    legal_commentary = models.TextField("Шарҳи ҳуқуқӣ")
    article_refs_text = models.TextField("Моддаҳои дахлдор (матн)", blank=True)
    articles = models.ManyToManyField("legislation.LegalArticle", blank=True, related_name="cases")
    author = models.CharField(max_length=255, blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "legal_cases"
        ordering = ["branch", "difficulty", "id"]
        verbose_name = "Масъалаи ҳуқуқӣ"
        verbose_name_plural = "Лабораторияи ҳуқуқӣ"

    def __str__(self):
        return self.title


class CaseSolution(TimeStampedModel):
    case = models.ForeignKey(LegalCase, on_delete=models.CASCADE, related_name="solutions")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="case_solutions")
    answers = models.JSONField(default=dict, blank=True)
    conclusion = models.TextField("Хулосаи ҳуқуқӣ", blank=True)
    submitted = models.BooleanField(default=False)
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="+")

    class Meta:
        db_table = "case_solutions"
        unique_together = [("case", "user")]
        ordering = ["-updated_at"]


class SimulatorScenario(SourcedModel):
    class Body(models.TextChoices):
        PROSECUTION = "prosecution", "Прокуратура"
        COURT = "court", "Суд"
        ADVOCACY = "advocacy", "Адвокатура"
        INVESTIGATION = "investigation", "Тафтишот"

    body = models.CharField(max_length=16, choices=Body.choices, db_index=True)
    module = models.CharField("Бахш", max_length=120)
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    difficulty = models.CharField(max_length=16, choices=Difficulty.choices, default=Difficulty.MEDIUM)
    steps = models.JSONField(
        default=list,
        help_text='[{"id": "s1", "type": "choice|text|order", "title": "...", "prompt": "...", '
                  '"options": ["..."], "correct": 0, "explanation": "..."}]')
    order = models.PositiveSmallIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "simulator_scenarios"
        ordering = ["body", "order", "id"]
        verbose_name = "Сенарияи симулятор"
        verbose_name_plural = "Симулятори мақомоти ҳуқуқӣ"

    def __str__(self):
        return self.title


class SimulatorAttempt(TimeStampedModel):
    scenario = models.ForeignKey(SimulatorScenario, on_delete=models.CASCADE, related_name="attempts")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="simulator_attempts")
    answers = models.JSONField(default=dict)
    score_percent = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    completed = models.BooleanField(default=False)

    class Meta:
        db_table = "simulator_attempts"
        ordering = ["-created_at"]


class DocumentTemplate(SourcedModel):
    class Category(models.TextChoices):
        APPLICATION = "application", "Ариза"
        CLAIM = "claim", "Даъво"
        COMPLAINT = "complaint", "Шикоят"
        PETITION = "petition", "Дархост"
        CONTRACT = "contract", "Шартнома"
        OPINION = "opinion", "Хулосаи ҳуқуқӣ"
        PROTOCOL = "protocol", "Протоколи шартӣ"
        DECISION = "decision", "Қарори намунавӣ"
        JUDGMENT = "judgment", "Ҳалномаи намунавӣ"
        ESSAY = "essay", "Реферат"
        COURSEWORK = "coursework", "Кори курсӣ"
        DIPLOMA = "diploma", "Кори хатм (диплом)"
        CAREER = "career", "Ҳуҷҷати касбӣ (резюме ва ғ.)"

    category = models.CharField(max_length=16, choices=Category.choices, db_index=True)
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    body = models.TextField(help_text="Матн бо ҷойҳои пуркунӣ: {{field_name}}")
    fields = models.JSONField(default=list, help_text='[{"name": "court", "label": "Номи суд", "required": true}]')
    guidance = models.TextField("Тавсияҳои методӣ", blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "document_templates"
        ordering = ["category", "title"]
        verbose_name = "Шаблони ҳуҷҷат"
        verbose_name_plural = "Маркази таҳияи ҳуҷҷатҳо"

    def __str__(self):
        return self.title


class GeneratedDocument(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents")
    template = models.ForeignKey(DocumentTemplate, null=True, on_delete=models.SET_NULL, related_name="documents")
    title = models.CharField(max_length=300)
    data = models.JSONField(default=dict)
    rendered_text = models.TextField()

    class Meta:
        db_table = "documents"
        ordering = ["-updated_at"]
        verbose_name = "Ҳуҷҷати таҳияшуда"
        verbose_name_plural = "Ҳуҷҷатҳои таҳияшуда"

    def __str__(self):
        return self.title
