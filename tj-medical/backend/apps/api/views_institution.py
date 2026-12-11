"""Medical institution dashboard: staff, identity verification desk, appointments, emergency-access
review. Institution admins see demographics needed for identity checks, never medical content."""
from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.accounts.models import User
from apps.accounts.services import blind_key, field_cipher
from apps.audit import services as audit
from apps.health.models import AccessGrant, Appointment, MedicalRecord, Notification, Patient
from apps.registry.models import DoctorProfile
from core import crypto, policy

from .common import error, lang_of, normalize_phone, roles
from .views_citizen import appointment_out

InstAdmin = roles(policy.INSTITUTION_ADMIN)


def _inst(request):
    return request.user.institution


@api_view(["GET"])
@permission_classes([InstAdmin])
def overview(request):
    inst = _inst(request)
    week = timezone.now() - timedelta(days=7)
    return Response({
        "institution": {"id": inst.pk, "name": inst.name(lang_of(request)), "region": inst.region, "kind": inst.kind},
        "doctors_total": inst.doctors.count(),
        "doctors_active": sum(1 for d in inst.doctors.select_related("institution") if d.license_valid()),
        "patients_registered": inst.patients.count(),
        "identity_queue": User.objects.filter(role=policy.CITIZEN, identity_status="pending", institution=inst).count(),
        "appointments_open": inst.appointments.filter(status__in=["requested", "confirmed"]).count(),
        "records_last_7_days": MedicalRecord.objects.filter(institution=inst, created_at__gte=week).count(),
        "emergency_to_review": AccessGrant.objects.filter(reason="emergency", reviewed_at__isnull=True,
                                                          grantee_user__doctor__institution=inst).count(),
    })


def _doctor_out(d: DoctorProfile):
    return {"id": d.pk, "user_id": d.user_id, "name": d.user.full_name(), "username": d.user.username,
            "phone": d.user.phone, "specialty": d.specialty, "license_number": d.license_number,
            "license_verified": d.license_verified, "license_expires": str(d.license_expires) if d.license_expires else None,
            "is_active": d.is_active and d.user.is_active, "license_valid": d.license_valid()}


@api_view(["GET", "POST"])
@permission_classes([InstAdmin])
def doctors(request):
    inst = _inst(request)
    if request.method == "GET":
        return Response([_doctor_out(d) for d in inst.doctors.select_related("user", "institution").order_by("user__last_name")])
    d = request.data
    need = ("username", "phone", "first_name", "last_name", "specialty", "license_number", "password")
    missing = [f for f in need if not str(d.get(f, "")).strip()]
    if missing:
        return error("fields_required", fields=missing)
    if User.objects.filter(username=d["username"].strip()).exists():
        return error("username_taken", 409)
    if DoctorProfile.objects.filter(license_number=d["license_number"].strip()).exists():
        return error("license_taken", 409)
    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError
    try:
        validate_password(d["password"])
    except ValidationError as e:
        return error("password_weak", detail=e.messages)
    with transaction.atomic():
        u = User.objects.create_user(d["username"].strip(), d["password"], role=policy.DOCTOR,
                                     phone=normalize_phone(d["phone"]), first_name=d["first_name"].strip(),
                                     last_name=d["last_name"].strip(), patronymic=str(d.get("patronymic", "")).strip(),
                                     institution=inst, phone_verified=True)
        prof = DoctorProfile.objects.create(user=u, institution=inst, specialty=d["specialty"].strip(),
                                            license_number=d["license_number"].strip(),
                                            license_verified=bool(d.get("license_verified")),
                                            license_expires=d.get("license_expires") or None)
    audit.log("staff.doctor_create", request.user, object_type="doctor", object_id=prof.pk)
    prof.refresh_from_db()
    return Response(_doctor_out(prof), status=201)


@api_view(["PATCH"])
@permission_classes([InstAdmin])
def doctor_update(request, doctor_id):
    prof = _inst(request).doctors.select_related("user", "institution").filter(pk=doctor_id).first()
    if not prof:
        return error("not_found", 404)
    for f in ("license_verified", "is_active"):
        if f in request.data:
            setattr(prof, f, bool(request.data[f]))
    if "license_expires" in request.data:
        prof.license_expires = request.data["license_expires"] or None
    if "specialty" in request.data:
        prof.specialty = str(request.data["specialty"])[:120]
    prof.save()
    if "is_active" in request.data and not prof.is_active:
        from apps.accounts.services import revoke_all
        revoke_all(prof.user, "doctor_deactivated")
    audit.log("staff.doctor_update", request.user, object_type="doctor", object_id=prof.pk,
              details={k: str(v) for k, v in request.data.items()})
    prof.refresh_from_db()
    return Response(_doctor_out(prof))


# ------------------------------------------------------------------ identity verification desk
@api_view(["GET"])
@permission_classes([InstAdmin])
def identity_queue(request):
    inst = _inst(request)
    rows = User.objects.filter(role=policy.CITIZEN, identity_status="pending").filter(
        Q(institution=inst) | Q(institution__isnull=True)).order_by("date_joined")[:200]
    return Response([{"user_id": u.pk, "name": u.full_name(), "phone": u.phone, "birth_date": str(u.birth_date),
                      "sex": u.sex, "registered_at": u.date_joined.isoformat()} for u in rows])


@api_view(["POST"])
@permission_classes([InstAdmin])
def verify_identity(request, user_id):
    """Registrar checked the passport in person. Creates (or links) the patient card."""
    inst = _inst(request)
    u = User.objects.filter(pk=user_id, role=policy.CITIZEN, identity_status="pending").first()
    if not u:
        return error("not_found", 404)
    d = request.data
    if d.get("approve") is False:
        u.identity_status = "rejected"
        u.save(update_fields=["identity_status"])
        audit.log("identity.reject", request.user, object_type="user", object_id=u.pk,
                  details={"note": str(d.get("note", ""))[:200]})
        return Response({"status": "rejected"})
    doc_type = str(d.get("document_type", "passport"))[:30]
    if not str(d.get("document_number", "")).strip():
        return error("fields_required", fields=["document_number"])
    national_id = str(d.get("national_id", "")).strip()
    with transaction.atomic():
        p = None
        if national_id:
            p = Patient.objects.filter(national_id_index=crypto.blind_index(national_id, blind_key()),
                                       user__isnull=True).first()
        if p is None:
            p = Patient.objects.create(first_name=u.first_name, last_name=u.last_name, patronymic=u.patronymic,
                                       birth_date=u.birth_date, sex=u.sex or "male", phone=u.phone, email=u.email,
                                       address=str(d.get("address", ""))[:300], primary_institution=inst,
                                       blood_type=str(d.get("blood_type", ""))[:12])
        p.user = u
        if national_id:
            p.national_id_enc = field_cipher().encrypt(national_id, aad=f"patient:{p.pk}")
            p.national_id_index = crypto.blind_index(national_id, blind_key())
        p.identity_verified_at, p.identity_verified_by = timezone.now(), request.user
        p.verification_method = f"in_person:{doc_type}:…{str(d['document_number'])[-4:]}"
        p.photo_consent = u.consents.filter(kind="photo", withdrawn_at__isnull=True).exists()
        p.save()
        u.identity_status = "verified"
        u.save(update_fields=["identity_status"])
        AccessGrant.objects.get_or_create(patient=p, grantee_institution=inst, reason="treating",
                                          defaults={"created_by": request.user, "can_write": True})
    Notification.objects.create(user=u, kind="identity.verified", title="identity_verified", body=p.card_number)
    audit.log("identity.verify", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk,
              details={"method": p.verification_method})
    return Response({"status": "verified", "patient_id": p.pk, "card_number": p.card_number})


# ------------------------------------------------------------------ appointments
@api_view(["GET"])
@permission_classes([InstAdmin])
def appointments(request):
    rows = _inst(request).appointments.select_related("institution", "doctor", "patient").order_by("-preferred_date")[:200]
    return Response([appointment_out(a, lang_of(request)) for a in rows])


@api_view(["PATCH"])
@permission_classes([InstAdmin])
def appointment_update(request, appointment_id):
    a = _inst(request).appointments.filter(pk=appointment_id).first()
    if not a:
        return error("not_found", 404)
    status = request.data.get("status")
    if status not in ("confirmed", "cancelled", "completed"):
        return error("status_invalid")
    if request.data.get("doctor_user_id"):
        prof = _inst(request).doctors.filter(user_id=request.data["doctor_user_id"]).first()
        if not prof:
            return error("doctor_not_found", 404)
        a.doctor = prof.user
    if request.data.get("preferred_date"):
        a.preferred_date = request.data["preferred_date"]
    if request.data.get("preferred_time"):
        a.preferred_time = str(request.data["preferred_time"])[:5]
    a.status, a.version = status, a.version + 1
    if status == "confirmed":
        a.confirmed_at = timezone.now()
    a.save()
    if a.patient.user_id:
        Notification.objects.create(user_id=a.patient.user_id, kind=f"appointment.{status}", title=f"appointment_{status}",
                                    body=f"{a.preferred_date} {a.preferred_time}", data={"appointment_id": str(a.pk)})
    a = Appointment.objects.select_related("institution", "doctor", "patient").get(pk=a.pk)
    return Response(appointment_out(a, lang_of(request)))


# ------------------------------------------------------------------ emergency access review
@api_view(["GET"])
@permission_classes([InstAdmin])
def emergency_reviews(request):
    rows = AccessGrant.objects.filter(reason="emergency", grantee_user__doctor__institution=_inst(request)) \
        .select_related("grantee_user", "patient").order_by("reviewed_at", "-created_at")[:200]
    return Response([{"id": g.pk, "doctor": g.grantee_user.full_name(), "patient_card": g.patient.card_number,
                      "justification": g.justification, "created_at": g.created_at.isoformat(),
                      "expires_at": g.expires_at.isoformat() if g.expires_at else None,
                      "reviewed_at": g.reviewed_at.isoformat() if g.reviewed_at else None,
                      "review_outcome": g.review_outcome} for g in rows])


@api_view(["POST"])
@permission_classes([InstAdmin])
def emergency_review(request, grant_id):
    g = AccessGrant.objects.filter(pk=grant_id, reason="emergency",
                                   grantee_user__doctor__institution=_inst(request)).first()
    if not g:
        return error("not_found", 404)
    outcome = request.data.get("outcome")
    if outcome not in ("justified", "unjustified"):
        return error("outcome_invalid")
    g.reviewed_at, g.reviewed_by, g.review_outcome = timezone.now(), request.user, outcome
    g.save(update_fields=["reviewed_at", "reviewed_by", "review_outcome"])
    if outcome == "unjustified":
        audit.alert("emergency_unjustified", f"Emergency access #{g.pk} judged unjustified", "critical",
                    user=g.grantee_user)
    audit.log("access.emergency_review", request.user, object_type="grant", object_id=g.pk, patient_id=g.patient_id,
              details={"outcome": outcome})
    return Response({"ok": True})


