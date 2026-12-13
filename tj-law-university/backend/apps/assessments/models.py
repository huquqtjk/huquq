from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Test(TimeStampedModel):
    title = models.CharField(max_length=300)
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.CASCADE, related_name="tests")
    topic = models.ForeignKey("academics.Topic", null=True, blank=True, on_delete=models.SET_NULL, related_name="tests")
    description = models.TextField(blank=True)
    time_limit_minutes = models.PositiveSmallIntegerField(null=True, blank=True)
    shuffle_questions = models.BooleanField(default=True)
    shuffle_answers = models.BooleanField(default=True)
    attempts_allowed = models.PositiveSmallIntegerField(default=0, help_text="0 — бе маҳдудият")
    pass_percent = models.PositiveSmallIntegerField(default=50)
    show_answers_after = models.BooleanField("Пас аз супоридан ҷавобҳои дурустро нишон диҳад", default=True)
    is_published = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "tests"
        ordering = ["-created_at"]
        verbose_name = "Тест"
        verbose_name_plural = "Тестҳо"

    def __str__(self):
        return self.title


class Question(TimeStampedModel):
    class Kind(models.TextChoices):
        SINGLE = "single", "Интихобӣ (як ҷавоб)"
        MULTIPLE = "multiple", "Интихобӣ (якчанд ҷавоб)"
        OPEN = "open", "Саволи кушода"
        TICKET = "ticket", "Саволи билетӣ"
        PRACTICAL = "practical", "Масъалаи амалӣ"

    test = models.ForeignKey(Test, null=True, blank=True, on_delete=models.CASCADE, related_name="questions")
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.CASCADE,
                                related_name="questions")
    topic = models.ForeignKey("academics.Topic", null=True, blank=True, on_delete=models.SET_NULL,
                              related_name="questions")
    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.SINGLE)
    text = models.TextField()
    explanation = models.TextField("Шарҳ (пас аз ҷавоб нишон дода мешавад)", blank=True)
    model_answer = models.TextField("Ҷавоби намунавӣ (барои саволҳои кушода)", blank=True)
    points = models.DecimalField(max_digits=5, decimal_places=2, default=1)
    difficulty = models.PositiveSmallIntegerField(default=2, help_text="1 — осон … 4 — касбӣ")
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "questions"
        ordering = ["order", "id"]
        verbose_name = "Савол"
        verbose_name_plural = "Саволҳо"

    def __str__(self):
        return self.text[:80]

    @property
    def is_auto_gradable(self):
        return self.kind in (self.Kind.SINGLE, self.Kind.MULTIPLE)


class Answer(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="answers")
    text = models.CharField(max_length=1000)
    is_correct = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "answers"
        ordering = ["order", "id"]
        verbose_name = "Варианти ҷавоб"
        verbose_name_plural = "Вариантҳои ҷавоб"

    def __str__(self):
        return self.text[:80]


class Exam(TimeStampedModel):
    class Kind(models.TextChoices):
        TEST = "test", "Тести интихобӣ"
        OPEN = "open", "Саволҳои кушода"
        TICKET = "ticket", "Билетӣ"
        ORAL = "oral", "Шифоҳӣ"
        WRITTEN = "written", "Хаттӣ"
        PRACTICAL = "practical", "Масъалаҳои амалӣ"
        COMPREHENSIVE = "comprehensive", "Маҷмӯӣ"

    title = models.CharField(max_length=300)
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.CASCADE,
                                related_name="exams")
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.TEST)
    groups = models.ManyToManyField("academics.StudyGroup", blank=True, related_name="exams")
    semester = models.ForeignKey("academics.Semester", null=True, blank=True, on_delete=models.SET_NULL)
    questions = models.ManyToManyField(Question, blank=True, related_name="exams",
                                       help_text="Саволҳои муайян. Агар холӣ бошад — аз бонки саволҳои фан интихоб мешавад.")
    question_count = models.PositiveSmallIntegerField(default=20)
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    max_attempts = models.PositiveSmallIntegerField(default=1)
    pass_percent = models.PositiveSmallIntegerField(default=50)
    show_results_immediately = models.BooleanField(default=True)
    show_correct_answers = models.BooleanField(default=False)
    room = models.CharField(max_length=64, blank=True)
    is_published = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "exams"
        ordering = ["-starts_at", "-created_at"]
        verbose_name = "Имтиҳон"
        verbose_name_plural = "Имтиҳонҳо"

    def __str__(self):
        return self.title


class ExamResult(TimeStampedModel):
    """Як кӯшиши супоридани тест ё имтиҳон ва натиҷаи он."""

    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "Дар ҷараён"
        SUBMITTED = "submitted", "Супорида шуд (интизори санҷиш)"
        GRADED = "graded", "Баҳо гузошта шуд"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="exam_results")
    exam = models.ForeignKey(Exam, null=True, blank=True, on_delete=models.CASCADE, related_name="results")
    test = models.ForeignKey(Test, null=True, blank=True, on_delete=models.CASCADE, related_name="results")
    question_ids = models.JSONField(default=list)
    answer_orders = models.JSONField(default=dict, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    deadline_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.IN_PROGRESS, db_index=True)
    score = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    max_score = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    grade_letter = models.CharField(max_length=3, blank=True)
    grade_points = models.DecimalField(max_digits=3, decimal_places=2, null=True, blank=True)
    passed = models.BooleanField(default=False)
    feedback = models.TextField(blank=True)
    graded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                  related_name="graded_results")

    class Meta:
        db_table = "exam_results"
        ordering = ["-started_at"]
        verbose_name = "Натиҷаи имтиҳон"
        verbose_name_plural = "Натиҷаҳои имтиҳон"


class ExamAnswer(TimeStampedModel):
    result = models.ForeignKey(ExamResult, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    selected = models.JSONField(default=list, blank=True)
    text_answer = models.TextField(blank=True)
    is_correct = models.BooleanField(null=True)
    points_awarded = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    reviewer_comment = models.TextField(blank=True)

    class Meta:
        db_table = "exam_answers"
        unique_together = [("result", "question")]


class TicketSet(TimeStampedModel):
    title = models.CharField(max_length=300)
    subject = models.ForeignKey("academics.Subject", on_delete=models.CASCADE, related_name="ticket_sets")
    exam = models.ForeignKey(Exam, null=True, blank=True, on_delete=models.SET_NULL, related_name="ticket_sets")
    tickets_count = models.PositiveSmallIntegerField(default=25)
    questions_per_ticket = models.PositiveSmallIntegerField(default=3)
    include_practical = models.BooleanField(default=True)
    seed = models.PositiveIntegerField(default=0)
    tickets = models.JSONField(default=list, help_text="[[question_id, ...], ...]")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "exam_ticket_sets"
        ordering = ["-created_at"]
        verbose_name = "Маҷмӯи билетҳо"
        verbose_name_plural = "Генератори билетҳо"

    def __str__(self):
        return self.title


class GradeScale(TimeStampedModel):
    """Ҷадвали табдили фоиз ба баҳо. Бояд бо низомномаи амалкунандаи ДМТ мувофиқ карда шавад."""

    letter = models.CharField(max_length=3, unique=True)
    min_percent = models.DecimalField(max_digits=5, decimal_places=2)
    points = models.DecimalField(max_digits=3, decimal_places=2)
    label = models.CharField(max_length=64, blank=True)

    class Meta:
        db_table = "grade_scale"
        ordering = ["-min_percent"]
        verbose_name = "Баҳо"
        verbose_name_plural = "Ҷадвали баҳогузорӣ"

    def __str__(self):
        return f"{self.letter} ≥ {self.min_percent}%"
