"""HL7 FHIR R4 export of a medical card (``Bundle`` of type ``collection``).

Each card section maps to its FHIR resource:
condition->Condition, surgery->Procedure, hospitalization->Encounter(IMP), allergy->
AllergyIntolerance, medication->MedicationRequest, lab_result->DiagnosticReport+Observation,
vaccination->Immunization, diagnostic->DiagnosticReport(+ImagingStudy for DICOM),
visit->Encounter(AMB), document->DocumentReference.
"""
from __future__ import annotations

ICD10 = "http://hl7.org/fhir/sid/icd-10"
CARD_SYSTEM = "urn:tj:tjmedical:card-number"
ACT = "http://terminology.hl7.org/CodeSystem/v3-ActCode"
OBS_CAT = "http://terminology.hl7.org/CodeSystem/observation-category"
DIAG_SECTION = "http://terminology.hl7.org/CodeSystem/v2-0074"

_CRITICALITY = {"low": "low", "moderate": "low", "high": "high", "critical": "high"}
_ALLERGY_CAT = {"drug": "medication", "food": "food", "other": "environment"}
_MODALITY = {"us": ("US", "Ultrasound"), "xray": ("DX", "X-ray"), "ct": ("CT", "CT"),
             "mri": ("MR", "MRI"), "ecg": ("ECG", "Electrocardiogram"), "other": ("OT", "Other")}
_INTERP = {"H": "High", "L": "Low", "N": "Normal"}


def _ref(kind: str, rid) -> dict:
    return {"reference": f"{kind}/{rid}"}


def _meta(rec: dict) -> dict:
    return {"versionId": str(rec.get("version", 1)), "lastUpdated": rec.get("created_at")}


def _performer(rec: dict) -> dict | None:
    a = rec.get("author") or {}
    return {"display": a.get("name")} if a.get("name") else None


def patient_resource(p: dict) -> dict:
    res = {
        "resourceType": "Patient",
        "id": str(p["id"]),
        "identifier": [{"system": CARD_SYSTEM, "value": p["card_number"]}],
        "name": [{"use": "official", "family": p.get("last_name"),
                  "given": [x for x in (p.get("first_name"), p.get("patronymic")) if x]}],
        "gender": {"male": "male", "female": "female"}.get(p.get("sex"), "unknown"),
        "birthDate": p.get("birth_date"),
    }
    if p.get("phone"):
        res["telecom"] = [{"system": "phone", "value": p["phone"]}]
    if p.get("address"):
        res["address"] = [{"text": p["address"], "country": "TJ"}]
    return res


def _code(rec: dict, text: str | None = None) -> dict:
    c = {"text": text or rec.get("display") or ""}
    if rec.get("code") and (rec.get("code_system") or "ICD-10") == "ICD-10":
        c["coding"] = [{"system": ICD10, "code": rec["code"], "display": rec.get("display")}]
    return c


def record_resources(rec: dict, pid: str) -> list[dict]:
    s, d, rid = rec["section"], rec.get("data") or {}, str(rec["id"])
    subj = _ref("Patient", pid)
    status_err = rec.get("status") == "entered_in_error"
    out: list[dict] = []

    if s == "condition":
        out.append({"resourceType": "Condition", "id": rid, "meta": _meta(rec), "subject": subj,
                    "code": _code(rec, d.get("name")),
                    "clinicalStatus": {"coding": [{"code": d.get("status", "active")}]},
                    "verificationStatus": {"coding": [{"code": "entered-in-error" if status_err else "confirmed"}]},
                    "onsetDateTime": d.get("onset"),
                    "category": [{"text": "chronic" if d.get("chronic") else "problem-list-item"}]})
    elif s == "surgery":
        out.append({"resourceType": "Procedure", "id": rid, "meta": _meta(rec), "subject": subj,
                    "status": "entered-in-error" if status_err else "completed",
                    "code": {"text": d.get("procedure")}, "performedDateTime": d.get("date")})
    elif s == "hospitalization":
        out.append({"resourceType": "Encounter", "id": rid, "meta": _meta(rec), "subject": subj,
                    "status": "entered-in-error" if status_err else "finished",
                    "class": {"system": ACT, "code": "IMP", "display": "inpatient encounter"},
                    "reasonCode": [{"text": d.get("reason")}],
                    "period": {"start": d.get("admitted"), "end": d.get("discharged")}})
    elif s == "allergy":
        out.append({"resourceType": "AllergyIntolerance", "id": rid, "meta": _meta(rec), "patient": subj,
                    "verificationStatus": {"coding": [{"code": "entered-in-error" if status_err else "confirmed"}]},
                    "category": [_ALLERGY_CAT.get(d.get("category"), "environment")],
                    "criticality": _CRITICALITY.get(d.get("severity"), "unable-to-assess"),
                    "code": {"text": d.get("substance")},
                    "reaction": [{"description": d.get("reaction")}] if d.get("reaction") else [],
                    "note": [{"text": d["doctor_comment"]}] if d.get("doctor_comment") else []})
    elif s == "medication":
        out.append({"resourceType": "MedicationRequest", "id": rid, "meta": _meta(rec), "subject": subj,
                    "status": "entered-in-error" if status_err else ("completed" if d.get("ended") else "active"),
                    "intent": "order", "medicationCodeableConcept": {"text": d.get("name")},
                    "authoredOn": d.get("start"), "requester": _performer(rec),
                    "dosageInstruction": [{"text": f"{d.get('dose', '')} — {d.get('instructions', '')}".strip(" —")}],
                    "dispenseRequest": {"validityPeriod": {"start": d.get("start"), "end": d.get("end")}}})
    elif s == "lab_result":
        obs_refs = []
        for i, it in enumerate(d.get("items") or []):
            oid = f"{rid}-{i + 1}"
            obs = {"resourceType": "Observation", "id": oid, "status": "final", "subject": subj,
                   "category": [{"coding": [{"system": OBS_CAT, "code": "laboratory"}]}],
                   "code": {"text": it.get("name")}, "effectiveDateTime": d.get("date")}
            try:
                obs["valueQuantity"] = {"value": float(it.get("value")), "unit": it.get("unit")}
            except (TypeError, ValueError):
                obs["valueString"] = str(it.get("value"))
            if it.get("ref_low") not in (None, "") or it.get("ref_high") not in (None, ""):
                rr = {}
                if it.get("ref_low") not in (None, ""):
                    rr["low"] = {"value": float(it["ref_low"]), "unit": it.get("unit")}
                if it.get("ref_high") not in (None, ""):
                    rr["high"] = {"value": float(it["ref_high"]), "unit": it.get("unit")}
                obs["referenceRange"] = [rr]
            if it.get("flag") in _INTERP:
                obs["interpretation"] = [{"coding": [{"code": it["flag"], "display": _INTERP[it["flag"]]}]}]
            out.append(obs)
            obs_refs.append(_ref("Observation", oid))
        out.insert(0, {"resourceType": "DiagnosticReport", "id": rid, "meta": _meta(rec), "subject": subj,
                       "status": "entered-in-error" if status_err else "final",
                       "category": [{"coding": [{"system": DIAG_SECTION, "code": "LAB"}]}],
                       "code": {"text": d.get("group")}, "effectiveDateTime": d.get("date"),
                       "performer": [{"display": d.get("lab_name")}], "result": obs_refs})
    elif s == "vaccination":
        out.append({"resourceType": "Immunization", "id": rid, "meta": _meta(rec), "patient": subj,
                    "status": "entered-in-error" if status_err else "completed",
                    "vaccineCode": {"text": d.get("vaccine")}, "occurrenceDateTime": d.get("date"),
                    "lotNumber": d.get("lot"), "protocolApplied": [{"doseNumberString": str(d.get("dose", ""))}],
                    "location": {"display": (rec.get("institution") or {}).get("name")}})
    elif s == "diagnostic":
        code, disp = _MODALITY.get(d.get("modality"), ("OT", "Other"))
        rep = {"resourceType": "DiagnosticReport", "id": rid, "meta": _meta(rec), "subject": subj,
               "status": "entered-in-error" if status_err else "final",
               "category": [{"coding": [{"system": DIAG_SECTION, "code": "RAD" if code != "ECG" else "EC"}]}],
               "code": {"text": disp}, "effectiveDateTime": d.get("date"), "conclusion": d.get("conclusion")}
        if d.get("dicom_study_uid"):
            sid = f"{rid}-study"
            out.append({"resourceType": "ImagingStudy", "id": sid, "status": "available", "subject": subj,
                        "identifier": [{"system": "urn:dicom:uid", "value": f"urn:oid:{d['dicom_study_uid']}"}],
                        "modality": [{"system": "http://dicom.nema.org/resources/ontology/DCM", "code": code}]})
            rep["imagingStudy"] = [_ref("ImagingStudy", sid)]
        out.insert(0, rep)
    elif s == "visit":
        enc = {"resourceType": "Encounter", "id": rid, "meta": _meta(rec), "subject": subj,
               "status": "entered-in-error" if status_err else "finished",
               "class": {"system": ACT, "code": "AMB", "display": "ambulatory"},
               "reasonCode": [{"text": d.get("reason")}], "period": {"start": d.get("date")},
               "serviceProvider": {"display": (rec.get("institution") or {}).get("name")}}
        if rec.get("author"):
            enc["participant"] = [{"individual": _performer(rec)}]
        if d.get("icd10"):
            enc["diagnosis"] = [{"condition": {"display": d.get("diagnosis") or d["icd10"]},
                                 "use": {"text": d["icd10"]}}]
        out.append(enc)
    elif s == "document":
        out.append({"resourceType": "DocumentReference", "id": rid, "meta": _meta(rec), "subject": subj,
                    "status": "entered-in-error" if status_err else "current",
                    "description": d.get("title"), "date": rec.get("created_at"),
                    "content": [{"attachment": {"contentType": d.get("mime", "application/pdf"),
                                                "title": d.get("title"),
                                                "url": f"Binary/{d['attachment_id']}" if d.get("attachment_id") else None}}]})
    return out


def card_bundle(patient: dict, records: list[dict]) -> dict:
    pid = str(patient["id"])
    entries = [{"fullUrl": f"urn:uuid:patient-{pid}", "resource": patient_resource(patient)}]
    for rec in records:
        for res in record_resources(rec, pid):
            entries.append({"fullUrl": f"urn:uuid:{res['resourceType']}-{res['id']}", "resource": res})
    return {"resourceType": "Bundle", "type": "collection", "entry": entries}
