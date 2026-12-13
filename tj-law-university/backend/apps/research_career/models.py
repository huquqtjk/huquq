from django.conf import settings
from django.db import models

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator


class ResearchPublication(SourcedModel):
    class Kind(models.TextChoices):
        ARTICLE = "article", "Мақолаи илмӣ"
        MONOGRAPH = "monograph", "Монография"
        BOOK = "book", "Китоби илмӣ"
        DISSERTATION = "dissertation", "Диссертатсия"
        ABSTRACT = "abstract", "Автореферат"
        CONFERENCE = "conference", "Маърӯза дар конференсия"
        STUDENT = "student", "Маводи илмии донишҷӯ"

    title = models.CharField(max_length=600)
    kind = models.CharField(max_length=16, choices=Kind.choices, db_index=True)
    authors = models.CharField("Муаллифон", max_length=600)
    author_teachers = models.ManyToManyField("faculty.Teacher", blank=True, related_name="publications")
    author_users = models.ManyToManyField(settings.AUTH_USER_MODEL, blank=True, related_name="publications")
    department = models.ForeignKey("faculty.Department", null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="publications")
    year = models.PositiveSmallIntegerField(null=True, blank=True, db_index=True)
    venue = models.CharField("Маҷалла / маҷмӯа / нашриёт", max_length=500, blank=True)
    url = models.URLField(blank=True)
    doi = models.CharField(max_length=120, blank=True)
    abstract = models.TextField("Аннотатсия", blank=True)
    keywords = models.CharField(max_length=500, blank=True)
    language = models.CharField(max_length=2, default="tg")
    file = models.FileField(upload_to=RandomPath("publications"), blank=True, validators=[SecureFileValidator("pdf")])
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "research_publications"
        ordering = ["-year", "title"]
        verbose_name = "Нашри илмӣ"
        verbose_name_plural = "TJ LAW RESEARCH — нашрияҳо"

    def __str__(self):
        return self.title


class ResearchProject(SourcedModel):
    class Status(models.TextChoices):
        ACTIVE = "active", "Дар ҷараён"
        COMPLETED = "completed", "Анҷомёфта"
        PLANNED = "planned", "Дар нақша"

    title = models.CharField(max_length=500)
    department = models.ForeignKey("faculty.Department", null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="projects")
    lead = models.ForeignKey("faculty.Teacher", null=True, blank=True, on_delete=models.SET_NULL, related_name="led_projects")
    members = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE)
    start_year = models.PositiveSmallIntegerField(null=True, blank=True)
    end_year = models.PositiveSmallIntegerField(null=True, blank=True)
    description = models.TextField(blank=True)
    funding = models.CharField(max_length=300, blank=True)

    class Meta:
        db_table = "research_projects"
        ordering = ["-start_year", "title"]
        verbose_name = "Лоиҳаи таҳқиқотӣ"
        verbose_name_plural = "Лоиҳаҳои таҳқиқотӣ"

    def __str__(self):
        return self.title


class Competition(TimeStampedModel):
    class Kind(models.TextChoices):
        COMPETITION = "competition", "Озмуни илмӣ"
        CALL = "call", "Даъват ба конференсия"
        GRANT = "grant", "Грант / стипендия"
        OLYMPIAD = "olympiad", "Олимпиада"

    kind = models.CharField(max_length=16, choices=Kind.choices)
    title = models.CharField(max_length=400)
    organizer = models.CharField(max_length=300, blank=True)
    deadline = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)
    url = models.URLField(blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "research_competitions"
        ordering = ["deadline"]
        verbose_name = "Озмун / даъват"
        verbose_name_plural = "Озмунҳо ва даъватҳо"

    def __str__(self):
        return self.title


class CareerTrack(SourcedModel):
    class Profession(models.TextChoices):
        JUDGE = "judge", "Судя"
        PROSECUTOR = "prosecutor", "Прокурор"
        ADVOCATE = "advocate", "Адвокат"
        NOTARY = "notary", "Нотариус"
        INVESTIGATOR = "investigator", "Муфаттиш"
        CORPORATE = "corporate", "Ҳуқуқшиноси ташкилот"
        INTERNATIONAL = "international", "Ҳуқуқшиноси байналмилалӣ"

    profession = models.CharField(max_length=16, choices=Profession.choices, unique=True)
    title = models.CharField(max_length=200)
    overview = models.TextField("Моҳияти касб")
    duties = models.TextField("Вазифаҳои асосӣ", blank=True)
    skills = models.TextField("Малакаҳои зарурӣ", blank=True)
    path = models.TextField("Роҳи касбӣ", blank=True)
    legal_basis_note = models.TextField("Асоси ҳуқуқӣ (дар TJ LEGAL DATABASE санҷед)", blank=True)
    related_subjects = models.ManyToManyField("academics.Subject", blank=True, related_name="career_tracks")
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "career_tracks"
        ordering = ["order"]
        verbose_name = "Самти касбӣ"
        verbose_name_plural = "TJ LAW CAREER — касбҳо"

    def __str__(self):
        return self.title


class CareerGuide(SourcedModel):
    class Topic(models.TextChoices):
        INTERNSHIP = "internship", "Роҳнамо барои таҷрибаомӯзӣ"
        RESUME = "resume", "Резюме"
        INTERVIEW = "interview", "Омодагӣ ба мусоҳиба"
        SPEAKING = "speaking", "Малакаҳои суханронӣ"
        DOCUMENTS = "documents", "Таҳияи ҳуҷҷатҳои касбӣ"

    topic = models.CharField(max_length=16, choices=Topic.choices, unique=True)
    title = models.CharField(max_length=200)
    body = models.TextField()
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "career_guides"
        ordering = ["order"]
        verbose_name = "Роҳнамои касбӣ"
        verbose_name_plural = "Роҳнамоҳои касбӣ"

    def __str__(self):
        return self.title


class Opportunity(TimeStampedModel):
    class Kind(models.TextChoices):
        INTERNSHIP = "internship", "Таҷрибаомӯзӣ"
        JOB = "job", "Ҷойи корӣ"
        VOLUNTEER = "volunteer", "Ихтиёрӣ / клиникаи ҳуқуқӣ"

    kind = models.CharField(max_length=12, choices=Kind.choices, db_index=True)
    title = models.CharField(max_length=300)
    organization = models.CharField(max_length=300)
    location = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    requirements = models.TextField(blank=True)
    deadline = models.DateField(null=True, blank=True)
    contact = models.CharField(max_length=300, blank=True)
    url = models.URLField(blank=True)
    is_published = models.BooleanField(default=False)
    posted_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        db_table = "career_opportunities"
        ordering = ["deadline", "-created_at"]
        verbose_name = "Эълон"
        verbose_name_plural = "Ҷойҳои таҷрибаомӯзӣ ва эълонҳои корӣ"

    def __str__(self):
        return self.title
