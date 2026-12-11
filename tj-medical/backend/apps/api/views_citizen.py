"""Citizen ("Patient app") endpoints: own card, emergency card, sharing and access control,
reminders, appointments, notifications, exports."""
import hashlib
import json
import secrets
from datetime import timedelta

from django.conf import settings
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import Consent
from apps.audit import services as audit
from apps.audit.models import AuditLog
from apps.health import services as hs
from apps.health.models import AccessGrant, Appointment, Notification, Reminder, ShareToken
from apps.registry.models import DoctorProfile, Institution
from core import fhir, policy
from core.pdf_card import build_card_pdf

from .common import error, int_param, lang_of, roles

Citizen = roles(policy.CITIZEN)


def _patient_or_error(request):
    p = getattr(request.user, "patient", None)
    if p is None or request.user.identity_status != "verified":
        return None, error("identity_not_verified", 403, identity_status=request.user.identity_status)
    return p, None


# ------------------------------------------------------------------ card
@api_view(["GET"])
@permission_classes([Citizen])
def card(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    decision = hs.decide(request.user, p)
    audit.log("card.view_own", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk)
    return Response(hs.card_out(p, decision, lang_of(request)))


@api_view(["GET"])
@permission_classes([Citizen])
def emergency_card(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    return Response(hs.emergency_out(p, lang_of(request)))


@api_view(["PATCH"])
@permission_classes([Citizen])
def profile(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    fields = ("address", "email", "emergency_contact_name", "emergency_contact_phone")
    for f in fields:
        if f in request.data:
            setattr(p, f, str(request.data[f]).strip()[:300])
    if "public_emergency_enabled" in request.data:
        enabled = request.data["public_emergency_enabled"] is True
        p.public_emergency_enabled = enabled
        if enabled:
            Consent.objects.create(user=request.user, kind="public_emergency", version="2026-01")
        else:
            Consent.objects.filter(user=request.user, kind="public_emergency", withdrawn_at__isnull=True) \
                .update(withdrawn_at=timezone.now())
    p.save()
    audit.log("patient.profile_update", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk,
              details={"fields": [f for f in request.data if f in fields or f == "public_emergency_enabled"]})
    return Response(hs.patient_out(p, lang_of(request)))


@api_view(["GET"])
@permission_classes([Citizen])
def card_pdf(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    lang = lang_of(request)
    recs = [hs.record_out(r, lang) for r in hs.current_records(p)]
    pdf = build_card_pdf(hs.patient_out(p, lang), recs, lang=lang,
                         generated_at=timezone.localtime().strftime("%Y-%m-%d %H:%M"),
                         institution_name=p.primary_institution.name(lang) if p.primary_institution else "")
    audit.log("card.export_pdf", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk)
    resp = HttpResponse(pdf, content_type="application/pdf")
    resp["Content-Disposition"] = f'attachment; filename="TJ-MEDICAL-{p.card_number}.pdf"'
    return resp


@api_view(["GET"])
@permission_classes([Citizen])
def card_fhir(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    recs = [hs.record_out(r) for r in hs.current_records(p)]
    audit.log("card.export_fhir", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk)
    return Response(fhir.card_bundle(hs.patient_out(p), recs), content_type="application/fhir+json")


@api_view(["GET"])
@permission_classes([Citizen])
def backup(request):
    """Personal data backup / portability: every version of every record, grants, reminders."""
    p, err = _patient_or_error(request)
    if err:
        return err
    data = {
        "format": "tjmedical-backup/1", "exported_at": timezone.now().isoformat(),
        "patient": hs.patient_out(p),
        "records_all_versions": [hs.record_out(r) for r in p.records.select_related("author", "institution")
                                 .order_by("group_id", "version")],
        "grants": [_grant_out(g) for g in p.grants.select_related("grantee_user", "grantee_institution")],
        "reminders": [{"id": str(r.id), **r.as_sync_data()} for r in p.reminders.filter(deleted=False)],
        "fhir": fhir.card_bundle(hs.patient_out(p), [hs.record_out(r) for r in hs.current_records(p)]),
    }
    audit.log("card.export_backup", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk)
    resp = HttpResponse(json.dumps(data, ensure_ascii=False, indent=1), content_type="application/json")
    resp["Content-Disposition"] = f'attachment; filename="TJ-MEDICAL-backup-{p.card_number}.json"'
    return resp


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def record_history(request, group_id):
    from apps.health.models import MedicalRecord
    versions = list(MedicalRecord.objects.filter(group_id=group_id).select_related("author", "institution", "patient")
                    .order_by("version"))
    if not versions:
        return error("not_found", 404)
    patient = versions[0].patient
    decision = hs.decide(request.user, patient)
    if not decision.allowed or versions[0].section not in decision.sections:
        audit.log("record.history_denied", request.user, object_type="record", object_id=group_id,
                  patient_id=patient.pk, details={"reason": decision.reason})
        return error("forbidden", 403)
    audit.log("record.history", request.user, object_type="record", object_id=group_id, patient_id=patient.pk)
    return Response([hs.record_out(v, lang_of(request)) for v in versions])


# ------------------------------------------------------------------ access control
def _grant_out(g: AccessGrant) -> dict:
    who = None
    if g.grantee_user_id:
        u = g.grantee_user
        doc = getattr(u, "doctor", None)
        who = {"type": "doctor", "id": u.pk, "name": u.full_name(),
               "specialty": doc.specialty if doc else "", "institution": doc.institution.name_tj if doc else ""}
    elif g.grantee_institution_id:
        who = {"type": "institution", "id": g.grantee_institution_id, "name": g.grantee_institution.name_tj}
    return {"id": g.pk, "reason": g.reason, "grantee": who, "sections": g.sections, "can_write": g.can_write,
            "starts_at": g.starts_at.isoformat(), "expires_at": g.expires_at.isoformat() if g.expires_at else None,
            "revoked_at": g.revoked_at.isoformat() if g.revoked_at else None, "live": g.live(),
            "justification": g.justification if g.reason == "emergency" else "",
            "created_at": g.created_at.isoformat()}


@api_view(["GET", "POST"])
@permission_classes([Citizen])
def access(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    if request.method == "GET":
        rows = p.grants.select_related("grantee_user__doctor__institution", "grantee_institution")[:200]
        return Response([_grant_out(g) for g in rows])
    doctor = DoctorProfile.objects.select_related("user").filter(user_id=request.data.get("doctor_user_id")).first()
    if not doctor or not doctor.license_valid():
        return error("doctor_not_found", 404)
    try:
        hours = float(request.data.get("hours", 72))
        g = policy.new_consent_grant(p.pk, doctor.user_id, timezone.now(), hours,
                                     tuple(request.data.get("sections") or ()) or None,
                                     can_write_=request.data.get("can_write", True) is not False)
    except (ValueError, TypeError) as e:
        return error("grant_invalid", detail=str(e))
    row = AccessGrant.objects.create(patient=p, grantee_user_id=doctor.user_id, reason="consent",
                                     sections=list(g.sections) if g.sections else None, can_write=g.can_write,
                                     starts_at=g.starts_at, expires_at=g.expires_at, created_by=request.user)
    audit.log("access.grant", request.user, object_type="grant", object_id=row.pk, patient_id=p.pk,
              details={"doctor": doctor.user_id, "hours": hours})
    Notification.objects.create(user=doctor.user, kind="access.granted", title="access_granted",
                                body=p.full_name(), data={"patient_id": p.pk})
    return Response(_grant_out(row), status=201)


@api_view(["POST"])
@permission_classes([Citizen])
def access_revoke(request, grant_id):
    p, err = _patient_or_error(request)
    if err:
        return err
    g = p.grants.filter(pk=grant_id).first()
    if not g:
        return error("not_found", 404)
    if g.revoked_at is None:
        g.revoked_at, g.revoked_by = timezone.now(), request.user
        g.save(update_fields=["revoked_at", "revoked_by"])
        audit.log("access.revoke", request.user, object_type="grant", object_id=g.pk, patient_id=p.pk)
    return Response(_grant_out(g))


@api_view(["GET"])
@permission_classes([Citizen])
def access_requests(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    rows = p.access_requests.select_related("doctor__doctor__institution").order_by("-created_at")[:100]
    return Response([{"id": r.pk, "status": r.status, "reason": r.reason, "hours": r.hours,
                      "created_at": r.created_at.isoformat(),
                      "doctor": {"id": r.doctor_id, "name": r.doctor.full_name(),
                                 "specialty": r.doctor.doctor.specialty if hasattr(r.doctor, "doctor") else "",
                                 "institution": r.doctor.doctor.institution.name_tj if hasattr(r.doctor, "doctor") else ""}}
                     for r in rows])


@api_view(["POST"])
@permission_classes([Citizen])
def access_request_decide(request, request_id):
    p, err = _patient_or_error(request)
    if err:
        return err
    r = p.access_requests.filter(pk=request_id, status="pending").first()
    if not r:
        return error("not_found", 404)
    approve = request.data.get("approve") is True
    r.status, r.decided_at = ("approved" if approve else "denied"), timezone.now()
    r.save(update_fields=["status", "decided_at"])
    if approve:
        g = policy.new_consent_grant(p.pk, r.doctor_id, timezone.now(), r.hours)
        AccessGrant.objects.create(patient=p, grantee_user_id=r.doctor_id, reason="consent", starts_at=g.starts_at,
                                   expires_at=g.expires_at, created_by=request.user)
    Notification.objects.create(user_id=r.doctor_id, kind="access.request_decided",
                                title="access_approved" if approve else "access_denied", body=p.full_name(),
                                data={"patient_id": p.pk})
    audit.log("access.request_" + r.status, request.user, object_type="access_request", object_id=r.pk, patient_id=p.pk)
    return Response({"ok": True, "status": r.status})


@api_view(["POST"])
@permission_classes([Citizen])
def share_token(request):
    """Create a short-lived QR token. purpose=doctor_access: a signed-in doctor who scans it gets
    a temporary grant. purpose=emergency_view: medical staff can open the emergency card."""
    p, err = _patient_or_error(request)
    if err:
        return err
    purpose = request.data.get("purpose", "doctor_access")
    if purpose not in ("doctor_access", "emergency_view"):
        return error("purpose_invalid")
    hours = max(1, min(int(request.data.get("hours", 24) or 24), 24 * 30))
    raw = secrets.token_urlsafe(24)
    t = ShareToken.objects.create(patient=p, token_hash=hashlib.sha256(raw.encode()).hexdigest(), purpose=purpose,
                                  grant_hours=hours, sections=request.data.get("sections") or None,
                                  expires_at=timezone.now() + timedelta(minutes=settings.SHARE_TOKEN_MINUTES))
    audit.log("share_token.create", request.user, object_type="share_token", object_id=t.pk, patient_id=p.pk,
              details={"purpose": purpose})
    return Response({"token": raw, "url": f"{settings.PUBLIC_BASE_URL}/qr/{raw}", "purpose": purpose,
                     "expires_at": t.expires_at.isoformat()}, status=201)


@api_view(["GET"])
@permission_classes([Citizen])
def access_log(request):
    """Who opened my card, when and on what basis (transparency for the patient)."""
    p, err = _patient_or_error(request)
    if err:
        return err
    rows = AuditLog.objects.filter(patient_id=p.pk).exclude(actor_id=request.user.pk)[:int_param(request, "limit", 100)]
    return Response([{"at": r.timestamp.isoformat(), "actor": r.actor_name, "role": r.actor_role, "action": r.action,
                      "reason": (r.details or {}).get("reason", "")} for r in rows])


# ------------------------------------------------------------------ reminders
def _reminder_out(r: Reminder):
    return {"id": str(r.id), "version": r.version, "updated_at": r.updated_at.isoformat(), **r.as_sync_data()}


@api_view(["GET", "POST"])
@permission_classes([Citizen])
def reminders(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    if request.method == "GET":
        return Response([_reminder_out(r) for r in p.reminders.filter(deleted=False).order_by("kind", "title")])
    d = request.data
    if not str(d.get("title", "")).strip():
        return error("fields_required", fields=["title"])
    r = Reminder.objects.create(patient=p, kind=d.get("kind") if d.get("kind") in dict(Reminder.KINDS) else "other",
                                title=str(d["title"]).strip()[:200], times=[str(t)[:5] for t in (d.get("times") or [])][:6],
                                start_date=d.get("start_date") or timezone.localdate(), end_date=d.get("end_date") or None)
    r.refresh_from_db()
    return Response(_reminder_out(r), status=201)


@api_view(["PATCH", "DELETE"])
@permission_classes([Citizen])
def reminder_detail(request, reminder_id):
    p, err = _patient_or_error(request)
    if err:
        return err
    r = p.reminders.filter(pk=reminder_id, deleted=False).first()
    if not r:
        return error("not_found", 404)
    if request.method == "DELETE":
        r.deleted, r.version = True, r.version + 1
        r.save()
        return Response(status=204)
    for f in ("title", "active", "end_date"):
        if f in request.data:
            setattr(r, f, request.data[f])
    if "times" in request.data:
        r.times = [str(t)[:5] for t in request.data["times"]][:6]
    r.version += 1
    r.save()
    return Response(_reminder_out(r))


# ------------------------------------------------------------------ appointments
def appointment_out(a: Appointment, lang="tj"):
    return {"id": str(a.id), "status": a.status, "preferred_date": str(a.preferred_date),
            "preferred_time": a.preferred_time, "reason": a.reason, "specialty": a.specialty,
            "institution": {"id": a.institution_id, "name": a.institution.name(lang)},
            "doctor": {"id": a.doctor_id, "name": a.doctor.full_name()} if a.doctor_id else None,
            "patient": {"id": a.patient_id, "name": a.patient.full_name(), "card_number": a.patient.card_number},
            "created_at": a.created_at.isoformat(), "version": a.version}


@api_view(["GET", "POST"])
@permission_classes([Citizen])
def appointments(request):
    p, err = _patient_or_error(request)
    if err:
        return err
    lang = lang_of(request)
    if request.method == "GET":
        rows = p.appointments.select_related("institution", "doctor", "patient").order_by("-preferred_date")[:100]
        return Response([appointment_out(a, lang) for a in rows])
    d = request.data
    inst = Institution.objects.filter(pk=d.get("institution_id"), is_active=True, accepts_online_appointments=True).first()
    if not inst or not d.get("preferred_date") or not str(d.get("reason", "")).strip():
        return error("fields_required", fields=["institution_id", "preferred_date", "reason"])
    a = Appointment.objects.create(patient=p, institution=inst, preferred_date=d["preferred_date"],
                                   preferred_time=str(d.get("preferred_time", ""))[:5],
                                   specialty=str(d.get("specialty", ""))[:120], reason=str(d["reason"])[:300])
    a = Appointment.objects.select_related("institution", "doctor", "patient").get(pk=a.pk)
    audit.log("appointment.request", request.user, object_type="appointment", object_id=a.pk, patient_id=p.pk)
    return Response(appointment_out(a, lang), status=201)


@api_view(["POST"])
@permission_classes([Citizen])
def appointment_cancel(request, appointment_id):
    p, err = _patient_or_error(request)
    if err:
        return err
    a = p.appointments.filter(pk=appointment_id, status__in=["requested", "confirmed"]).first()
    if not a:
        return error("not_found", 404)
    a.status, a.version = "cancelled", a.version + 1
    a.save(update_fields=["status", "version", "updated_at"])
    return Response({"ok": True})


# ------------------------------------------------------------------ directories (for choosing whom to share with)
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def institutions(request):
    q, region = request.query_params.get("q", "").strip(), request.query_params.get("region", "")
    qs = Institution.objects.filter(is_active=True)
    if q:
        qs = qs.filter(Q(name_tj__icontains=q) | Q(name_ru__icontains=q) | Q(name_en__icontains=q) | Q(district__icontains=q))
    if region:
        qs = qs.filter(region=region)
    lang = lang_of(request)
    return Response([{"id": i.pk, "name": i.name(lang), "kind": i.kind, "region": i.region, "district": i.district,
                      "address": i.address, "phone": i.phone, "accepts_online_appointments": i.accepts_online_appointments}
                     for i in qs[:int_param(request, "limit", 100)]])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def doctors_directory(request):
    q = request.query_params.get("q", "").strip()
    qs = DoctorProfile.objects.select_related("user", "institution").filter(is_active=True, license_verified=True,
                                                                           user__is_active=True)
    if q:
        qs = qs.filter(Q(user__last_name__icontains=q) | Q(user__first_name__icontains=q) | Q(specialty__icontains=q)
                       | Q(institution__name_tj__icontains=q))
    if request.query_params.get("institution_id"):
        qs = qs.filter(institution_id=request.query_params["institution_id"])
    lang = lang_of(request)
    return Response([{"user_id": d.user_id, "name": d.user.full_name(), "specialty": d.specialty,
                      "institution": {"id": d.institution_id, "name": d.institution.name(lang)}}
                     for d in qs[:50] if d.license_valid()])


# ------------------------------------------------------------------ notifications (all roles)
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def notifications(request):
    rows = request.user.notifications.all()[:int_param(request, "limit", 50)]
    return Response([{"id": n.pk, "kind": n.kind, "title": n.title, "body": n.body, "data": n.data,
                      "created_at": n.created_at.isoformat(), "read": n.read_at is not None} for n in rows])


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def notification_read(request, notification_id):
    request.user.notifications.filter(pk=notification_id, read_at__isnull=True).update(read_at=timezone.now())
    return Response({"ok": True})


@api_view(["GET"])
@permission_classes([Citizen])
def consents(request):
    return Response([{"id": c.pk, "kind": c.kind, "version": c.version, "accepted_at": c.accepted_at.isoformat(),
                      "withdrawn_at": c.withdrawn_at.isoformat() if c.withdrawn_at else None}
                     for c in request.user.consents.all()])


