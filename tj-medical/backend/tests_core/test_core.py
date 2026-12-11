"""Unit tests for the domain core. Run: ``cd backend && python -m pytest tests_core -q``"""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core import audit_chain, card_number, crypto, fhir, otp, policy, sections, signing, sync_logic, versioning  # noqa: E402
from core.pdf_card import build_card_pdf  # noqa: E402

NOW = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)


# ---------------------------------------------------------------- card numbers
def test_card_number_generate_valid_and_format():
    for _ in range(200):
        n = card_number.generate()
        assert card_number.is_valid(n)
        assert len(n) == 15
    n = card_number.generate()
    assert card_number.normalize(card_number.display(n)) == n
    assert card_number.mask(n).endswith(n[-4:])


def test_card_number_detects_typo():
    n = card_number.generate()
    wrong = n[:-1] + str((int(n[-1]) + 1) % 10)
    assert not card_number.is_valid(wrong)
    assert not card_number.is_valid("ABC123")


# ---------------------------------------------------------------- otp
def test_sms_code_hash_roundtrip():
    code = otp.generate_code()
    h = otp.hash_code(code, "secret", "ch1")
    assert otp.verify_code(code, h, "secret", "ch1")
    assert not otp.verify_code(code, h, "secret", "ch2")
    assert not otp.verify_code("abc", h, "secret", "ch1")


def test_totp_rfc6238_vector():
    # RFC 6238 SHA1 test secret "12345678901234567890" at T=59 -> 94287082 (8 digits)
    import base64
    secret = base64.b32encode(b"12345678901234567890").decode()
    assert otp.totp(secret, at=59, digits=8) == "94287082"
    assert otp.verify_totp(secret, otp.totp(secret, at=1000), at=1010)
    assert not otp.verify_totp(secret, "000000", at=1000) or otp.totp(secret, at=1000) == "000000"


# ---------------------------------------------------------------- crypto
def test_field_cipher_and_rotation():
    k1, k2 = crypto.key_from_b64(crypto.new_key_b64()), crypto.key_from_b64(crypto.new_key_b64())
    c1 = crypto.FieldCipher({"k1": k1}, "k1")
    tok = c1.encrypt("A1234567", aad="patient:5")
    assert tok.startswith("k1:") and "A1234567" not in tok
    assert c1.decrypt(tok, aad="patient:5") == "A1234567"
    from cryptography.exceptions import InvalidTag
    with pytest.raises(InvalidTag):
        c1.decrypt(tok, aad="patient:6")  # bound to its row
    c2 = crypto.FieldCipher({"k1": k1, "k2": k2}, "k2")
    assert c2.decrypt(tok, aad="patient:5") == "A1234567"
    assert c2.needs_rotation(tok)


def test_blind_index_normalizes():
    k = b"x" * 32
    assert crypto.blind_index("ab 12", k) == crypto.blind_index("AB12", k)


def test_file_envelope_encryption():
    mk = crypto.key_from_b64(crypto.new_key_b64())
    blob, wrapped = crypto.encrypt_blob(b"%PDF-1.7 medical", mk)
    assert b"medical" not in blob
    assert crypto.decrypt_blob(blob, wrapped, mk) == b"%PDF-1.7 medical"


# ---------------------------------------------------------------- signing
def test_record_signature_detects_tampering():
    s = signing.RecordSigner.generate("inst-1")
    payload = {"section": "medication", "data": {"name": "Metformin", "dose": "500 mg"}, "version": 1}
    sig = s.sign(payload).as_dict()
    assert signing.verify(payload, sig, s.public_pem())
    tampered = {**payload, "data": {"name": "Metformin", "dose": "5000 mg"}}
    assert not signing.verify(tampered, sig, s.public_pem())
    other = signing.RecordSigner.generate("x")
    assert not signing.verify(payload, sig, other.public_pem())
    s2 = signing.RecordSigner.from_pem(s.private_pem(), "inst-1")
    assert signing.verify(payload, s2.sign(payload).as_dict(), s.public_pem())


# ---------------------------------------------------------------- audit chain
def _chain(n):
    prev, out = audit_chain.GENESIS, []
    for i in range(1, n + 1):
        e = {"seq": i, "timestamp": f"2026-12-01T10:00:{i:02d}Z", "actor_id": 7, "actor_role": "doctor",
             "action": "card.view", "object_type": "patient", "object_id": "3", "patient_id": 3,
             "ip": "10.0.0.1", "details": {"reason": "grant:consent"}}
        e["prev_hash"], e["hash"] = prev, audit_chain.compute_hash(prev, e)
        prev = e["hash"]
        out.append(e)
    return out


def test_audit_chain_ok_and_tamper_detection():
    entries = _chain(20)
    assert audit_chain.verify_chain(entries).ok
    edited = [dict(e) for e in entries]
    edited[7]["action"] = "card.export"
    r = audit_chain.verify_chain(edited)
    assert not r.ok and r.broken_at_seq == 8
    deleted = entries[:5] + entries[6:]
    assert not audit_chain.verify_chain(deleted).ok


# ---------------------------------------------------------------- policy
CIT = policy.Actor(1, policy.CITIZEN, patient_id=10, identity_verified=True)
DOC = policy.Actor(2, policy.DOCTOR, license_valid=True, institution_id=100)


def test_citizen_only_own_verified_card():
    assert policy.medical_access(CIT, 10, [], NOW)
    assert not policy.medical_access(CIT, 11, [], NOW)
    unverified = policy.Actor(1, policy.CITIZEN, patient_id=10, identity_verified=False)
    assert policy.medical_access(unverified, 10, [], NOW).reason == "identity_not_verified"


def test_doctor_needs_live_grant():
    assert policy.medical_access(DOC, 10, [], NOW).reason == "no_active_grant"
    g = policy.new_consent_grant(10, 2, NOW - timedelta(hours=1), hours=24)
    d = policy.medical_access(DOC, 10, [g], NOW)
    assert d and "medication" in d.sections and policy.can_write(d, "visit")
    expired = policy.new_consent_grant(10, 2, NOW - timedelta(days=3), hours=24)
    assert not policy.medical_access(DOC, 10, [expired], NOW)
    from dataclasses import replace
    revoked = replace(g, revoked_at=NOW - timedelta(minutes=1))
    assert not policy.medical_access(DOC, 10, [revoked], NOW)
    other_patient = policy.new_consent_grant(11, 2, NOW, hours=24)
    assert not policy.medical_access(DOC, 10, [other_patient], NOW)


def test_doctor_without_license_denied_even_with_grant():
    g = policy.new_consent_grant(10, 2, NOW, hours=24)
    unlicensed = policy.Actor(2, policy.DOCTOR, license_valid=False)
    assert policy.medical_access(unlicensed, 10, [g], NOW).reason == "license_not_valid"


def test_scoped_and_readonly_grant():
    g = policy.new_consent_grant(10, 2, NOW, hours=2, sections=("lab_result",), can_write_=False)
    d = policy.medical_access(DOC, 10, [g], NOW + timedelta(minutes=1))
    assert d.sections == frozenset({"lab_result"})
    assert not policy.can_write(d, "lab_result")
    with pytest.raises(ValueError):
        policy.new_consent_grant(10, 2, NOW, hours=2, sections=("bogus",))


def test_emergency_grant_limits():
    with pytest.raises(ValueError):
        policy.new_emergency_grant(DOC, 10, "too short", NOW)
    g = policy.new_emergency_grant(DOC, 10, "Unconscious patient brought by ambulance", NOW, hours=48)
    assert g.expires_at - g.starts_at == policy.EMERGENCY_MAX
    d = policy.medical_access(DOC, 10, [g], NOW + timedelta(minutes=5))
    assert "allergy" in d.sections and "document" not in d.sections and "lab_result" not in d.sections
    with pytest.raises(PermissionError):
        policy.new_emergency_grant(CIT, 10, "Unconscious patient brought by ambulance", NOW)


def test_admin_roles_never_see_medical_content():
    for role in (policy.INSTITUTION_ADMIN, policy.NATIONAL_ADMIN, policy.SUPER_ADMIN):
        a = policy.Actor(9, role, institution_id=100)
        g = policy.Grant(10, "consent", NOW, None, grantee_user_id=9)
        assert not policy.medical_access(a, 10, [g], NOW)
    assert policy.can_view_aggregates(policy.Actor(9, policy.NATIONAL_ADMIN))
    assert not policy.can_view_aggregates(DOC)
    reg = policy.Actor(9, policy.INSTITUTION_ADMIN, institution_id=100)
    assert policy.can_view_demographics(reg, 100) and not policy.can_view_demographics(reg, 200)


def test_institution_grant_applies_to_its_doctors():
    g = policy.Grant(10, "treating", NOW, None, grantee_institution_id=100)
    assert policy.medical_access(DOC, 10, [g], NOW)
    other = policy.Actor(3, policy.DOCTOR, license_valid=True, institution_id=200)
    assert not policy.medical_access(other, 10, [g], NOW)


# ---------------------------------------------------------------- sections
def test_section_validation():
    ok = sections.validate("allergy", {"substance": " Penicillin ", "category": "drug", "severity": "critical"})
    assert ok["substance"] == "Penicillin"
    with pytest.raises(sections.ValidationError) as e:
        sections.validate("allergy", {"substance": "", "category": "x", "severity": "high"})
    assert set(e.value.errors) == {"substance", "category"}
    with pytest.raises(sections.ValidationError):
        sections.validate("condition", {"name": "DM", "status": "active"}, code="Q99.999999")
    assert sections.valid_icd10("E11.9") and sections.valid_icd10("J45") and not sections.valid_icd10("U07.1x")
    with pytest.raises(sections.ValidationError):
        sections.validate("lab_result", {"group": "cbc", "lab_name": "L", "date": "2026-01-01", "items": []})
    assert sections.lab_flag("15.2", 12, 15) == "H" and sections.lab_flag(3, 4, 10) == "L" and sections.lab_flag("x", 1, 2) == ""


# ---------------------------------------------------------------- versioning
def test_versioning_append_only():
    v1 = versioning.first_version("g1", {"dose": "500 mg"}, 2, NOW)
    with pytest.raises(versioning.VersioningError):
        versioning.correct(v1, {"dose": "850 mg"}, 2, NOW, reason="")
    old, v2 = versioning.correct(v1, {"dose": "850 mg"}, 2, NOW, reason="Dose adjusted after HbA1c")
    assert not old.is_current and v2.version == 2 and v2.is_current
    with pytest.raises(versioning.VersioningError):
        versioning.correct(old, {"dose": "1 g"}, 2, NOW, reason="stale edit")
    old2, v3 = versioning.withdraw(v2, 2, NOW, reason="Wrong patient selected")
    assert v3.status == versioning.ENTERED_IN_ERROR
    assert versioning.history_is_consistent([v1.__class__(**{**v1.__dict__, "is_current": False}), old2, v3])
    with pytest.raises(versioning.VersioningError):
        versioning.correct(v3, {"dose": "1 g"}, 2, NOW, reason="after withdrawal")


# ---------------------------------------------------------------- sync
def test_sync_decisions():
    S = sync_logic
    assert S.decide(S.Op("a", "create", "reminder", payload={"t": 1}), None, set()).status == S.APPLIED
    assert S.decide(S.Op("a", "create", "reminder"), None, {"a"}).status == S.DUPLICATE
    srv = S.ServerState(3, {"title": "Metformin", "time": "08:00", "active": True})
    upd = S.Op("b", "update", "reminder", "r1", base_version=3, payload={"time": "09:00"})
    r = S.decide(upd, srv, set())
    assert r.status == S.APPLIED and r.data["time"] == "09:00" and r.version == 4
    stale = S.Op("c", "update", "reminder", "r1", base_version=2, payload={"time": "09:00"})
    assert S.decide(stale, srv, set()).status == S.CONFLICT
    # auto-merge: client changed time, server changed title
    base = {"title": "Metformin", "time": "08:00", "active": True}
    srv2 = S.ServerState(4, {"title": "Metformin 850", "time": "08:00", "active": True})
    merge = S.Op("d", "update", "reminder", "r1", base_version=3, payload={"time": "21:00"}, base_snapshot=base)
    r = S.decide(merge, srv2, set())
    assert r.status == S.APPLIED and r.data == {"title": "Metformin 850", "time": "21:00", "active": True}
    # true conflict: both changed time
    srv3 = S.ServerState(4, {"title": "Metformin", "time": "07:00", "active": True})
    r = S.decide(merge, srv3, set())
    assert r.status == S.CONFLICT and r.conflicting_fields == ["time"]
    assert S.decide(upd, srv, set(), allowed=False).status == S.REJECTED


# ---------------------------------------------------------------- fhir + pdf
PATIENT = {"id": 10, "card_number": card_number.generate(), "first_name": "Фирӯза", "last_name": "Раҳимова",
           "patronymic": "Ҷамшедовна", "birth_date": "1988-04-12", "sex": "female", "blood_type": "A(II) Rh+",
           "phone": "+992900000001", "address": "ш. Душанбе"}
RECORDS = [
    {"id": "r1", "version": 1, "section": "allergy", "status": "final", "created_at": "2026-01-02T10:00:00Z",
     "data": {"substance": "Пенитсиллин", "category": "drug", "severity": "critical", "reaction": "Анафилаксия"},
     "author": {"name": "Д-р Каримова"}, "institution": {"name": "Маркази саломатии №5"}},
    {"id": "r2", "version": 2, "section": "condition", "status": "final", "code": "E11.9", "code_system": "ICD-10",
     "display": "Диабети қанд, навъи 2", "created_at": "2026-02-01T10:00:00Z",
     "data": {"name": "Диабети қанд, навъи 2", "status": "active", "chronic": True, "onset": "2019-05-01"}},
    {"id": "r3", "version": 1, "section": "lab_result", "status": "final", "created_at": "2026-03-01T10:00:00Z",
     "data": {"group": "biochem", "lab_name": "Лабораторияи марказӣ", "date": "2026-03-01",
              "items": [{"name": "HbA1c", "value": "7.4", "unit": "%", "ref_low": 4, "ref_high": 6, "flag": "H"},
                        {"name": "Glucose", "value": "8.1", "unit": "mmol/L", "ref_low": 3.9, "ref_high": 6.1}]}},
    {"id": "r4", "version": 1, "section": "diagnostic", "status": "final", "created_at": "2026-03-05T10:00:00Z",
     "data": {"modality": "ecg", "conclusion": "Ритми синусӣ", "date": "2026-03-05", "dicom_study_uid": "1.2.3.4"}},
    {"id": "r5", "version": 1, "section": "vaccination", "status": "final", "created_at": "2025-10-01T10:00:00Z",
     "data": {"vaccine": "Influenza", "dose": "1", "date": "2025-10-01"}},
    {"id": "r6", "version": 1, "section": "medication", "status": "entered_in_error", "created_at": "2025-10-01T10:00:00Z",
     "data": {"name": "Aspirin", "dose": "100 mg", "instructions": "daily", "start": "2025-10-01"}},
]


def test_fhir_bundle_structure():
    b = fhir.card_bundle(PATIENT, RECORDS)
    types = [e["resource"]["resourceType"] for e in b["entry"]]
    assert b["resourceType"] == "Bundle" and types[0] == "Patient"
    for t in ("AllergyIntolerance", "Condition", "DiagnosticReport", "Observation", "Immunization",
              "ImagingStudy", "MedicationRequest"):
        assert t in types, t
    cond = next(e["resource"] for e in b["entry"] if e["resource"]["resourceType"] == "Condition")
    assert cond["code"]["coding"][0] == {"system": fhir.ICD10, "code": "E11.9", "display": "Диабети қанд, навъи 2"}
    allergy = next(e["resource"] for e in b["entry"] if e["resource"]["resourceType"] == "AllergyIntolerance")
    assert allergy["criticality"] == "high"
    med = next(e["resource"] for e in b["entry"] if e["resource"]["resourceType"] == "MedicationRequest")
    assert med["status"] == "entered-in-error"
    ids = [e["fullUrl"] for e in b["entry"]]
    assert len(ids) == len(set(ids))


@pytest.mark.parametrize("lang", ["tj", "ru", "en"])
def test_pdf_card_builds(lang, tmp_path):
    pdf = build_card_pdf(PATIENT, RECORDS, lang=lang, generated_at="2026-12-11 13:00", institution_name="МС №5")
    assert pdf.startswith(b"%PDF") and len(pdf) > 3000
    (tmp_path / f"card-{lang}.pdf").write_bytes(pdf)
