import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from core import card_number, policy
from core.sections import SECTIONS

User = settings.AUTH_USER_MODEL
SECTION_CHOICES = [(s, s) for s in SECTIONS]


class Patient(models.Model):
    user = models.OneToOneField(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="patient")
    card_number = models.CharField(max_length=15, unique=True, default=card_number.generate)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    patronymic = models.CharField(max_length=80, blank=True)
    birth_date = models.DateField()
    sex = models.CharField(max_length=6, choices=[("male", "male"), ("female", "female")])
    address = models.CharField(max_length=300, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    national_id_enc = models.TextField(blank=True, help_text="AES-256-GCM encrypted; only with a legal basis")
    national_id_index = models.CharField(max_length=64, blank=True, db_index=True)
    photo_key = models.CharField(max_length=200, blank=True)
    photo_wrapped_key = models.TextField(blank=True)
    photo_consent = models.BooleanField(default=False)
    blood_type = models.CharField(max_length=12, blank=True)
    emergency_contact_name = models.CharField(max_length=120, blank=True)
    emergency_contact_phone = models.CharField(max_length=20, blank=True)
    primary_institution = models.ForeignKey("registry.Institution", null=True, blank=True,
                                            on_delete=models.SET_NULL, related_name="patients")
    identity_verified_at = models.DateTimeField(null=True, blank=True)
    identity_verified_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL,
                                             related_name="verified_patients")
    verification_method = models.CharField(max_length=40, blank=True)
    public_emergency_enabled = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["last_name", "first_name", "birth_date"])]

    def full_name(self):
        return " ".join(x for x in (self.last_name, self.first_name, self.patronymic) if x)

    def __str__(self):
        return f"{self.card_number}"


class AppendOnlyError(RuntimeError):
    pass


class MedicalRecord(models.Model):
    """One version of one card entry. Rows are never edited or deleted (append-only);
    the only permitted change is clearing ``is_current`` when a newer version is written.
    PostgreSQL triggers (``manage.py harden_db``) enforce the same at database level."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    group_id = models.UUIDField(default=uuid.uuid4, db_index=True)
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="records")
    section = models.CharField(max_length=20, choices=SECTION_CHOICES)
    version = models.PositiveIntegerField(default=1)
    is_current = models.BooleanField(default=True, db_index=True)
    status = models.CharField(max_length=20, default="final")
    code = models.CharField(max_length=20, blank=True)
    code_system = models.CharField(max_length=20, blank=True)
    display = models.CharField(max_length=300, blank=True)
    effective_date = models.DateField(null=True, blank=True)
    data = models.JSONField(default=dict)
    author = models.ForeignKey(User, on_delete=models.PROTECT, related_name="authored_records")
    institution = models.ForeignKey("registry.Institution", null=True, blank=True, on_delete=models.PROTECT)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    change_reason = models.TextField(blank=True)
    signature = models.JSONField(default=dict)
    client_op_id = models.CharField(max_length=64, blank=True, db_index=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["group_id", "version"], name="record_group_version_uniq")]
        indexes = [models.Index(fields=["patient", "section", "is_current"])]
        ordering = ["-effective_date", "-created_at"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            if list(kwargs.get("update_fields") or []) != ["is_current"] or self.is_current:
                raise AppendOnlyError("medical records are append-only; write a new version instead")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise AppendOnlyError("medical records cannot be deleted; mark them entered-in-error")

    def signed_payload(self) -> dict:
        return {"group_id": str(self.group_id), "version": self.version, "patient": self.patient_id,
                "section": self.section, "status": self.status, "code": self.code, "data": self.data,
                "author": self.author_id, "institution": self.institution_id,
                "created_at": self.created_at.isoformat()}


class Attachment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="attachments")
    record_group_id = models.UUIDField(null=True, blank=True, db_index=True)
    uploaded_by = models.ForeignKey(User, on_delete=models.PROTECT)
    filename = models.CharField(max_length=200)
    mime = models.CharField(max_length=80)
    size = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)
    storage_key = models.CharField(max_length=200)
    wrapped_key = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)


class AccessGrant(models.Model):
    REASONS = [(r, r) for r in policy.GRANT_REASONS]
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="grants")
    grantee_user = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE, related_name="grants_received")
    grantee_institution = models.ForeignKey("registry.Institution", null=True, blank=True, on_delete=models.CASCADE)
    reason = models.CharField(max_length=12, choices=REASONS)
    sections = models.JSONField(null=True, blank=True)
    can_write = models.BooleanField(default=True)
    starts_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="+")
    justification = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    review_outcome = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]

    def to_policy(self) -> policy.Grant:
        return policy.Grant(patient_id=self.patient_id, reason=self.reason, starts_at=self.starts_at,
                            expires_at=self.expires_at, grantee_user_id=self.grantee_user_id,
                            grantee_institution_id=self.grantee_institution_id,
                            sections=tuple(self.sections) if self.sections else None,
                            can_write=self.can_write, revoked_at=self.revoked_at, id=self.id)

    def live(self) -> bool:
        return self.to_policy().live(timezone.now())


class AccessRequest(models.Model):
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="access_requests")
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="access_requests")
    reason = models.CharField(max_length=300)
    hours = models.PositiveIntegerField(default=72)
    status = models.CharField(max_length=10, default="pending")  # pending, approved, denied
    created_at = models.DateTimeField(default=timezone.now)
    decided_at = models.DateTimeField(null=True, blank=True)


class ShareToken(models.Model):
    """Behind a QR code. The QR holds only a random token in a URL, never medical data."""
    PURPOSES = [("doctor_access", "doctor_access"), ("emergency_view", "emergency_view")]
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="share_tokens")
    token_hash = models.CharField(max_length=64, unique=True)
    purpose = models.CharField(max_length=20, choices=PURPOSES)
    grant_hours = models.PositiveIntegerField(default=24)
    sections = models.JSONField(null=True, blank=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    used_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now)


class Reminder(models.Model):
    KINDS = [("medication", "medication"), ("vaccination", "vaccination"), ("appointment", "appointment"),
             ("other", "other")]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="reminders")
    kind = models.CharField(max_length=12, choices=KINDS)
    title = models.CharField(max_length=200)
    times = models.JSONField(default=list)
    start_date = models.DateField(default=timezone.localdate)
    end_date = models.DateField(null=True, blank=True)
    active = models.BooleanField(default=True)
    source_record_group = models.UUIDField(null=True, blank=True)
    version = models.PositiveIntegerField(default=1)
    deleted = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    def as_sync_data(self) -> dict:
        return {"kind": self.kind, "title": self.title, "times": self.times, "start_date": str(self.start_date),
                "end_date": str(self.end_date) if self.end_date else None, "active": self.active}


class Appointment(models.Model):
    STATUS = [("requested", "requested"), ("confirmed", "confirmed"), ("cancelled", "cancelled"),
              ("completed", "completed")]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="appointments")
    institution = models.ForeignKey("registry.Institution", on_delete=models.PROTECT, related_name="appointments")
    doctor = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="appointments")
    specialty = models.CharField(max_length=120, blank=True)
    preferred_date = models.DateField()
    preferred_time = models.CharField(max_length=5, blank=True)
    reason = models.CharField(max_length=300)
    status = models.CharField(max_length=10, choices=STATUS, default="requested")
    confirmed_at = models.DateTimeField(null=True, blank=True)
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)


class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=30)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    data = models.JSONField(default=dict)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class SyncOp(models.Model):
    """Remembers applied offline operations so client retries are idempotent."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sync_ops")
    client_op_id = models.CharField(max_length=64)
    entity = models.CharField(max_length=30)
    status = models.CharField(max_length=10)
    result = models.JSONField(default=dict)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "client_op_id"], name="syncop_user_op_uniq")]


class SyncError(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sync_errors")
    client_op_id = models.CharField(max_length=64)
    entity = models.CharField(max_length=30)
    status = models.CharField(max_length=10)
    reason = models.CharField(max_length=300)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
