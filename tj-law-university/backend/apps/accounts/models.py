from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone

from apps.core import roles as R
from apps.core.validators import RandomPath, SecureFileValidator


class User(AbstractUser):
    class Language(models.TextChoices):
        TG = "tg", "Тоҷикӣ"
        RU = "ru", "Русский"
        EN = "en", "English"

    email = models.EmailField("Почтаи электронӣ", unique=True)
    middle_name = models.CharField("Номи падар", max_length=150, blank=True)
    role = models.CharField("Нақш", max_length=32, choices=R.ROLE_CHOICES, default=R.GUEST, db_index=True)
    phone = models.CharField("Телефон", max_length=32, blank=True)
    preferred_language = models.CharField("Забони интерфейс", max_length=2, choices=Language.choices,
                                          default=Language.TG)
    avatar = models.ImageField("Акс", upload_to=RandomPath("avatars"), blank=True,
                               validators=[SecureFileValidator("image")])
    # Аутентификатсияи дуомила (TOTP)
    totp_secret = models.CharField(max_length=64, blank=True)
    totp_enabled = models.BooleanField("2FA фаъол", default=False)
    # Ҳифз аз интихоби парол
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    password_changed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "users"
        verbose_name = "Корбар"
        verbose_name_plural = "Корбарон"
        ordering = ["last_name", "first_name"]

    def __str__(self):
        return self.full_name or self.username

    @property
    def full_name(self):
        return " ".join(p for p in [self.last_name, self.first_name, self.middle_name] if p)

    @property
    def is_locked(self):
        return bool(self.locked_until and self.locked_until > timezone.now())

    def set_password(self, raw_password):
        super().set_password(raw_password)
        self.password_changed_at = timezone.now()

    def save(self, *args, **kwargs):
        if self.is_superuser:
            self.role = R.SUPER_ADMIN
        # Дастрасӣ ба django-admin танҳо барои маъмурон
        self.is_staff = self.is_superuser or self.role in (R.SUPER_ADMIN, R.FACULTY_ADMIN, R.LIBRARIAN)
        super().save(*args, **kwargs)
