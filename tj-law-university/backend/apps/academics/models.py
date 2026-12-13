import uuid

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils.text import slugify

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator

WEEKDAYS = [(0, "Душанбе"), (1, "Сешанбе"), (2, "Чоршанбе"), (3, "Панҷшанбе"), (4, "Ҷумъа"), (5, "Шанбе"), (6, "Якшанбе")]


class Course(TimeStampedModel):
    number = models.PositiveSmallIntegerField("Курс", unique=True, validators=[MinValueValidator(1), MaxValueValidator(6)])
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    learning_outcomes = models.TextField("Натиҷаҳои таълим", blank=True)

    class Meta:
        db_table = "courses"
        ordering = ["number"]
        verbose_name = "Курс"
        verbose_name_plural = "Курсҳо"

    def __str__(self):
        return self.title or f"Курси {self.number}"


class Semester(TimeStampedModel):
    academic_year = models.CharField("Соли таҳсил", max_length=9, help_text="Масалан: 2026-2027")
    number = models.PositiveSmallIntegerField("Нимсола", validators=[MinValueValidator(1), MaxValueValidator(2)])
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    numerator_week_start = models.DateField(
        "Оғози ҳафтаи «сурат»", null=True, blank=True,
        help_text="Барои ҷадвалҳое, ки дарсҳо ҳафта дар миён иваз мешаванд (сурат/махраҷ).")
    is_current = models.BooleanField(default=False, db_index=True)
    timetable_source = models.CharField(max_length=500, blank=True)
    approved_by = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "semesters"
        unique_together = [("academic_year", "number")]
        ordering = ["-academic_year", "-number"]
        verbose_name = "Нимсола"
        verbose_name_plural = "Нимсолаҳо"

    def __str__(self):
        return f"{self.academic_year}, нимсолаи {self.number}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.is_current:
            Semester.objects.exclude(pk=self.pk).update(is_current=False)

    def week_parity(self, day):
        """'numerator' | 'denominator' | None (агар санаи оғоз маълум набошад)."""
        if not self.numerator_week_start:
            return None
        delta_weeks = (day - self.numerator_week_start).days // 7
        return "numerator" if delta_weeks % 2 == 0 else "denominator"


class StudyGroup(TimeStampedModel):
    class Language(models.TextChoices):
        TG = "tg", "Гурӯҳи тоҷикӣ"
        RU = "ru", "Гурӯҳи русӣ"

    code = models.CharField("Рамзи гурӯҳ", max_length=32, unique=True)
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name="groups")
    specialty = models.ForeignKey("faculty.Specialty", null=True, blank=True, on_delete=models.SET_NULL,
                                  related_name="groups")
    specialty_code = models.CharField(max_length=32, blank=True)
    letters = models.CharField("Ҳарфҳои гурӯҳ", max_length=16, blank=True)
    language = models.CharField(max_length=2, choices=Language.choices, default=Language.TG)
    shift = models.PositiveSmallIntegerField("Баста", default=1)

    class Meta:
        db_table = "study_groups"
        ordering = ["course__number", "language", "letters"]
        verbose_name = "Гурӯҳ"
        verbose_name_plural = "Гурӯҳҳо"

    def __str__(self):
        return self.code


class Subject(SourcedModel):
    name = models.CharField("Номи фан", max_length=255, unique=True)
    name_ru = models.CharField(max_length=255, blank=True)
    name_en = models.CharField(max_length=255, blank=True)
    slug = models.SlugField(max_length=200, unique=True, allow_unicode=True)
    department = models.ForeignKey("faculty.Department", verbose_name="Кафедраи масъул", null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name="subjects")
    goals = models.TextField("Мақсад ва вазифаҳои фан", blank=True)
    expected_outcomes = models.TextField("Натиҷаҳои интизории омӯзиш", blank=True)
    syllabus = models.TextField("Барномаи таълимӣ", blank=True)
    syllabus_file = models.FileField(upload_to=RandomPath("syllabi"), blank=True, validators=[SecureFileValidator("pdf")])
    main_book = models.ForeignKey("library.Book", verbose_name="Китоби асосӣ", null=True, blank=True,
                                  on_delete=models.SET_NULL, related_name="main_for_subjects")
    additional_books = models.ManyToManyField("library.Book", verbose_name="Китобҳои иловагӣ", blank=True,
                                              related_name="additional_for_subjects")
    scientific_sources = models.TextField("Манбаъҳои илмӣ", blank=True)
    final_exam_info = models.TextField("Имтиҳони ҷамъбастӣ", blank=True)
    credits = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    hours_total = models.PositiveSmallIntegerField(null=True, blank=True)
    is_catalog_only = models.BooleanField(
        "Танҳо дар феҳристи ибтидоӣ", default=False,
        help_text="Фан дар феҳристи ибтидоӣ ҳаст, вале дар нақшаи тасдиқшуда/ҷадвал ҳанӯз пайдо нашудааст.")

    class Meta:
        db_table = "subjects"
        ordering = ["name"]
        verbose_name = "Фан"
        verbose_name_plural = "Фанҳо"

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name_en or self.name, allow_unicode=True)[:180] or uuid.uuid4().hex[:8]
            slug, i = base, 2
            while Subject.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, i = f"{base}-{i}", i + 1
            self.slug = slug
        super().save(*args, **kwargs)


class SubjectOffering(TimeStampedModel):
    """Фан дар курс ва нимсолаи муайян (аз нақшаи таълимӣ ё ҷадвали тасдиқшуда)."""

    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="offerings")
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="offerings")
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name="offerings")
    teachers = models.ManyToManyField("faculty.Teacher", blank=True, related_name="offerings")
    languages = models.JSONField(default=list, blank=True)
    hours_lecture = models.PositiveSmallIntegerField(null=True, blank=True)
    hours_seminar = models.PositiveSmallIntegerField(null=True, blank=True)
    hours_independent = models.PositiveSmallIntegerField(null=True, blank=True)
    control_form = models.CharField("Шакли назорат", max_length=64, blank=True)
    source = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "subject_offerings"
        unique_together = [("subject", "course", "semester")]
        verbose_name = "Фан дар нимсола"
        verbose_name_plural = "Фанҳо дар нимсолаҳо"

    def __str__(self):
        return f"{self.subject} — курси {self.course.number}, {self.semester}"


class Topic(SourcedModel):
    class Kind(models.TextChoices):
        LECTURE = "lecture", "Лексия"
        SEMINAR = "seminar", "Семинар"
        PRACTICAL = "practical", "Машғулияти амалӣ"
        INDEPENDENT = "independent", "Кори мустақилона"

    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="topics")
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.LECTURE)
    order = models.PositiveSmallIntegerField(default=0)
    title = models.CharField("Номи мавзӯъ", max_length=400)
    goal = models.TextField("Мақсади омӯзиш", blank=True)
    summary = models.TextField("Шарҳи мухтасар", blank=True)
    content = models.TextField("Шарҳи муфассал", blank=True)
    key_concepts = models.TextField("Мафҳумҳои асосӣ", blank=True)
    examples = models.TextField("Мисолҳо", blank=True)
    law_references_text = models.TextField("Истинод ба моддаҳои қонун", blank=True)
    law_articles = models.ManyToManyField("legislation.LegalArticle", blank=True, related_name="topics")
    control_questions = models.TextField("Саволҳои назоратӣ", blank=True)
    practical_task = models.TextField("Масъалаи амалӣ", blank=True)
    recommended_literature = models.TextField("Адабиёти тавсияшаванда", blank=True)
    author = models.CharField("Муаллифи мавод", max_length=255, blank=True)
    teacher = models.ForeignKey("faculty.Teacher", null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="topics")
    is_published = models.BooleanField(default=False)

    class Meta:
        db_table = "topics"
        ordering = ["subject", "order", "id"]
        verbose_name = "Мавзӯъ"
        verbose_name_plural = "Мавзӯъҳо"

    def __str__(self):
        return self.title


class GlossaryTerm(SourcedModel):
    subject = models.ForeignKey(Subject, null=True, blank=True, on_delete=models.CASCADE, related_name="glossary")
    term = models.CharField("Истилоҳ", max_length=255)
    term_ru = models.CharField(max_length=255, blank=True)
    term_en = models.CharField(max_length=255, blank=True)
    definition = models.TextField("Таъриф")

    class Meta:
        db_table = "glossary_terms"
        ordering = ["term"]
        verbose_name = "Истилоҳ"
        verbose_name_plural = "Луғати истилоҳот"

    def __str__(self):
        return self.term


class QAEntry(SourcedModel):
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="qa")
    question = models.TextField()
    answer = models.TextField()
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "subject_qa"
        ordering = ["order", "id"]
        verbose_name = "Савол ва ҷавоб"
        verbose_name_plural = "Саволу ҷавоб"


class Student(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student_profile")
    student_number = models.CharField("Рақами донишҷӯӣ", max_length=32, blank=True, db_index=True)
    group = models.ForeignKey(StudyGroup, null=True, blank=True, on_delete=models.SET_NULL, related_name="students")
    specialty = models.ForeignKey("faculty.Specialty", null=True, blank=True, on_delete=models.SET_NULL)
    enrollment_year = models.PositiveSmallIntegerField(null=True, blank=True)
    is_verified = models.BooleanField("Аз ҷониби деканат тасдиқ шудааст", default=False)
    achievements = models.TextField("Дастовардҳо", blank=True)

    class Meta:
        db_table = "students"
        ordering = ["user__last_name"]
        verbose_name = "Донишҷӯ"
        verbose_name_plural = "Донишҷӯён"
        constraints = [
            models.UniqueConstraint(fields=["student_number"], condition=~models.Q(student_number=""),
                                    name="unique_student_number"),
        ]

    def __str__(self):
        return f"{self.user} ({self.student_number or '—'})"


class Room(TimeStampedModel):
    code = models.CharField("Аудитория", max_length=32, unique=True)
    building = models.CharField(max_length=120, blank=True)
    capacity = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        db_table = "rooms"
        ordering = ["code"]
        verbose_name = "Аудитория"
        verbose_name_plural = "Аудиторияҳо"

    def __str__(self):
        return self.code


class ScheduleEntry(TimeStampedModel):
    class Parity(models.TextChoices):
        ALL = "all", "Ҳар ҳафта"
        NUMERATOR = "numerator", "Ҳафтаи сурат"
        DENOMINATOR = "denominator", "Ҳафтаи махраҷ"

    class LessonType(models.TextChoices):
        UNSPECIFIED = "", "Нишон дода нашудааст"
        LECTURE = "lecture", "Лексия"
        SEMINAR = "seminar", "Семинар"
        PRACTICAL = "practical", "Амалӣ"

    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name="schedule")
    group = models.ForeignKey(StudyGroup, on_delete=models.CASCADE, related_name="schedule")
    weekday = models.PositiveSmallIntegerField(choices=WEEKDAYS)
    start_time = models.TimeField()
    end_time = models.TimeField()
    room = models.ForeignKey(Room, null=True, blank=True, on_delete=models.SET_NULL, related_name="schedule")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="schedule")
    subject_label = models.CharField("Номи фан дар ҷадвал", max_length=255, blank=True)
    teachers = models.ManyToManyField("faculty.Teacher", blank=True, related_name="schedule")
    teacher_text = models.CharField(max_length=500, blank=True)
    week_parity = models.CharField(max_length=12, choices=Parity.choices, default=Parity.ALL)
    lesson_type = models.CharField(max_length=12, choices=LessonType.choices, blank=True, default="")

    class Meta:
        db_table = "schedules"
        ordering = ["group", "weekday", "start_time", "week_parity"]
        verbose_name = "Дарс дар ҷадвал"
        verbose_name_plural = "Ҷадвали дарсҳо"
        indexes = [models.Index(fields=["semester", "group", "weekday"])]

    def __str__(self):
        return f"{self.group} {self.get_weekday_display()} {self.start_time:%H:%M} {self.subject}"


class ElectiveCourse(TimeStampedModel):
    """Курсҳои махсус (К/м) — донишҷӯ яке аз онҳоро интихоб мекунад."""

    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name="electives")
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="electives")
    title = models.CharField(max_length=400)
    weekday = models.PositiveSmallIntegerField(choices=WEEKDAYS)
    start_time = models.TimeField()
    end_time = models.TimeField()
    room = models.ForeignKey(Room, null=True, blank=True, on_delete=models.SET_NULL)
    teachers = models.ManyToManyField("faculty.Teacher", blank=True, related_name="electives")
    teacher_text = models.CharField(max_length=500, blank=True)
    enrolled_students = models.ManyToManyField(Student, blank=True, related_name="electives")

    class Meta:
        db_table = "elective_courses"
        ordering = ["course", "weekday", "start_time", "title"]
        verbose_name = "Курси махсус"
        verbose_name_plural = "Курсҳои махсус"

    def __str__(self):
        return self.title


class ScheduleNote(TimeStampedModel):
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name="schedule_notes")
    courses = models.JSONField(default=list)
    weekday = models.PositiveSmallIntegerField(choices=WEEKDAYS, null=True, blank=True)
    text = models.CharField(max_length=500)

    class Meta:
        db_table = "schedule_notes"
        verbose_name = "Эзоҳи ҷадвал"
        verbose_name_plural = "Эзоҳҳои ҷадвал"

    def __str__(self):
        return self.text


class ScheduleChange(TimeStampedModel):
    class Kind(models.TextChoices):
        CANCELLED = "cancelled", "Дарс бекор шуд"
        ROOM = "room", "Аудитория иваз шуд"
        TIME = "time", "Вақт иваз шуд"
        SUBSTITUTE = "substitute", "Омӯзгори ивазкунанда"
        EXTRA = "extra", "Дарси иловагӣ"

    entry = models.ForeignKey(ScheduleEntry, null=True, blank=True, on_delete=models.CASCADE, related_name="changes")
    group = models.ForeignKey(StudyGroup, on_delete=models.CASCADE, related_name="schedule_changes")
    date = models.DateField()
    kind = models.CharField(max_length=16, choices=Kind.choices)
    new_room = models.ForeignKey(Room, null=True, blank=True, on_delete=models.SET_NULL)
    new_start_time = models.TimeField(null=True, blank=True)
    new_end_time = models.TimeField(null=True, blank=True)
    substitute_teacher = models.ForeignKey("faculty.Teacher", null=True, blank=True, on_delete=models.SET_NULL)
    subject = models.ForeignKey(Subject, null=True, blank=True, on_delete=models.SET_NULL)
    reason = models.CharField(max_length=500, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "schedule_changes"
        ordering = ["-date"]
        verbose_name = "Тағйири ҷадвал"
        verbose_name_plural = "Тағйироти ҷадвал"


class AcademicCalendarEvent(TimeStampedModel):
    class Kind(models.TextChoices):
        STUDY = "study", "Давраи таълим"
        EXAM = "exam", "Ҷаласаи имтиҳонӣ"
        HOLIDAY = "holiday", "Таътил / иди расмӣ"
        PRACTICE = "practice", "Таҷрибаомӯзӣ"
        DEADLINE = "deadline", "Мӯҳлат"
        EVENT = "event", "Чорабинӣ"

    semester = models.ForeignKey(Semester, null=True, blank=True, on_delete=models.CASCADE, related_name="calendar")
    title = models.CharField(max_length=300)
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.EVENT)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    courses = models.JSONField(default=list, blank=True, help_text="Холӣ — барои ҳама курсҳо")
    description = models.TextField(blank=True)

    class Meta:
        db_table = "academic_calendar"
        ordering = ["start_date"]
        verbose_name = "Рӯйдоди тақвими академӣ"
        verbose_name_plural = "Тақвими академӣ"

    def __str__(self):
        return self.title


class Lesson(TimeStampedModel):
    """Дарси мушаххаси рӯз (барои блоки «Дарси имрӯза»)."""

    date = models.DateField(db_index=True)
    group = models.ForeignKey(StudyGroup, null=True, blank=True, on_delete=models.CASCADE, related_name="lessons")
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.CASCADE, related_name="lessons",
                               help_text="Агар барои тамоми курс бошад")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="lessons")
    topic = models.ForeignKey(Topic, null=True, blank=True, on_delete=models.SET_NULL, related_name="lessons")
    schedule_entry = models.ForeignKey(ScheduleEntry, null=True, blank=True, on_delete=models.SET_NULL,
                                       related_name="lessons")
    teacher = models.ForeignKey("faculty.Teacher", null=True, blank=True, on_delete=models.SET_NULL)
    title = models.CharField("Мавзӯи рӯз", max_length=400)
    goal = models.TextField("Мақсади дарс", blank=True)
    body = models.TextField("Матни дарс", blank=True)
    book = models.ForeignKey("library.Book", null=True, blank=True, on_delete=models.SET_NULL)
    book_pages = models.CharField(max_length=64, blank=True)
    homework = models.TextField("Супориши хонагӣ", blank=True)
    test = models.ForeignKey("assessments.Test", null=True, blank=True, on_delete=models.SET_NULL)
    due_at = models.DateTimeField("Мӯҳлати иҷро", null=True, blank=True)
    is_published = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "lessons"
        ordering = ["-date", "subject"]
        verbose_name = "Дарси рӯз"
        verbose_name_plural = "Дарсҳои рӯз"

    def __str__(self):
        return f"{self.date} {self.subject}: {self.title}"


class LessonCompletion(TimeStampedModel):
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="completions")
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="lesson_completions")
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "lesson_completions"
        unique_together = [("lesson", "student")]


class Assignment(TimeStampedModel):
    class Kind(models.TextChoices):
        HOMEWORK = "homework", "Супориши хонагӣ"
        INDEPENDENT = "independent", "Кори мустақилона"
        PRACTICAL = "practical", "Супориши амалӣ"
        COURSEWORK = "coursework", "Кори курсӣ"

    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="assignments")
    topic = models.ForeignKey(Topic, null=True, blank=True, on_delete=models.SET_NULL, related_name="assignments")
    group = models.ForeignKey(StudyGroup, null=True, blank=True, on_delete=models.CASCADE, related_name="assignments")
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.CASCADE, related_name="assignments")
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.HOMEWORK)
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    attachment = models.FileField(upload_to=RandomPath("assignments"), blank=True,
                                  validators=[SecureFileValidator("document")])
    due_at = models.DateTimeField(null=True, blank=True)
    max_score = models.PositiveSmallIntegerField(default=100)
    is_published = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "assignments"
        ordering = ["-due_at", "-created_at"]
        verbose_name = "Супориш"
        verbose_name_plural = "Супоришҳо"

    def __str__(self):
        return self.title


class Submission(TimeStampedModel):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Супорида шуд"
        GRADED = "graded", "Баҳо гузошта шуд"
        RETURNED = "returned", "Барои ислоҳ баргардонида шуд"

    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name="submissions")
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="submissions")
    text = models.TextField(blank=True)
    file = models.FileField(upload_to=RandomPath("submissions"), blank=True, validators=[SecureFileValidator("document")])
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.SUBMITTED)
    score = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True)
    graded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    graded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "submissions"
        unique_together = [("assignment", "student")]
        ordering = ["-updated_at"]
        verbose_name = "Ҷавоби супориш"
        verbose_name_plural = "Ҷавобҳои супоришҳо"


class Certificate(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="certificates")
    title = models.CharField(max_length=300)
    kind = models.CharField(max_length=64, blank=True, help_text="Масалан: забон, олимпиада, курси иловагӣ")
    issued_on = models.DateField()
    issuer = models.CharField(max_length=255, blank=True)
    code = models.CharField("Рамзи санҷиш", max_length=32, unique=True, editable=False)
    file = models.FileField(upload_to=RandomPath("certificates"), blank=True, validators=[SecureFileValidator("pdf")])

    class Meta:
        db_table = "certificates"
        ordering = ["-issued_on"]
        verbose_name = "Шаҳодатнома"
        verbose_name_plural = "Шаҳодатномаҳо"

    def save(self, *args, **kwargs):
        if not self.code:
            self.code = uuid.uuid4().hex[:12].upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class StudySession(models.Model):
    """Вақти омӯзиш (барои «Соатҳои омӯзиш» дар профил)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="study_sessions")
    date = models.DateField(db_index=True)
    activity = models.CharField(max_length=32)  # reading, audio, lesson, test, language
    object_ref = models.CharField(max_length=64, blank=True)
    seconds = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "study_sessions"
        indexes = [models.Index(fields=["user", "date"])]
