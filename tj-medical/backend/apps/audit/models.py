from django.conf import settings
from django.db import models
from django.utils import timezone


class AuditLog(models.Model):
    """Append-only, hash-chained log of every access to medical data and every privileged action."""
    seq = models.BigIntegerField(unique=True)
    timestamp = models.DateTimeField(default=timezone.now, db_index=True)
    timestamp_iso = models.CharField(max_length=40)
    actor_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    actor_role = models.CharField(max_length=24, blank=True)
    actor_name = models.CharField(max_length=200, blank=True)
    action = models.CharField(max_length=60, db_index=True)
    object_type = models.CharField(max_length=40, blank=True)
    object_id = models.CharField(max_length=64, blank=True)
    patient_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    ip = models.CharField(max_length=45, null=True, blank=True)  # exact string: it is part of the hash
    user_agent = models.CharField(max_length=300, blank=True)
    details = models.JSONField(default=dict)
    prev_hash = models.CharField(max_length=64)
    hash = models.CharField(max_length=64)

    class Meta:
        ordering = ["-seq"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise RuntimeError("audit log is append-only")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RuntimeError("audit log is append-only")

    def chain_dict(self) -> dict:
        return {"seq": self.seq, "timestamp": self.timestamp_iso, "actor_id": self.actor_id,
                "actor_role": self.actor_role, "action": self.action, "object_type": self.object_type,
                "object_id": self.object_id, "patient_id": self.patient_id, "ip": self.ip,
                "details": self.details, "prev_hash": self.prev_hash, "hash": self.hash}


class AuditHead(models.Model):
    """Single row, locked while appending, so the chain stays linear under concurrency."""
    last_seq = models.BigIntegerField(default=0)
    last_hash = models.CharField(max_length=64)


class SecurityAlert(models.Model):
    SEVERITY = [("info", "info"), ("warning", "warning"), ("critical", "critical")]
    kind = models.CharField(max_length=40, db_index=True)
    severity = models.CharField(max_length=10, choices=SEVERITY, default="warning")
    message = models.CharField(max_length=300)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    ip = models.GenericIPAddressField(null=True, blank=True)
    details = models.JSONField(default=dict)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="+")

    class Meta:
        ordering = ["-created_at"]
