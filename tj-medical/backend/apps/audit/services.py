from django.db import transaction
from django.utils import timezone

from core import audit_chain

from .models import AuditHead, AuditLog, SecurityAlert
from .middleware import current_request


def _client(request):
    if request is None:
        return None, ""
    ip = request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR")
    return ip, (request.META.get("HTTP_USER_AGENT") or "")[:300]


def log(action: str, actor=None, *, object_type: str = "", object_id="", patient_id=None, details=None,
        request=None) -> AuditLog:
    request = request or current_request()
    if actor is None and request is not None and getattr(request, "user", None) is not None \
            and getattr(request.user, "is_authenticated", False):
        actor = request.user
    ip, ua = _client(request)
    now = timezone.now()
    with transaction.atomic():
        head, _ = AuditHead.objects.select_for_update().get_or_create(
            pk=1, defaults={"last_seq": 0, "last_hash": audit_chain.GENESIS})
        entry = {
            "seq": head.last_seq + 1, "timestamp": now.isoformat(),
            "actor_id": actor.pk if actor else None, "actor_role": getattr(actor, "role", "") if actor else "system",
            "action": action, "object_type": object_type, "object_id": str(object_id or ""),
            "patient_id": patient_id, "ip": ip, "details": details or {},
        }
        h = audit_chain.compute_hash(head.last_hash, entry)
        row = AuditLog(seq=entry["seq"], timestamp=now, timestamp_iso=entry["timestamp"],
                       actor_id=entry["actor_id"], actor_role=entry["actor_role"],
                       actor_name=actor.full_name() if actor else "system", action=action,
                       object_type=object_type, object_id=entry["object_id"], patient_id=patient_id, ip=ip,
                       user_agent=ua, details=entry["details"], prev_hash=head.last_hash, hash=h)
        row.save()
        head.last_seq, head.last_hash = entry["seq"], h
        head.save(update_fields=["last_seq", "last_hash"])
    return row


def verify(batch: int = 5000) -> audit_chain.ChainReport:
    prev, checked, last_seq = audit_chain.GENESIS, 0, 0
    while True:
        rows = list(AuditLog.objects.filter(seq__gt=last_seq).order_by("seq")[:batch])
        if not rows:
            return audit_chain.ChainReport(True, checked)
        if rows[0].seq != last_seq + 1:
            return audit_chain.ChainReport(False, checked, rows[0].seq, "sequence gap (entry deleted)")
        report = audit_chain.verify_chain([r.chain_dict() for r in rows], start_prev=prev)
        if not report.ok:
            return audit_chain.ChainReport(False, checked + report.checked, report.broken_at_seq, report.reason)
        checked += len(rows)
        prev, last_seq = rows[-1].hash, rows[-1].seq


def alert(kind: str, message: str, severity: str = "warning", user=None, ip=None, details=None):
    return SecurityAlert.objects.create(kind=kind, message=message[:300], severity=severity, user=user, ip=ip,
                                        details=details or {})
