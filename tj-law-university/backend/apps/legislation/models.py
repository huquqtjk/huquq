from django.db import models

from apps.core.models import SourcedModel, TimeStampedModel
from apps.core.validators import RandomPath, SecureFileValidator


class Legislation(SourcedModel):
    class Kind(models.TextChoices):
        CONSTITUTION = "constitution", "Конститутсия"
        CODE = "code", "Кодекс"
        CONSTITUTIONAL_LAW = "constitutional_law", "Қонуни конститутсионӣ"
        LAW = "law", "Қонун"
        DECREE = "decree", "Фармон / қарор"
        INTERNATIONAL = "international", "Санади байналмилалӣ"

    class Status(models.TextChoices):
        IN_FORCE = "in_force", "Амалкунанда"
        AMENDED = "amended", "Амалкунанда (бо тағйирот)"
        REPEALED = "repealed", "Бекоршуда"
        NOT_IN_FORCE = "not_in_force", "Ҳанӯз эътибор пайдо накардааст"

    class Branch(models.TextChoices):
        CONSTITUTIONAL = "constitutional", "Конститутсионӣ"
        CRIMINAL = "criminal", "Ҷиноятӣ"
        CRIMINAL_PROCEDURE = "criminal_procedure", "Мурофиаи ҷиноятӣ"
        CIVIL = "civil", "Гражданӣ"
        CIVIL_PROCEDURE = "civil_procedure", "Мурофиаи гражданӣ"
        ADMINISTRATIVE = "administrative", "Маъмурӣ"
        LABOR = "labor", "Меҳнатӣ"
        FAMILY = "family", "Оилавӣ"
        TAX = "tax", "Андоз"
        CUSTOMS = "customs", "Гумрук"
        LAND = "land", "Замин"
        JUDICIARY = "judiciary", "Судӣ ва ҳифзи ҳуқуқ"
        HUMAN_RIGHTS = "human_rights", "Ҳуқуқи инсон"
        INTERNATIONAL = "international", "Байналмилалӣ"
        OTHER = "other", "Дигар"

    title = models.CharField("Номи санад", max_length=500)
    short_title = models.CharField("Номи мухтасар", max_length=120, blank=True)
    title_ru = models.CharField(max_length=500, blank=True)
    kind = models.CharField(max_length=24, choices=Kind.choices, db_index=True)
    branch = models.CharField(max_length=24, choices=Branch.choices, default=Branch.OTHER, db_index=True)
    number = models.CharField("Рақам", max_length=64, blank=True)
    adopted_on = models.DateField("Санаи қабул", null=True, blank=True)
    effective_on = models.DateField("Санаи эътибор пайдо кардан", null=True, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.IN_FORCE, db_index=True)
    repealed_on = models.DateField(null=True, blank=True)
    replaced_by = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="replaces")
    issuing_body = models.CharField("Мақоми қабулкунанда", max_length=255, blank=True)
    official_publication = models.CharField("Нашри расмӣ", max_length=500, blank=True,
                                            help_text="Масалан: Ахбори Маҷлиси Олии ҶТ, сол, №, мод.")
    language = models.CharField(max_length=2, default="tg")
    pdf = models.FileField("Нусхаи PDF", upload_to=RandomPath("legislation"), blank=True,
                           validators=[SecureFileValidator("pdf")])
    full_text = models.TextField("Матни пурра", blank=True)
    text_revision_date = models.DateField("Санаи таҳрири матни ҷорӣ", null=True, blank=True)
    is_text_loaded = models.BooleanField("Матн бор карда шудааст", default=False, db_index=True)
    order = models.PositiveSmallIntegerField(default=100)

    class Meta:
        db_table = "legislation"
        ordering = ["order", "title"]
        verbose_name = "Санади меъёрии ҳуқуқӣ"
        verbose_name_plural = "TJ LEGAL DATABASE"

    def __str__(self):
        return self.title

    @property
    def is_active(self):
        return self.status in (self.Status.IN_FORCE, self.Status.AMENDED)


class LegalArticle(TimeStampedModel):
    legislation = models.ForeignKey(Legislation, on_delete=models.CASCADE, related_name="articles")
    number = models.CharField("Рақами модда", max_length=32)
    sort_key = models.PositiveIntegerField(default=0, db_index=True)
    title = models.CharField("Номи модда", max_length=500, blank=True)
    part = models.CharField("Қисм / фасл", max_length=300, blank=True)
    chapter = models.CharField("Боб", max_length=300, blank=True)
    text = models.TextField()
    text_folded = models.TextField(blank=True)
    is_repealed = models.BooleanField("Модда хориҷ шудааст", default=False)
    revision_date = models.DateField("Санаи таҳрир", null=True, blank=True)

    class Meta:
        db_table = "legal_articles"
        ordering = ["legislation", "sort_key", "id"]
        unique_together = [("legislation", "number")]
        verbose_name = "Модда"
        verbose_name_plural = "Моддаҳо"

    def __str__(self):
        return f"{self.legislation.short_title or self.legislation.title}, моддаи {self.number}"


class Amendment(TimeStampedModel):
    legislation = models.ForeignKey(Legislation, on_delete=models.CASCADE, related_name="amendments")
    amending_act = models.CharField("Санади тағйирдиҳанда", max_length=500)
    act_number = models.CharField(max_length=64, blank=True)
    act_date = models.DateField(null=True, blank=True)
    effective_on = models.DateField(null=True, blank=True)
    affected_articles = models.CharField("Моддаҳои тағйирёфта", max_length=1000, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        db_table = "legislation_amendments"
        ordering = ["legislation", "act_date"]
        verbose_name = "Тағйиру илова"
        verbose_name_plural = "Тағйироту иловаҳо"

    def __str__(self):
        return self.amending_act


class ArticleRevision(TimeStampedModel):
    article = models.ForeignKey(LegalArticle, on_delete=models.CASCADE, related_name="revisions")
    amendment = models.ForeignKey(Amendment, null=True, blank=True, on_delete=models.SET_NULL)
    text = models.TextField()
    valid_from = models.DateField(null=True, blank=True)
    valid_to = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "legal_article_revisions"
        ordering = ["article", "-valid_from"]
        verbose_name = "Таҳрири модда"
        verbose_name_plural = "Таърихи таҳрирҳо"
