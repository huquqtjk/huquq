"""National administration dashboard (aggregates only) and super administrator panel
(system operation; no access to medical content)."""
import platform
import shutil
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db import connection, transaction
from django.db.models import Count
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.accounts.models import Device, LoginAttempt, User
from apps.audit import services as audit
from apps.audit.models import AuditLog, SecurityAlert
from apps.health.models import AccessGrant, Appointment, MedicalRecord, Patient, SyncError, SyncOp
from apps.registry.models import DoctorProfile, Institution
from core import policy

from .common import error, int_param, lang_of, normalize_phone, roles

National = roles(policy.NATIONAL_ADMIN, policy.SUPER_ADMIN)
Super = roles(policy.SUPER_ADMIN)
MIN_GROUP = 5  # small counts are suppressed in regional breakdowns to avoid re-identification


@api_view(["GET"])
@permission_classes([National])
def stats(request):
    now = timezone.now()
    d30 = now - timedelta(days=30)
    by_region = list(Patient.objects.values("primary_institution__region").annotate(n=Count("id")))
    activity = list(AuditLog.objects.filter(timestamp__gte=d30, action__in=["auth.login", "card.view", "card.view_own",
                                                                           "record.create"])
                    .annotate(day=TruncDate("timestamp")).values("day", "action").annotate(n=Count("id")).order_by("day"))
    sections = list(MedicalRecord.objects.filter(is_current=True).values("section").annotate(n=Count("id")))
    doctors_active = sum(1 for d in DoctorProfile.objects.select_related("institution") if d.license_valid())
    return Response({
        "citizens_registered": User.objects.filter(role=policy.CITIZEN, phone_verified=True).count(),
        "citizens_verified": User.objects.filter(role=policy.CITIZEN, identity_status="verified").count(),
        "patients_total": Patient.objects.count(),
        "institutions_total": Institution.objects.count(),
        "institutions_active": Institution.objects.filter(is_active=True).count(),
        "doctors_total": DoctorProfile.objects.count(),
        "doctors_active": doctors_active,
        "records_total": MedicalRecord.objects.filter(is_current=True).count(),
        "records_last_30_days": MedicalRecord.objects.filter(created_at__gte=d30).count(),
        "appointments_open": Appointment.objects.filter(status__in=["requested", "confirmed"]).count(),
        "active_sessions": Device.objects.filter(revoked_at__isnull=True, refresh_expires_at__gt=now,
                                                 last_seen_at__gte=now - timedelta(days=1)).count(),
        "emergency_access_30_days": AccessGrant.objects.filter(reason="emergency", created_at__gte=d30).count(),
        "patients_by_region": [{"region": r["primary_institution__region"] or "unknown",
                                "count": r["n"] if r["n"] >= MIN_GROUP else None} for r in by_region],
        "records_by_section": {r["section"]: r["n"] for r in sections},
        "activity_30_days": [{"day": str(a["day"]), "action": a["action"], "count": a["n"]} for a in activity],
        "sync": {"ops_24h": SyncOp.objects.filter(created_at__gte=now - timedelta(days=1)).count(),
                 "conflicts_24h": SyncError.objects.filter(created_at__gte=now - timedelta(days=1), status="conflict").count(),
                 "rejected_24h": SyncError.objects.filter(created_at__gte=now - timedelta(days=1), status="rejected").count()},
        "security_open_alerts": SecurityAlert.objects.filter(resolved_at__isnull=True).count(),
        "generated_at": now.isoformat(),
    })


@api_view(["GET"])
@permission_classes([National])
def system_health(request):
    db_ok, cache_ok = True, True
    try:
        with connection.cursor() as c:
            c.execute("SELECT 1")
    except Exception:  # noqa: BLE001
        db_ok = False
    try:
        cache.set("health", 1, 5)
        cache_ok = cache.get("health") == 1
    except Exception:  # noqa: BLE001
        cache_ok = False
    disk = shutil.disk_usage(settings.MEDIA_ROOT if settings.MEDIA_ROOT.exists() else settings.BASE_DIR)
    return Response({"database": db_ok, "cache": cache_ok, "db_vendor": connection.vendor,
                     "disk_free_gb": round(disk.free / 1e9, 1), "disk_used_pct": round(100 * disk.used / disk.total, 1),
                     "version": settings.APP_VERSION, "python": platform.python_version(),
                     "time": timezone.now().isoformat(), "debug": settings.DEBUG})


def _inst_out(i: Institution, lang="tj"):
    return {"id": i.pk, "name": i.name(lang), "name_tj": i.name_tj, "name_ru": i.name_ru, "name_en": i.name_en,
            "kind": i.kind, "region": i.region, "district": i.district, "address": i.address, "phone": i.phone,
            "license_number": i.license_number, "is_active": i.is_active,
            "accepts_online_appointments": i.accepts_online_appointments,
            "doctors": getattr(i, "n_doctors", None)}


@api_view(["GET", "POST"])
@permission_classes([National])
def institutions(request):
    lang = lang_of(request)
    if request.method == "GET":
        return Response([_inst_out(i, lang) for i in Institution.objects.annotate(n_doctors=Count("doctors"))])
    d = request.data
    missing = [f for f in ("name_tj", "kind", "region", "license_number") if not str(d.get(f, "")).strip()]
    if missing:
        return error("fields_required", fields=missing)
    if Institution.objects.filter(license_number=d["license_number"]).exists():
        return error("license_taken", 409)
    i = Institution.objects.create(**{f: str(d.get(f, "")).strip() for f in (
        "name_tj", "name_ru", "name_en", "kind", "region", "district", "address", "phone", "license_number")})
    audit.log("registry.institution_create", request.user, object_type="institution", object_id=i.pk)
    return Response(_inst_out(i, lang), status=201)


@api_view(["PATCH"])
@permission_classes([National])
def institution_update(request, institution_id):
    i = Institution.objects.filter(pk=institution_id).first()
    if not i:
        return error("not_found", 404)
    for f in ("name_tj", "name_ru", "name_en", "district", "address", "phone"):
        if f in request.data:
            setattr(i, f, str(request.data[f]).strip())
    for f in ("is_active", "accepts_online_appointments"):
        if f in request.data:
            setattr(i, f, bool(request.data[f]))
    i.save()
    audit.log("registry.institution_update", request.user, object_type="institution", object_id=i.pk,
              details={k: str(v) for k, v in request.data.items()})
    return Response(_inst_out(i, lang_of(request)))


@api_view(["GET"])
@permission_classes([National])
def doctors(request):
    qs = DoctorProfile.objects.select_related("user", "institution").order_by("institution__name_tj", "user__last_name")
    return Response([{"id": d.pk, "name": d.user.full_name(), "specialty": d.specialty, "institution": d.institution.name_tj,
                      "license_number": d.license_number, "license_valid": d.license_valid(), "is_active": d.is_active}
                     for d in qs[:int_param(request, "limit", 500, hi=5000)]])


@api_view(["PATCH"])
@permission_classes([National])
def doctor_set_active(request, doctor_id):
    d = DoctorProfile.objects.select_related("user").filter(pk=doctor_id).first()
    if not d:
        return error("not_found", 404)
    d.is_active = bool(request.data.get("is_active"))
    d.save(update_fields=["is_active"])
    if not d.is_active:
        from apps.accounts.services import revoke_all
        revoke_all(d.user, "doctor_suspended")
    audit.log("staff.doctor_set_active", request.user, object_type="doctor", object_id=d.pk,
              details={"is_active": d.is_active})
    return Response({"ok": True})


@api_view(["GET"])
@permission_classes([National])
def security_alerts(request):
    qs = SecurityAlert.objects.all()
    if request.query_params.get("open") == "1":
        qs = qs.filter(resolved_at__isnull=True)
    return Response([{"id": a.pk, "kind": a.kind, "severity": a.severity, "message": a.message, "ip": a.ip,
                      "created_at": a.created_at.isoformat(),
                      "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None}
                     for a in qs[:int_param(request, "limit", 100)]])


@api_view(["POST"])
@permission_classes([National])
def security_alert_resolve(request, alert_id):
    SecurityAlert.objects.filter(pk=alert_id, resolved_at__isnull=True).update(resolved_at=timezone.now(),
                                                                                resolved_by=request.user)
    audit.log("security.alert_resolve", request.user, object_type="alert", object_id=alert_id)
    return Response({"ok": True})


# ------------------------------------------------------------------ super administrator
def _staff_out(u: User):
    return {"id": u.pk, "username": u.username, "role": u.role, "name": u.full_name(), "phone": u.phone,
            "institution": u.institution.name_tj if u.institution else None, "is_active": u.is_active,
            "locked_until": u.locked_until.isoformat() if u.is_locked() else None,
            "last_login": u.last_login.isoformat() if u.last_login else None, "mfa_method": u.mfa_method}


@api_view(["GET", "POST"])
@permission_classes([Super])
def staff_users(request):
    if request.method == "GET":
        qs = User.objects.exclude(role=policy.CITIZEN).select_related("institution").order_by("role", "username")
        return Response([_staff_out(u) for u in qs[:1000]])
    d = request.data
    role = d.get("role")
    if role not in (policy.INSTITUTION_ADMIN, policy.NATIONAL_ADMIN, policy.SUPER_ADMIN):
        return error("role_invalid")  # doctors are created by their institution (license data)
    missing = [f for f in ("username", "password", "phone", "first_name", "last_name") if not str(d.get(f, "")).strip()]
    if role == policy.INSTITUTION_ADMIN and not d.get("institution_id"):
        missing.append("institution_id")
    if missing:
        return error("fields_required", fields=missing)
    if User.objects.filter(username=d["username"].strip()).exists():
        return error("username_taken", 409)
    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError
    try:
        validate_password(d["password"])
    except ValidationError as e:
        return error("password_weak", detail=e.messages)
    u = User.objects.create_user(d["username"].strip(), d["password"], role=role, phone=normalize_phone(d["phone"]),
                                 first_name=d["first_name"].strip(), last_name=d["last_name"].strip(),
                                 institution_id=d.get("institution_id") or None, phone_verified=True)
    audit.log("staff.user_create", request.user, object_type="user", object_id=u.pk, details={"role": role})
    return Response(_staff_out(u), status=201)


@api_view(["PATCH"])
@permission_classes([Super])
def staff_user_update(request, user_id):
    u = User.objects.exclude(role=policy.CITIZEN).filter(pk=user_id).first()
    if not u:
        return error("not_found", 404)
    if u.pk == request.user.pk and request.data.get("is_active") is False:
        return error("cannot_deactivate_self")
    with transaction.atomic():
        if "is_active" in request.data:
            u.is_active = bool(request.data["is_active"])
            if not u.is_active:
                from apps.accounts.services import revoke_all
                revoke_all(u, "deactivated_by_admin")
        if request.data.get("unlock"):
            u.locked_until, u.failed_logins = None, 0
        u.save()
    audit.log("staff.user_update", request.user, object_type="user", object_id=u.pk,
              details={k: str(v) for k, v in request.data.items()})
    return Response(_staff_out(u))


@api_view(["GET"])
@permission_classes([Super])
def audit_list(request):
    """Audit metadata only (who/what/when). Medical content is never in the audit log."""
    qs = AuditLog.objects.all()
    if request.query_params.get("action"):
        qs = qs.filter(action__startswith=request.query_params["action"])
    if request.query_params.get("actor_id"):
        qs = qs.filter(actor_id=request.query_params["actor_id"])
    rows = qs[:int_param(request, "limit", 200, hi=2000)]
    return Response([{"seq": r.seq, "at": r.timestamp.isoformat(), "actor": r.actor_name, "role": r.actor_role,
                      "action": r.action, "object": f"{r.object_type}:{r.object_id}" if r.object_type else "",
                      "patient_ref": r.patient_id, "ip": r.ip, "hash": r.hash[:16]} for r in rows])


@api_view(["GET"])
@permission_classes([Super])
def audit_verify(request):
    report = audit.verify()
    audit.log("audit.verify", request.user, details={"ok": report.ok, "checked": report.checked})
    if not report.ok:
        audit.alert("audit_chain_broken", f"Audit chain broken at seq {report.broken_at_seq}: {report.reason}", "critical")
    return Response({"ok": report.ok, "checked": report.checked, "broken_at_seq": report.broken_at_seq,
                     "reason": report.reason})


@api_view(["GET"])
@permission_classes([Super])
def security_overview(request):
    now = timezone.now()
    day = now - timedelta(days=1)
    return Response({
        "failed_logins_24h": LoginAttempt.objects.filter(success=False, created_at__gte=day).count(),
        "successful_logins_24h": LoginAttempt.objects.filter(success=True, created_at__gte=day).count(),
        "locked_accounts": User.objects.filter(locked_until__gt=now).count(),
        "active_devices": Device.objects.filter(revoked_at__isnull=True, refresh_expires_at__gt=now).count(),
        "open_alerts": SecurityAlert.objects.filter(resolved_at__isnull=True).count(),
        "settings": {"debug": settings.DEBUG, "https_redirect": settings.SECURE_SSL_REDIRECT,
                     "hsts_seconds": settings.SECURE_HSTS_SECONDS, "password_hasher": settings.PASSWORD_HASHERS[0].rsplit(".", 1)[-1],
                     "access_token_minutes": int(settings.ACCESS_TOKEN_TTL.total_seconds() // 60),
                     "otp_exposed_for_testing": settings.DEV_EXPOSE_OTP, "sms_backend": settings.SMS_BACKEND,
                     "field_keys_configured": bool(settings.FIELD_ENCRYPTION_KEYS),
                     "storage": "s3" if getattr(settings, "STORAGES", {}).get("default", {}).get("BACKEND", "").endswith("S3Storage") else "filesystem"},
    })
