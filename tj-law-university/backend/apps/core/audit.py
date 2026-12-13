from .models import AuditLog


def client_ip(request):
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if xff:
        return xff.split(",")[0].strip()[:45]
    return request.META.get("REMOTE_ADDR")


def audit(request, action, obj=None, **details):
    """Сабти ҳодисаи муҳим (воридшавӣ, тағйири нақш, нашр ва ғ.)."""
    user = getattr(request, "user", None) if request is not None else None
    if user is not None and not user.is_authenticated:
        user = None
    try:
        AuditLog.objects.create(
            user=user,
            action=action,
            method=getattr(request, "method", "") or "",
            path=(getattr(request, "path", "") or "")[:500],
            object_type=obj.__class__.__name__ if obj is not None else "",
            object_id=str(getattr(obj, "pk", "") or "") if obj is not None else "",
            details=details,
            ip_address=client_ip(request) if request is not None else None,
            user_agent=(request.META.get("HTTP_USER_AGENT", "")[:500] if request is not None else ""),
        )
    except Exception:  # noqa: BLE001 — аудит набояд амали асосиро вайрон кунад
        import logging

        logging.getLogger(__name__).exception("Audit log write failed")
