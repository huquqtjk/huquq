"""Medical card services: access decisions, record writing/versioning/signing, serialization."""
import uuid
from datetime import date
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone

from apps.accounts.services import file_master_key
from apps.audit import services as audit
from core import crypto, policy, sections, signing, versioning

from .models import AccessGrant, Attachment, MedicalRecord, Notification, Patient, Reminder

# ------------------------------------------------------------------ signer
_signer = None


def signer() -> signing.RecordSigner:
    global _signer
    if _signer is None:
        path = Path(settings.SIGNING_KEY_PATH)
        if path.exists():
            _signer = signing.RecordSigner.from_pem(path.read_bytes(), settings.SIGNING_KEY_ID)
        else:
            if not getattr(settings, "SIGNING_KEY_AUTOGEN", False):
                raise RuntimeError(f"signing key missing at {path}")
            path.parent.mkdir(parents=True, exist_ok=True)
            _signer = signing.RecordSigner.generate(settings.SIGNING_KEY_ID)
            path.write_bytes(_signer.private_pem())
            path.chmod(0o600)
    return _signer


# ------------------------------------------------------------------ actors and access
def actor_for(user) -> policy.Actor:
    patient = getattr(user, "patient", None) if user.role == policy.CITIZEN else None
    doctor = getattr(user, "doctor", None) if user.role == policy.DOCTOR else None
    return policy.Actor(
        user_id=user.pk, role=user.role, is_active=user.is_active,
        patient_id=patient.pk if patient else None,
        identity_verified=bool(patient and user.identity_status == "verified"),
        license_valid=bool(doctor and doctor.license_valid()),
        institution_id=(doctor.institution_id if doctor else user.institution_id),
    )


def grants_for(patient_id: int) -> list[policy.Grant]:
    qs = AccessGrant.objects.filter(patient_id=patient_id, revoked_at__isnull=True)
    return [g.to_policy() for g in qs]


def decide(user, patient: Patient) -> policy.Decision:
    return policy.medical_access(actor_for(user), patient.pk, grants_for(patient.pk), timezone.now())


# ------------------------------------------------------------------ serialization
def _inst(i, lang="tj"):
    return {"id": i.pk, "name": i.name(lang)} if i else None


def patient_out(p: Patient, lang="tj") -> dict:
    return {
        "id": p.pk, "card_number": p.card_number, "first_name": p.first_name, "last_name": p.last_name,
        "patronymic": p.patronymic, "birth_date": p.birth_date.isoformat(), "sex": p.sex, "address": p.address,
        "phone": p.phone, "email": p.email, "blood_type": p.blood_type,
        "emergency_contact_name": p.emergency_contact_name, "emergency_contact_phone": p.emergency_contact_phone,
        "primary_institution": _inst(p.primary_institution, lang),
        "identity_verified_at": p.identity_verified_at.isoformat() if p.identity_verified_at else None,
        "photo_url": f"/api/v1/patients/{p.pk}/photo" if (p.photo_key and p.photo_consent) else None,
        "public_emergency_enabled": p.public_emergency_enabled,
    }


def record_out(r: MedicalRecord, lang="tj") -> dict:
    return {
        "id": str(r.group_id), "row_id": str(r.id), "version": r.version, "is_current": r.is_current,
        "section": r.section, "status": r.status, "code": r.code or None, "code_system": r.code_system or None,
        "display": r.display or None, "effective_date": r.effective_date.isoformat() if r.effective_date else None,
        "data": r.data, "author": {"id": r.author_id, "name": r.author.full_name(), "role": r.author.role},
        "institution": _inst(r.institution, lang), "created_at": r.created_at.isoformat(),
        "change_reason": r.change_reason, "signature": r.signature,
    }


def current_records(patient: Patient, allowed_sections=None):
    qs = patient.records.filter(is_current=True).select_related("author", "institution")
    if allowed_sections is not None:
        qs = qs.filter(section__in=list(allowed_sections))
    return qs.order_by("-effective_date", "-created_at")


def card_out(patient: Patient, decision: policy.Decision, lang="tj") -> dict:
    recs = current_records(patient, decision.sections)
    return {"patient": patient_out(patient, lang), "records": [record_out(r, lang) for r in recs],
            "access": {"reason": decision.reason, "sections": sorted(decision.sections),
                       "writable": sorted(decision.writable)}}


def emergency_out(patient: Patient, lang="tj") -> dict:
    recs = current_records(patient, ("allergy", "condition", "medication")).exclude(status="entered_in_error")
    allergies = [record_out(r, lang) for r in recs if r.section == "allergy"]
    conditions = [record_out(r, lang) for r in recs if r.section == "condition"
                  and (r.data.get("chronic") or r.data.get("status") == "active")]
    today = timezone.localdate().isoformat()
    meds = [record_out(r, lang) for r in recs if r.section == "medication"
            and (not r.data.get("end") or r.data.get("end") >= today)]
    return {"card_number": patient.card_number, "name": patient.full_name(), "birth_date": patient.birth_date.isoformat(),
            "sex": patient.sex, "blood_type": patient.blood_type, "allergies": allergies, "conditions": conditions,
            "medications": meds, "emergency_contact": {"name": patient.emergency_contact_name,
                                                       "phone": patient.emergency_contact_phone},
            "generated_at": timezone.now().isoformat()}


# ------------------------------------------------------------------ writing records
def _effective(section, data):
    for k in ("date", "start", "onset", "admitted"):
        if data.get(k):
            return date.fromisoformat(str(data[k])[:10])
    return None


def _display(section, data) -> str:
    for k in ("name", "substance", "vaccine", "procedure", "title", "diagnosis", "reason", "conclusion"):
        if data.get(k):
            return str(data[k])[:300]
    return ""


def _prepare(section: str, data: dict, code: str | None):
    clean = sections.validate(section, data, code)
    if section == "lab_result":
        for it in clean["items"]:
            it["flag"] = sections.lab_flag(it.get("value"), it.get("ref_low"), it.get("ref_high"))
    return clean


def _sign(rec: MedicalRecord):
    rec.signature = {**signer().sign(rec.signed_payload()).as_dict(), "signed_by": rec.author_id,
                     "signed_at": timezone.now().isoformat()}


@transaction.atomic
def create_record(author, patient: Patient, section: str, data: dict, *, code=None, display=None,
                  client_op_id="") -> MedicalRecord:
    clean = _prepare(section, data, code)
    doctor = getattr(author, "doctor", None)
    rec = MedicalRecord(patient=patient, section=section, data=clean, author=author,
                        institution=doctor.institution if doctor else None,
                        code=(code or "").upper(), code_system="ICD-10" if code else "",
                        display=(display or _display(section, clean))[:300], client_op_id=client_op_id[:64],
                        effective_date=_effective(section, clean))
    _sign(rec)
    rec.save()
    audit.log("record.create", author, object_type="record", object_id=rec.group_id, patient_id=patient.pk,
              details={"section": section, "version": 1})
    _notify_patient(patient, section, rec)
    return rec


@transaction.atomic
def correct_record(author, current: MedicalRecord, data: dict | None, reason: str, *, withdraw=False,
                   code=None) -> MedicalRecord:
    current = MedicalRecord.objects.select_for_update().get(pk=current.pk)
    state = versioning.RecordVersion(str(current.group_id), current.version, current.status, current.data,
                                     current.author_id, current.created_at, current.is_current, "", current.code or None)
    now = timezone.now()
    if withdraw:
        _, new = versioning.withdraw(state, author.pk, now, reason)
        clean = current.data
    else:
        clean = _prepare(current.section, data or {}, code or current.code or None)
        _, new = versioning.correct(state, clean, author.pk, now, reason, code=(code or "").upper() or None)
    current.is_current = False
    current.save(update_fields=["is_current"])
    doctor = getattr(author, "doctor", None)
    rec = MedicalRecord(group_id=current.group_id, patient_id=current.patient_id, section=current.section,
                        version=new.version, status=new.status, data=clean, author=author,
                        institution=doctor.institution if doctor else current.institution,
                        code=new.code or "", code_system=current.code_system or ("ICD-10" if new.code else ""),
                        display=(_display(current.section, clean) or current.display)[:300], created_at=now,
                        change_reason=new.change_reason, effective_date=_effective(current.section, clean))
    _sign(rec)
    rec.save()
    audit.log("record.withdraw" if withdraw else "record.correct", author, object_type="record",
              object_id=rec.group_id, patient_id=current.patient_id,
              details={"section": rec.section, "version": rec.version, "reason": reason[:200]})
    return rec


def _notify_patient(patient: Patient, section: str, rec: MedicalRecord):
    if not patient.user_id:
        return
    kinds = {"medication": "prescription", "lab_result": "lab_result", "vaccination": "vaccination",
             "diagnostic": "diagnostic", "visit": "visit"}
    if section in kinds:
        Notification.objects.create(user_id=patient.user_id, kind=f"record.{kinds[section]}",
                                    title=kinds[section], body=rec.display or rec.data.get("name", "") or "",
                                    data={"record_id": str(rec.group_id), "section": section})
    if section == "medication" and rec.data.get("times"):
        Reminder.objects.create(patient=patient, kind="medication",
                                title=f"{rec.data.get('name')} {rec.data.get('dose')}",
                                times=[t for t in rec.data["times"] if isinstance(t, str)][:6],
                                start_date=rec.data.get("start") or timezone.localdate(),
                                end_date=rec.data.get("end") or None, source_record_group=rec.group_id)
    if section == "vaccination" and rec.data.get("next_due"):
        Reminder.objects.create(patient=patient, kind="vaccination", title=rec.data.get("vaccine", ""),
                                times=["09:00"], start_date=rec.data["next_due"], end_date=rec.data["next_due"],
                                source_record_group=rec.group_id)


# ------------------------------------------------------------------ attachments
def store_attachment(patient: Patient, uploaded_by, upload, record_group_id=None) -> Attachment:
    if upload.size > settings.MAX_ATTACHMENT_BYTES:
        raise ValueError("file_too_large")
    mime = (upload.content_type or "").split(";")[0]
    if mime not in settings.ALLOWED_ATTACHMENT_TYPES:
        raise ValueError("file_type_not_allowed")
    raw = upload.read()
    sniff = {"application/pdf": raw[:4] == b"%PDF", "image/png": raw[:8] == b"\x89PNG\r\n\x1a\n",
             "image/jpeg": raw[:3] == b"\xff\xd8\xff", "application/dicom": raw[128:132] == b"DICM"}
    if not sniff.get(mime, False):
        raise ValueError("file_content_mismatch")
    blob, wrapped = crypto.encrypt_blob(raw, file_master_key())
    key = default_storage.save(f"attachments/{patient.pk}/{uuid.uuid4().hex}.bin", ContentFile(blob))
    att = Attachment.objects.create(patient=patient, uploaded_by=uploaded_by, filename=Path(upload.name).name[:200],
                                    mime=mime, size=len(raw), sha256=crypto.sha256_hex(raw), storage_key=key,
                                    wrapped_key=wrapped, record_group_id=record_group_id)
    audit.log("attachment.upload", uploaded_by, object_type="attachment", object_id=att.pk, patient_id=patient.pk,
              details={"mime": mime, "size": len(raw)})
    return att


def read_attachment(att: Attachment) -> bytes:
    with default_storage.open(att.storage_key, "rb") as fh:
        return crypto.decrypt_blob(fh.read(), att.wrapped_key, file_master_key())
