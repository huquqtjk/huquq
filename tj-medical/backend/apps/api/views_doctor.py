"""Doctor application endpoints. Every card access is checked by core.policy and audited,
including refusals."""
import hashlib
from datetime import date

from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.audit import services as audit
from apps.health import services as hs
from apps.health.models import AccessGrant, AccessRequest, Attachment, MedicalRecord, Notification, Patient, ShareToken
from apps.registry.models import Icd10Code
from core import card_number, policy
from core.sections import SECTIONS

from .common import EmergencyThrottle, SearchThrottle, error, lang_of, roles
from .views_citizen import appointment_out

Doctor = roles(policy.DOCTOR)


def _licensed(request):
    actor = hs.actor_for(request.user)
    if not actor.license_valid:
        return error("license_not_valid", 403)
    return None


def _brief(p: Patient, lang="tj") -> dict:
    return {"id": p.pk, "name": p.full_name(), "birth_date": p.birth_date.isoformat(), "sex": p.sex,
            "card_number": p.card_number, "card_masked": card_number.mask(p.card_number)}


@api_view(["GET"])
@permission_classes([Doctor])
def my_patients(request):
    now = timezone.now()
    me = request.user
    inst_id = getattr(getattr(me, "doctor", None), "institution_id", None)
    grants = AccessGrant.objects.filter(Q(grantee_user=me) | Q(grantee_institution_id=inst_id, grantee_user__isnull=True),
                                        revoked_at__isnull=True, starts_at__lte=now) \
        .filter(Q(expires_at__isnull=True) | Q(expires_at__gt=now)).select_related("patient")
    seen, out = set(), []
    for g in grants.order_by("-created_at"):
        if g.patient_id in seen:
            continue
        seen.add(g.patient_id)
        out.append({**_brief(g.patient), "grant": {"reason": g.reason,
                                                   "expires_at": g.expires_at.isoformat() if g.expires_at else None}})
    return Response(out)


@api_view(["GET"])
@permission_classes([Doctor])
@throttle_classes([SearchThrottle])
def search(request):
    """Find a patient to request access. Returns identification data only - never medical data.
    Search by exact card number, or by last name + date of birth."""
    err = _licensed(request)
    if err:
        return err
    q = request.query_params.get("q", "").strip()
    bd = request.query_params.get("birth_date", "").strip()
    qs = Patient.objects.none()
    if card_number.is_valid(q):
        qs = Patient.objects.filter(card_number=card_number.normalize(q))
    elif len(q) >= 2 and bd:
        try:
            qs = Patient.objects.filter(last_name__iexact=q, birth_date=date.fromisoformat(bd))
        except ValueError:
            return error("birth_date_invalid")
    else:
        return error("search_needs_card_or_name_and_birth_date")
    rows = list(qs[:10])
    audit.log("patient.search", request.user, object_type="patient_search", details={"results": len(rows)})
    return Response([_brief(p) for p in rows])


@api_view(["GET"])
@permission_classes([Doctor])
def patient_card(request, patient_id):
    p = Patient.objects.select_related("primary_institution").filter(pk=patient_id).first()
    if not p:
        return error("not_found", 404)
    decision = hs.decide(request.user, p)
    if not decision.allowed:
        audit.log("card.view_denied", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk,
                  details={"reason": decision.reason})
        return error("no_access", 403, reason=decision.reason, patient=_brief(p))
    audit.log("card.view", request.user, object_type="patient", object_id=p.pk, patient_id=p.pk,
              details={"reason": decision.reason, "grants": list(decision.via_grant_ids)})
    return Response(hs.card_out(p, decision, lang_of(request)))


@api_view(["POST"])
@permission_classes([Doctor])
@throttle_classes([EmergencyThrottle])
def emergency_access(request, patient_id):
    p = Patient.objects.filter(pk=patient_id).first()
    if not p:
        return error("not_found", 404)
    try:
        g = policy.new_emergency_grant(hs.actor_for(request.user), p.pk, str(request.data.get("justification", "")),
                                       timezone.now())
    except PermissionError:
        return error("license_not_valid", 403)
    except ValueError:
        return error("justification_required", min_length=policy.JUSTIFICATION_MIN_LEN)
    row = AccessGrant.objects.create(patient=p, grantee_user=request.user, reason="emergency",
                                     sections=list(g.sections), can_write=True, starts_at=g.starts_at,
                                     expires_at=g.expires_at, created_by=request.user,
                                     justification=str(request.data["justification"]).strip()[:1000])
    audit.log("access.emergency", request.user, object_type="grant", object_id=row.pk, patient_id=p.pk,
              details={"reason": "break_glass", "justification": row.justification[:200]})
    audit.alert("emergency_access", f"Emergency access by {request.user.full_name()} to card {p.card_number}",
                "info", user=request.user, details={"grant_id": row.pk})
    if p.user_id:
        Notification.objects.create(user_id=p.user_id, kind="access.emergency", title="emergency_access",
                                    body=request.user.full_name(), data={"grant_id": row.pk})
    return Response({"grant_id": row.pk, "expires_at": row.expires_at.isoformat(), "sections": row.sections}, status=201)


@api_view(["POST"])
@permission_classes([Doctor])
def request_access(request, patient_id):
    err = _licensed(request)
    if err:
        return err
    p = Patient.objects.filter(pk=patient_id).first()
    if not p:
        return error("not_found", 404)
    reason = str(request.data.get("reason", "")).strip()
    if len(reason) < 5:
        return error("reason_required")
    r = AccessRequest.objects.create(doctor=request.user, patient=p, reason=reason[:300],
                                     hours=max(1, min(int(request.data.get("hours", 72) or 72), 24 * 30)))
    if p.user_id:
        Notification.objects.create(user_id=p.user_id, kind="access.request", title="access_request",
                                    body=f"{request.user.full_name()}: {r.reason}", data={"request_id": r.pk})
    audit.log("access.request", request.user, object_type="access_request", object_id=r.pk, patient_id=p.pk)
    return Response({"id": r.pk, "status": r.status}, status=201)


@api_view(["POST"])
@permission_classes([Doctor])
def redeem_token(request):
    err = _licensed(request)
    if err:
        return err
    raw = str(request.data.get("token", "")).strip().split("/")[-1]
    t = ShareToken.objects.select_related("patient").filter(token_hash=hashlib.sha256(raw.encode()).hexdigest()).first()
    now = timezone.now()
    if not t or t.expires_at <= now or (t.used_at and t.purpose == "doctor_access"):
        audit.log("share_token.invalid", request.user, object_type="share_token")
        return error("token_invalid_or_expired", 410)
    if t.purpose == "emergency_view":
        audit.log("card.view_emergency_qr", request.user, object_type="patient", object_id=t.patient_id,
                  patient_id=t.patient_id, details={"reason": "qr_emergency"})
        t.used_at, t.used_by = now, request.user
        t.save(update_fields=["used_at", "used_by"])
        return Response({"purpose": t.purpose, "emergency": hs.emergency_out(t.patient, lang_of(request))})
    g = policy.new_consent_grant(t.patient_id, request.user.pk, now, t.grant_hours,
                                 tuple(t.sections) if t.sections else None, reason="qr")
    row = AccessGrant.objects.create(patient=t.patient, grantee_user=request.user, reason="qr", sections=t.sections,
                                     starts_at=g.starts_at, expires_at=g.expires_at, created_by=t.patient.user)
    t.used_at, t.used_by = now, request.user
    t.save(update_fields=["used_at", "used_by"])
    audit.log("access.qr_redeem", request.user, object_type="grant", object_id=row.pk, patient_id=t.patient_id)
    if t.patient.user_id:
        Notification.objects.create(user_id=t.patient.user_id, kind="access.granted_qr", title="access_granted_qr",
                                    body=request.user.full_name(), data={"grant_id": row.pk})
    return Response({"purpose": t.purpose, "patient": _brief(t.patient), "grant_id": row.pk,
                     "expires_at": row.expires_at.isoformat()}, status=201)


def _write_decision(request, patient, section):
    decision = hs.decide(request.user, patient)
    if not policy.can_write(decision, section):
        audit.log("record.write_denied", request.user, object_type="patient", object_id=patient.pk,
                  patient_id=patient.pk, details={"reason": decision.reason, "section": section})
        return error("no_write_access", 403, reason=decision.reason)
    return None


@api_view(["POST"])
@permission_classes([Doctor])
def add_record(request, patient_id):
    p = Patient.objects.filter(pk=patient_id).first()
    if not p:
        return error("not_found", 404)
    section = request.data.get("section")
    if section not in SECTIONS:
        return error("section_invalid")
    denied = _write_decision(request, p, section)
    if denied:
        return denied
    rec = hs.create_record(request.user, p, section, request.data.get("data") or {}, code=request.data.get("code"),
                           display=request.data.get("display"))
    return Response(hs.record_out(rec, lang_of(request)), status=201)


def _current(group_id):
    return MedicalRecord.objects.select_related("patient").filter(group_id=group_id, is_current=True).first()


@api_view(["POST"])
@permission_classes([Doctor])
def correct_record(request, group_id):
    cur = _current(group_id)
    if not cur:
        return error("not_found", 404)
    denied = _write_decision(request, cur.patient, cur.section)
    if denied:
        return denied
    base = request.data.get("base_version")
    if base is not None and int(base) != cur.version:
        return error("version_conflict", 409, current=hs.record_out(cur))
    rec = hs.correct_record(request.user, cur, request.data.get("data"), str(request.data.get("reason", "")),
                            code=request.data.get("code"))
    return Response(hs.record_out(rec, lang_of(request)), status=201)


@api_view(["POST"])
@permission_classes([Doctor])
def withdraw_record(request, group_id):
    cur = _current(group_id)
    if not cur:
        return error("not_found", 404)
    denied = _write_decision(request, cur.patient, cur.section)
    if denied:
        return denied
    rec = hs.correct_record(request.user, cur, None, str(request.data.get("reason", "")), withdraw=True)
    return Response(hs.record_out(rec, lang_of(request)), status=201)


@api_view(["POST"])
@permission_classes([Doctor])
@parser_classes([MultiPartParser, FormParser])
def upload_attachment(request, patient_id):
    p = Patient.objects.filter(pk=patient_id).first()
    if not p:
        return error("not_found", 404)
    denied = _write_decision(request, p, "document")
    if denied:
        return denied
    f = request.FILES.get("file")
    if not f:
        return error("file_required")
    try:
        att = hs.store_attachment(p, request.user, f)
    except ValueError as e:
        return error(str(e))
    title = str(request.data.get("title") or att.filename)[:300]
    rec = hs.create_record(request.user, p, "document", {"title": title, "doc_type": request.data.get("doc_type", ""),
                                                          "attachment_id": str(att.pk), "mime": att.mime,
                                                          "size": att.size, "sha256": att.sha256})
    Attachment.objects.filter(pk=att.pk).update(record_group_id=rec.group_id)
    return Response(hs.record_out(rec, lang_of(request)), status=201)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def download_attachment(request, attachment_id):
    att = Attachment.objects.select_related("patient").filter(pk=attachment_id).first()
    if not att:
        return error("not_found", 404)
    decision = hs.decide(request.user, att.patient)
    if not decision.allowed or "document" not in decision.sections:
        audit.log("attachment.download_denied", request.user, object_type="attachment", object_id=att.pk,
                  patient_id=att.patient_id, details={"reason": decision.reason})
        return error("forbidden", 403)
    data = hs.read_attachment(att)
    audit.log("attachment.download", request.user, object_type="attachment", object_id=att.pk,
              patient_id=att.patient_id, details={"reason": decision.reason})
    resp = HttpResponse(data, content_type=att.mime)
    resp["Content-Disposition"] = f'attachment; filename="{att.filename}"'
    resp["X-Content-Type-Options"] = "nosniff"
    return resp


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def icd10(request):
    q = request.query_params.get("q", "").strip()
    qs = Icd10Code.objects.all()
    if q:
        qs = qs.filter(Q(code__istartswith=q) | Q(title_tj__icontains=q) | Q(title_ru__icontains=q) | Q(title_en__icontains=q))
    lang = lang_of(request)
    return Response([{"code": c.code, "title": c.title(lang), "icd11": c.icd11_code} for c in qs[:30]])


@api_view(["GET"])
@permission_classes([Doctor])
def doctor_appointments(request):
    doc = getattr(request.user, "doctor", None)
    if not doc:
        return Response([])
    from apps.health.models import Appointment
    rows = Appointment.objects.filter(Q(doctor=request.user) | Q(institution_id=doc.institution_id, doctor__isnull=True),
                                      status__in=["requested", "confirmed"]) \
        .select_related("institution", "doctor", "patient").order_by("preferred_date")[:100]
    return Response([appointment_out(a, lang_of(request)) for a in rows])
