"""Medical card sections and validation of each record's ``data`` payload."""
from __future__ import annotations

import re
from datetime import date

SECTIONS = (
    "condition", "surgery", "hospitalization", "allergy", "medication",
    "lab_result", "vaccination", "diagnostic", "visit", "document",
)

# What an emergency (break-glass) grant may show: the life-saving minimum.
EMERGENCY_SECTIONS = ("allergy", "medication", "condition", "vaccination")

SEVERITIES = ("low", "moderate", "high", "critical")
ALLERGY_CATEGORIES = ("drug", "food", "other")
LAB_GROUPS = ("cbc", "urine", "biochem", "other")
MODALITIES = ("us", "xray", "ct", "mri", "ecg", "other")
CONDITION_STATUS = ("active", "resolved")

ICD10_RE = re.compile(r"^[A-TV-Z][0-9][0-9AB](\.[0-9A-TV-Z]{1,4})?$")


class ValidationError(ValueError):
    def __init__(self, errors: dict[str, str]):
        super().__init__("; ".join(f"{k}: {v}" for k, v in errors.items()))
        self.errors = errors


def _date(v, field, errors, required=True):
    if v in (None, ""):
        if required:
            errors[field] = "required"
        return
    try:
        date.fromisoformat(str(v)[:10])
    except ValueError:
        errors[field] = "invalid date (YYYY-MM-DD)"


def _req(d, field, errors, maxlen=500):
    v = d.get(field)
    if v in (None, "") or (isinstance(v, str) and not v.strip()):
        errors[field] = "required"
    elif isinstance(v, str) and len(v) > maxlen:
        errors[field] = f"max {maxlen} characters"


def _choice(d, field, choices, errors, required=True):
    v = d.get(field)
    if v in (None, ""):
        if required:
            errors[field] = "required"
    elif v not in choices:
        errors[field] = "must be one of: " + ", ".join(choices)


def valid_icd10(code: str) -> bool:
    return bool(ICD10_RE.match((code or "").strip().upper()))


def validate(section: str, data: dict, code: str | None = None) -> dict:
    """Return a cleaned copy of ``data`` or raise ValidationError."""
    if section not in SECTIONS:
        raise ValidationError({"section": "unknown section"})
    if not isinstance(data, dict):
        raise ValidationError({"data": "must be an object"})
    d = {k: (v.strip() if isinstance(v, str) else v) for k, v in data.items()}
    e: dict[str, str] = {}

    if section == "condition":
        _req(d, "name", e)
        _choice(d, "status", CONDITION_STATUS, e)
        _date(d.get("onset"), "onset", e, required=False)
        if code and not valid_icd10(code):
            e["code"] = "invalid ICD-10 code"
    elif section == "surgery":
        _req(d, "procedure", e)
        _date(d.get("date"), "date", e)
    elif section == "hospitalization":
        _req(d, "reason", e)
        _date(d.get("admitted"), "admitted", e)
        _date(d.get("discharged"), "discharged", e, required=False)
    elif section == "allergy":
        _req(d, "substance", e, 200)
        _choice(d, "category", ALLERGY_CATEGORIES, e)
        _choice(d, "severity", SEVERITIES, e)
    elif section == "medication":
        _req(d, "name", e, 200)
        _req(d, "dose", e, 100)
        _req(d, "instructions", e)
        _date(d.get("start"), "start", e)
        _date(d.get("end"), "end", e, required=False)
    elif section == "lab_result":
        _choice(d, "group", LAB_GROUPS, e)
        _req(d, "lab_name", e, 200)
        _date(d.get("date"), "date", e)
        items = d.get("items")
        if not isinstance(items, list) or not items:
            e["items"] = "at least one result item"
        else:
            for i, it in enumerate(items):
                if not isinstance(it, dict) or not str(it.get("name", "")).strip() or it.get("value") in (None, ""):
                    e[f"items[{i}]"] = "name and value required"
    elif section == "vaccination":
        _req(d, "vaccine", e, 200)
        _date(d.get("date"), "date", e)
        _req(d, "dose", e, 50)
    elif section == "diagnostic":
        _choice(d, "modality", MODALITIES, e)
        _req(d, "conclusion", e, 4000)
        _date(d.get("date"), "date", e)
    elif section == "visit":
        _req(d, "reason", e)
        _date(d.get("date"), "date", e)
        if d.get("icd10") and not valid_icd10(d["icd10"]):
            e["icd10"] = "invalid ICD-10 code"
    elif section == "document":
        _req(d, "title", e, 300)

    if e:
        raise ValidationError(e)
    return d


def lab_flag(value, low, high) -> str:
    """'L', 'H' or 'N' for a numeric value against a reference range; '' if not numeric."""
    try:
        v = float(value)
    except (TypeError, ValueError):
        return ""
    if low not in (None, "") and v < float(low):
        return "L"
    if high not in (None, "") and v > float(high):
        return "H"
    return "N"
