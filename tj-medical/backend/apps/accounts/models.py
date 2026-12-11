import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from core import policy

ROLE_CHOICES = [(r, r) for r in policy.ROLES]
IDENTITY_STATUS = [("none", "none"), ("pending", "pending"), ("verified", "verified"), ("rejected", "rejected")]


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, username, password=None, **extra):
        if not username:
            raise ValueError("username is required")
        user = self.model(username=username, **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, username, password=None, **extra):
        extra.update(role=policy.SUPER_ADMIN, is_staff=True, is_superuser=True, phone_verified=True)
        return self.create_user(username, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """One account = one role. A doctor who is also a patient has two separate accounts with
    separate passwords (citizen account: phone number; staff account: login name)."""
    username = models.CharField(max_length=64, unique=True)
    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default=policy.CITIZEN, db_index=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    first_name = models.CharField(max_length=80, blank=True)
    last_name = models.CharField(max_length=80, blank=True)
    patronymic = models.CharField(max_length=80, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    sex = models.CharField(max_length=6, blank=True)
    language = models.CharField(max_length=2, default="tj")
    institution = models.ForeignKey("registry.Institution", null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="staff", help_text="Institution admin: own institution. "
                                    "Citizen: where they will verify identity.")
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False, help_text="Django operations console access")
    phone_verified = models.BooleanField(default=False)
    identity_status = models.CharField(max_length=10, choices=IDENTITY_STATUS, default="none")
    mfa_method = models.CharField(max_length=5, default="sms")
    totp_secret_enc = models.TextField(blank=True)
    failed_logins = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    password_changed_at = models.DateTimeField(null=True, blank=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()
    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = []

    def full_name(self) -> str:
        return " ".join(x for x in (self.last_name, self.first_name, self.patronymic) if x) or self.username

    def is_locked(self) -> bool:
        return bool(self.locked_until and self.locked_until > timezone.now())

    def phone_hint(self) -> str:
        p = self.phone or ""
        return (p[:4] + " •• ••• " + p[-4:-2] + " " + p[-2:]) if len(p) >= 8 else "••••"

    def __str__(self):
        return f"{self.username} ({self.role})"


class OtpChallenge(models.Model):
    PURPOSES = [("register", "register"), ("login", "login"), ("reset", "reset"), ("step_up", "step_up")]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE, related_name="otp_challenges")
    purpose = models.CharField(max_length=10, choices=PURPOSES)
    method = models.CharField(max_length=5, default="sms")
    code_hash = models.CharField(max_length=64, blank=True)
    attempts = models.PositiveIntegerField(default=0)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    device_name = models.CharField(max_length=120, blank=True)
    platform = models.CharField(max_length=20, blank=True)
    client = models.CharField(max_length=10, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    def usable(self) -> bool:
        from django.conf import settings
        return self.consumed_at is None and self.expires_at > timezone.now() and self.attempts < settings.OTP_MAX_ATTEMPTS


class Device(models.Model):
    """A signed-in session on one device. Revoking it signs that device out at once."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="devices")
    name = models.CharField(max_length=120, blank=True)
    platform = models.CharField(max_length=20, blank=True)  # ios, android, web, windows, macos
    refresh_hash = models.CharField(max_length=64, db_index=True)
    previous_refresh_hash = models.CharField(max_length=64, blank=True, db_index=True)
    refresh_expires_at = models.DateTimeField()
    created_at = models.DateTimeField(default=timezone.now)
    last_seen_at = models.DateTimeField(default=timezone.now)
    last_ip = models.GenericIPAddressField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoke_reason = models.CharField(max_length=60, blank=True)

    class Meta:
        ordering = ["-last_seen_at"]

    @property
    def active(self) -> bool:
        return self.revoked_at is None and self.refresh_expires_at > timezone.now()


class LoginAttempt(models.Model):
    username = models.CharField(max_length=64, db_index=True)
    ip = models.GenericIPAddressField(null=True, blank=True, db_index=True)
    success = models.BooleanField(default=False)
    stage = models.CharField(max_length=10, default="password")
    created_at = models.DateTimeField(default=timezone.now, db_index=True)


class Consent(models.Model):
    KINDS = [("data_processing", "data_processing"), ("photo", "photo"), ("public_emergency", "public_emergency")]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="consents")
    kind = models.CharField(max_length=20, choices=KINDS)
    version = models.CharField(max_length=20)
    accepted_at = models.DateTimeField(default=timezone.now)
    withdrawn_at = models.DateTimeField(null=True, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ["-accepted_at"]
