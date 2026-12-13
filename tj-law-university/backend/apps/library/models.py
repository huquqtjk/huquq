from django.conf import settings
from django.db import models

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator


class License(models.TextChoices):
    PUBLIC_DOMAIN = "public_domain", "Мулки умум / санади расмӣ"
    FACULTY = "faculty", "Нашри факултет (бо иҷозати муаллиф)"
    PERMISSION = "permission", "Бо иҷозатномаи хаттии соҳиби ҳуқуқ"
    OPEN = "open", "Иҷозатномаи кушод (CC ва ғ.)"
    RESTRICTED = "restricted", "Маҳдуд: танҳо хондан дар платформа"
    METADATA_ONLY = "metadata_only", "Танҳо маълумоти библиографӣ (файл паҳн намешавад)"


class Book(SourcedModel):
    class Category(models.TextChoices):
        TEXTBOOK = "textbook", "Китоби дарсӣ"
        MANUAL = "manual", "Дастури таълимӣ"
        MONOGRAPH = "monograph", "Монография"
        ARTICLE = "article", "Мақолаи илмӣ"
        DISSERTATION = "dissertation", "Диссертатсия"
        ABSTRACT = "abstract", "Автореферат"
        PROBLEMS = "problems", "Маҷмӯаи масъалаҳо"
        DICTIONARY = "dictionary", "Луғати ҳуқуқӣ"
        CODE = "code", "Кодекс"
        LAW = "law", "Қонун"
        INTERNATIONAL = "international", "Санади байналмилалӣ"
        HISTORICAL = "historical", "Маводи таърихӣ"
        LANGUAGE = "language", "Китоби забономӯзӣ"

    title = models.CharField("Номи китоб", max_length=500)
    authors = models.CharField("Муаллиф(он)", max_length=500, blank=True)
    author_teachers = models.ManyToManyField("faculty.Teacher", blank=True, related_name="books")
    category = models.CharField(max_length=20, choices=Category.choices, db_index=True)
    year = models.PositiveSmallIntegerField("Соли нашр", null=True, blank=True)
    publisher = models.CharField("Нашриёт", max_length=255, blank=True)
    city = models.CharField(max_length=120, blank=True)
    language = models.CharField("Забон", max_length=2, default="tg",
                                choices=[("tg", "Тоҷикӣ"), ("ru", "Русӣ"), ("en", "Англисӣ"), ("de", "Олмонӣ"),
                                         ("ar", "Арабӣ"), ("fa", "Форсӣ")])
    department = models.ForeignKey("faculty.Department", null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="books")
    subjects = models.ManyToManyField("academics.Subject", blank=True, related_name="books")
    pages = models.PositiveIntegerField("Шумораи саҳифаҳо", null=True, blank=True)
    isbn = models.CharField(max_length=32, blank=True)
    description = models.TextField("Тавсиф", blank=True)
    cover = models.ImageField(upload_to=RandomPath("covers"), blank=True, validators=[SecureFileValidator("image")])
    file = models.FileField("Файли PDF", upload_to=RandomPath("books"), blank=True,
                            validators=[SecureFileValidator("pdf")])
    license = models.CharField(max_length=20, choices=License.choices, default=License.METADATA_ONLY)
    permission_note = models.TextField("Асоси иҷозат (рақам ва санаи иҷозатнома)", blank=True)
    allow_download = models.BooleanField("Зеркашӣ иҷозат аст", default=False)
    is_published = models.BooleanField(default=False, db_index=True)
    text_extracted = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="uploaded_books")

    class Meta:
        db_table = "books"
        ordering = ["-year", "title"]
        verbose_name = "Китоб"
        verbose_name_plural = "Китобхонаи электронӣ"
        indexes = [models.Index(fields=["category", "language"])]

    def __str__(self):
        return self.title

    @property
    def can_distribute_file(self):
        return bool(self.file) and self.license != License.METADATA_ONLY


class BookPage(models.Model):
    """Матни саҳифаҳо барои ҷустуҷӯ дар дохили китоб ва барои ёвари AI."""

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="page_texts")
    number = models.PositiveIntegerField()
    text = models.TextField(blank=True)
    text_folded = models.TextField(blank=True)

    class Meta:
        db_table = "book_pages"
        unique_together = [("book", "number")]
        ordering = ["book", "number"]


class ReadingProgress(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reading_progress")
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="progress")
    last_page = models.PositiveIntegerField(default=1)
    total_seconds = models.PositiveIntegerField(default=0)
    finished = models.BooleanField(default=False)

    class Meta:
        db_table = "reading_progress"
        unique_together = [("user", "book")]


class Bookmark(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookmarks")
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="bookmarks")
    page = models.PositiveIntegerField()
    label = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "bookmarks"
        ordering = ["page"]
        unique_together = [("user", "book", "page")]


class BookNote(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="book_notes")
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="notes")
    page = models.PositiveIntegerField()
    quote = models.TextField(blank=True)
    note = models.TextField()

    class Meta:
        db_table = "book_notes"
        ordering = ["page", "created_at"]


class AudioBook(SourcedModel):
    class Kind(models.TextChoices):
        LECTURE = "lecture", "Аудиолексия"
        AUDIOBOOK = "audiobook", "Аудиокитоб"
        CODE_COMMENTARY = "code_commentary", "Шарҳи кодекс"
        ARTICLE_COMMENTARY = "article_commentary", "Шарҳи моддаи қонун"
        LANGUAGE = "language", "Дарси забон"
        INTERVIEW = "interview", "Мусоҳибаи ҳуқуқшинос"
        SPEECH = "speech", "Суханронии илмӣ"
        CONFERENCE = "conference", "Сабти конференсия"
        PODCAST = "podcast", "Подкасти ҳуқуқӣ"
        HISTORY = "history", "Маводи таърихии факултет"

    class Status(models.TextChoices):
        PLANNED = "planned", "Дар нақшаи сабт (файл нест)"
        DRAFT = "draft", "Сабт шуд, интизори санҷиш"
        PUBLISHED = "published", "Нашршуда"

    title = models.CharField(max_length=400)
    kind = models.CharField(max_length=24, choices=Kind.choices, db_index=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PLANNED, db_index=True)
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="audio")
    language_course = models.ForeignKey("languages.LanguageCourse", null=True, blank=True, on_delete=models.SET_NULL,
                                        related_name="audio")
    legal_article = models.ForeignKey("legislation.LegalArticle", null=True, blank=True, on_delete=models.SET_NULL,
                                      related_name="audio")
    speaker = models.CharField("Гӯянда / муаллиф", max_length=255, blank=True)
    language = models.CharField(max_length=2, default="tg")
    description = models.TextField(blank=True)
    file = models.FileField(upload_to=RandomPath("audio"), blank=True, validators=[SecureFileValidator("audio")])
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    transcript = models.JSONField("Матни ҳамзамон", default=list, blank=True,
                                  help_text='[{"start": 0.0, "end": 4.2, "text": "..."}]')
    license = models.CharField(max_length=20, choices=License.choices, default=License.FACULTY)
    allow_download = models.BooleanField(default=False)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="recorded_audio")

    class Meta:
        db_table = "audio_books"
        ordering = ["-created_at"]
        verbose_name = "Аудио"
        verbose_name_plural = "Китобхонаи аудиоӣ"

    def __str__(self):
        return self.title


class AudioProgress(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="audio_progress")
    audio = models.ForeignKey(AudioBook, on_delete=models.CASCADE, related_name="progress")
    position_seconds = models.FloatField(default=0)
    playback_rate = models.FloatField(default=1.0)
    is_favorite = models.BooleanField(default=False)
    listened_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "audio_progress"
        unique_together = [("user", "audio")]


class AudioMarker(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="audio_markers")
    audio = models.ForeignKey(AudioBook, on_delete=models.CASCADE, related_name="markers")
    position_seconds = models.FloatField()
    label = models.CharField(max_length=255)

    class Meta:
        db_table = "audio_markers"
        ordering = ["position_seconds"]


class Video(SourcedModel):
    title = models.CharField(max_length=400)
    subject = models.ForeignKey("academics.Subject", null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="videos")
    description = models.TextField(blank=True)
    file = models.FileField(upload_to=RandomPath("video"), blank=True, validators=[SecureFileValidator("video")])
    subtitles = models.FileField(upload_to=RandomPath("subtitles"), blank=True,
                                 validators=[SecureFileValidator("subtitle")])
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    speaker = models.CharField(max_length=255, blank=True)
    license = models.CharField(max_length=20, choices=License.choices, default=License.FACULTY)
    is_published = models.BooleanField(default=False)

    class Meta:
        db_table = "videos"
        ordering = ["-created_at"]
        verbose_name = "Видео"
        verbose_name_plural = "Видеоҳо"

    def __str__(self):
        return self.title
