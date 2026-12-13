from django.conf import settings
from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("Санаи сохтан", auto_now_add=True)
    updated_at = models.DateTimeField("Санаи тағйир", auto_now=True)

    class Meta:
        abstract = True


class DataOrigin(models.TextChoices):
    OFFICIAL = "official", "Аз манбаи расмӣ"
    VERIFIED = "verified", "Аз ҷониби маъмур тасдиқшуда"
    PENDING = "pending", "Интизори маълумоти расмӣ"
    DEMO = "demo", "Маълумоти намоишӣ (Demo)"


class SourcedModel(TimeStampedModel):
    """Ҳар маълумот манбаъ ва ҳолати тасдиқи худро дорад.

    Маълумоти DEMO ҳеҷ гоҳ ҳамчун воқеӣ нишон дода намешавад (интерфейс нишонаи
    махсус мегузорад ва бо филтри `origin` ҷудо карда мешавад).
    """

    origin = models.CharField("Манбаи маълумот", max_length=16, choices=DataOrigin.choices,
                              default=DataOrigin.PENDING, db_index=True)
    source_title = models.CharField("Номи манбаъ", max_length=500, blank=True)
    source_url = models.URLField("Истинод ба манбаъ", max_length=1000, blank=True)
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, verbose_name="Тасдиқкунанда", null=True, blank=True,
                                    on_delete=models.SET_NULL, related_name="+")
    verified_at = models.DateTimeField("Санаи тасдиқ", null=True, blank=True)

    class Meta:
        abstract = True


class AuditLog(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                             related_name="audit_logs")
    action = models.CharField(max_length=64, db_index=True)
    method = models.CharField(max_length=10, blank=True)
    path = models.CharField(max_length=500, blank=True)
    status_code = models.PositiveSmallIntegerField(null=True, blank=True)
    object_type = models.CharField(max_length=100, blank=True)
    object_id = models.CharField(max_length=64, blank=True)
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "audit_logs"
        ordering = ["-created_at"]
        verbose_name = "Сабти аудит"
        verbose_name_plural = "Сабтҳои аудит"

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.action} {self.path}"


class Notification(TimeStampedModel):
    class Kind(models.TextChoices):
        LESSON = "lesson", "Дарс"
        EXAM = "exam", "Имтиҳон"
        ASSIGNMENT = "assignment", "Супориш"
        SCHEDULE = "schedule", "Тағйири ҷадвал"
        NEWS = "news", "Ахбор"
        SYSTEM = "system", "Системавӣ"

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.SYSTEM)
    title = models.CharField(max_length=255)
    body = models.TextField(blank=True)
    link = models.CharField(max_length=500, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    send_at = models.DateTimeField(null=True, blank=True, help_text="Агар холӣ бошад, фавран")

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]
        verbose_name = "Огоҳинома"
        verbose_name_plural = "Огоҳиномаҳо"

    def __str__(self):
        return self.title


class SiteSetting(TimeStampedModel):
    key = models.CharField(max_length=100, unique=True)
    value = models.JSONField(default=dict, blank=True)
    is_public = models.BooleanField(default=False)

    class Meta:
        db_table = "site_settings"
        verbose_name = "Танзим"
        verbose_name_plural = "Танзимот"

    def __str__(self):
        return self.key
