from django.conf import settings
from django.db import models
from django.utils.text import slugify

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator


class Faculty(SourcedModel):
    name = models.CharField("Ном", max_length=255)
    name_ru = models.CharField(max_length=255, blank=True)
    name_en = models.CharField(max_length=255, blank=True)
    university = models.CharField("Донишгоҳ", max_length=255, default="Донишгоҳи миллии Тоҷикистон")
    founded_year = models.PositiveSmallIntegerField("Соли таъсис", null=True, blank=True)
    address = models.CharField("Суроға", max_length=500, blank=True)
    phone = models.CharField(max_length=64, blank=True)
    email = models.EmailField(blank=True)
    website = models.URLField(blank=True)
    logo = models.ImageField(upload_to=RandomPath("faculty"), blank=True, validators=[SecureFileValidator("image")])

    class Meta:
        db_table = "faculties"
        verbose_name = "Факултет"
        verbose_name_plural = "Факултетҳо"

    def __str__(self):
        return self.name


class FacultyPage(SourcedModel):
    """Саҳифаҳои матнии бахши «Факултет»: таърих, маълумоти умумӣ, ҳадаф ва вазифаҳо ва ғ."""

    class Section(models.TextChoices):
        HISTORY = "history", "Таърихи факултет"
        GENERAL = "general", "Маълумоти умумӣ"
        MISSION = "mission", "Ҳадаф ва вазифаҳо"
        COUNCIL = "council", "Шӯрои олимон"
        INTERNATIONAL = "international", "Ҳамкориҳои байналмилалӣ"
        OTHER = "other", "Дигар"

    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="pages")
    section = models.CharField(max_length=32, choices=Section.choices)
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=255)
    title_ru = models.CharField(max_length=255, blank=True)
    title_en = models.CharField(max_length=255, blank=True)
    body = models.TextField("Матн (тоҷикӣ)", blank=True)
    body_ru = models.TextField(blank=True)
    body_en = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "faculty_pages"
        ordering = ["order", "id"]
        verbose_name = "Саҳифаи факултет"
        verbose_name_plural = "Саҳифаҳои факултет"

    def __str__(self):
        return self.title


class Department(SourcedModel):
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="departments")
    name = models.CharField("Номи кафедра", max_length=255)
    name_ru = models.CharField(max_length=255, blank=True)
    name_en = models.CharField(max_length=255, blank=True)
    slug = models.SlugField(max_length=160, unique=True, allow_unicode=True)
    head = models.ForeignKey("Teacher", verbose_name="Мудири кафедра", null=True, blank=True,
                             on_delete=models.SET_NULL, related_name="headed_departments")
    founded_year = models.PositiveSmallIntegerField("Соли таъсис", null=True, blank=True)
    research_area = models.TextField("Самти илмӣ", blank=True)
    description = models.TextField("Тавсиф / таърих", blank=True)
    programs = models.TextField("Барномаҳои таълимӣ", blank=True)
    room = models.CharField("Ҳуҷра", max_length=64, blank=True)
    phone = models.CharField(max_length=64, blank=True)
    email = models.EmailField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "departments"
        ordering = ["order", "name"]
        verbose_name = "Кафедра"
        verbose_name_plural = "Кафедраҳо"

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            import uuid

            self.slug = slugify(self.name_en or self.name, allow_unicode=True)[:150] or uuid.uuid4().hex[:10]
        super().save(*args, **kwargs)


class Teacher(SourcedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="teacher_profile")
    full_name = models.CharField("Ному насаб (пурра)", max_length=255, blank=True)
    short_name = models.CharField("Ному насаб (мухтасар, чун дар ҷадвал)", max_length=120, unique=True)
    aliases = models.JSONField("Шаклҳои дигари навишт", default=list, blank=True)
    photo = models.ImageField("Акс", upload_to=RandomPath("teachers"), blank=True,
                              validators=[SecureFileValidator("image")])
    academic_degree = models.CharField("Дараҷаи илмӣ", max_length=255, blank=True)
    academic_title = models.CharField("Унвони илмӣ", max_length=120, blank=True)
    position = models.CharField("Вазифа", max_length=255, blank=True)
    title_hint = models.CharField("Унвон аз рӯйи ҷадвали дарсӣ", max_length=120, blank=True)
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="teachers")
    biography = models.TextField("Тарҷумаи ҳол", blank=True)
    research_areas = models.TextField("Самтҳои илмӣ", blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=64, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "teachers"
        ordering = ["short_name"]
        verbose_name = "Омӯзгор"
        verbose_name_plural = "Омӯзгорон"

    def __str__(self):
        return self.full_name or self.short_name

    @property
    def display_name(self):
        return self.full_name or self.short_name


class LeadershipPosition(SourcedModel):
    class Category(models.TextChoices):
        LEADERSHIP = "leadership", "Роҳбарияти факултет"
        DEANERY = "deanery", "Деканат"
        VICE_DEAN = "vice_dean", "Муовинони декан"
        COUNCIL = "council", "Шӯрои олимон"

    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="positions")
    category = models.CharField(max_length=20, choices=Category.choices)
    title = models.CharField("Вазифа", max_length=255)
    person_name = models.CharField("Ному насаб", max_length=255, blank=True)
    teacher = models.ForeignKey(Teacher, null=True, blank=True, on_delete=models.SET_NULL, related_name="positions")
    reception_hours = models.CharField("Соатҳои қабул", max_length=255, blank=True)
    room = models.CharField(max_length=64, blank=True)
    phone = models.CharField(max_length=64, blank=True)
    email = models.EmailField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "leadership_positions"
        ordering = ["category", "order"]
        verbose_name = "Вазифаи роҳбарӣ"
        verbose_name_plural = "Роҳбарият"

    def __str__(self):
        return f"{self.title}: {self.person_name or '—'}"


class Specialty(SourcedModel):
    class Level(models.TextChoices):
        BACHELOR = "bachelor", "Бакалавриат"
        MASTER = "master", "Магистратура"
        PHD = "phd", "Доктор PhD"

    class StudyForm(models.TextChoices):
        FULL_TIME = "full_time", "Рӯзона"
        DISTANCE = "distance", "Фосилавӣ / ғоибона"

    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="specialties")
    code = models.CharField("Рамз", max_length=32, blank=True)
    name = models.CharField("Ном", max_length=255)
    name_ru = models.CharField(max_length=255, blank=True)
    name_en = models.CharField(max_length=255, blank=True)
    level = models.CharField(max_length=16, choices=Level.choices, default=Level.BACHELOR)
    study_form = models.CharField(max_length=16, choices=StudyForm.choices, default=StudyForm.FULL_TIME)
    duration_years = models.PositiveSmallIntegerField(null=True, blank=True)
    description = models.TextField(blank=True)
    curriculum_file = models.FileField("Нақшаи таълимӣ (PDF)", upload_to=RandomPath("curricula"), blank=True,
                                       validators=[SecureFileValidator("pdf")])

    class Meta:
        db_table = "specialties"
        ordering = ["level", "code", "name"]
        verbose_name = "Ихтисос"
        verbose_name_plural = "Ихтисосҳо"

    def __str__(self):
        return f"{self.code} {self.name}".strip()


class News(TimeStampedModel):
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="news")
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="news")
    title = models.CharField(max_length=300)
    summary = models.TextField(blank=True)
    body = models.TextField(blank=True)
    language = models.CharField(max_length=2, default="tg")
    image = models.ImageField(upload_to=RandomPath("news"), blank=True, validators=[SecureFileValidator("image")])
    is_published = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "news"
        ordering = ["-published_at", "-created_at"]
        verbose_name = "Ахбор"
        verbose_name_plural = "Ахбор"

    def __str__(self):
        return self.title


class Event(TimeStampedModel):
    class Kind(models.TextChoices):
        CONFERENCE = "conference", "Конференсия"
        SEMINAR = "seminar", "Семинар"
        OLYMPIAD = "olympiad", "Олимпиада"
        COMPETITION = "competition", "Озмуни илмӣ"
        ROUND_TABLE = "round_table", "Мизи мудаввар"
        OTHER = "other", "Дигар"

    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="events")
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="events")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    location = models.CharField(max_length=255, blank=True)
    registration_url = models.URLField(blank=True)
    materials_url = models.URLField(blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "events"
        ordering = ["-starts_at"]
        verbose_name = "Чорабинӣ"
        verbose_name_plural = "Чорабиниҳо"

    def __str__(self):
        return self.title


class Partnership(SourcedModel):
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="partnerships")
    partner = models.CharField("Шарик", max_length=300)
    country = models.CharField("Кишвар", max_length=120, blank=True)
    agreement = models.CharField("Шартнома / меморандум", max_length=300, blank=True)
    signed_on = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)
    website = models.URLField(blank=True)

    class Meta:
        db_table = "partnerships"
        ordering = ["partner"]
        verbose_name = "Ҳамкории байналмилалӣ"
        verbose_name_plural = "Ҳамкориҳои байналмилалӣ"

    def __str__(self):
        return self.partner
