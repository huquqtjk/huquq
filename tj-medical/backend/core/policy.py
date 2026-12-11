"""Access-control policy (RBAC + patient-controlled grants + break-glass).

Every decision returns *why* it was allowed or refused, and the API writes that reason to the
audit log. Rules:

* citizen          - only their own card, and only after identity verification.
* doctor           - only with an active, licensed account AND a live grant for that patient:
                     ``consent`` (patient gave it), ``treating`` (registered care relationship),
                     ``qr`` (patient's QR code), or ``emergency`` (break-glass, time-limited,
                     life-saving sections only, reviewed afterwards).
* institution_admin- patient demographics needed for identity checks; never medical content.
* national_admin   - aggregated statistics only.
* super_admin      - system operation only; never medical content.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta

from .sections import EMERGENCY_SECTIONS, SECTIONS

CITIZEN = "citizen"
DOCTOR = "doctor"
INSTITUTION_ADMIN = "institution_admin"
NATIONAL_ADMIN = "national_admin"
SUPER_ADMIN = "super_admin"
ROLES = (CITIZEN, DOCTOR, INSTITUTION_ADMIN, NATIONAL_ADMIN, SUPER_ADMIN)
STAFF_ROLES = (DOCTOR, INSTITUTION_ADMIN, NATIONAL_ADMIN, SUPER_ADMIN)

GRANT_REASONS = ("consent", "treating", "qr", "emergency")
EMERGENCY_MAX = timedelta(hours=4)
CONSENT_MAX = timedelta(days=365)
JUSTIFICATION_MIN_LEN = 15


@dataclass(frozen=True)
class Actor:
    user_id: int
    role: str
    is_active: bool = True
    patient_id: int | None = None          # citizen: their own patient record
    identity_verified: bool = False         # citizen
    license_valid: bool = False             # doctor
    institution_id: int | None = None       # doctor / institution admin


@dataclass(frozen=True)
class Grant:
    patient_id: int
    reason: str
    starts_at: datetime
    expires_at: datetime | None
    grantee_user_id: int | None = None
    grantee_institution_id: int | None = None
    sections: tuple[str, ...] | None = None  # None = all
    can_write: bool = True
    revoked_at: datetime | None = None
    id: int | None = None

    def live(self, now: datetime) -> bool:
        if self.revoked_at is not None and self.revoked_at <= now:
            return False
        if self.starts_at > now:
            return False
        return self.expires_at is None or self.expires_at > now


@dataclass(frozen=True)
class Decision:
    allowed: bool
    reason: str
    sections: frozenset = field(default_factory=frozenset)
    writable: frozenset = field(default_factory=frozenset)
    via_grant_ids: tuple = ()

    def __bool__(self) -> bool:
        return self.allowed


DENY_INACTIVE = Decision(False, "account_inactive")


def _grant_applies(actor: Actor, g: Grant) -> bool:
    if g.grantee_user_id is not None and g.grantee_user_id == actor.user_id:
        return True
    return g.grantee_user_id is None and g.grantee_institution_id is not None \
        and g.grantee_institution_id == actor.institution_id


def medical_access(actor: Actor, patient_id: int, grants: list[Grant], now: datetime) -> Decision:
    """Can ``actor`` read (and in which sections write) the medical card of ``patient_id``?"""
    if not actor.is_active:
        return DENY_INACTIVE
    all_sections = frozenset(SECTIONS)

    if actor.role == CITIZEN:
        if actor.patient_id != patient_id:
            return Decision(False, "not_own_card")
        if not actor.identity_verified:
            return Decision(False, "identity_not_verified")
        return Decision(True, "own_card", all_sections, frozenset())

    if actor.role == DOCTOR:
        if not actor.license_valid:
            return Decision(False, "license_not_valid")
        read, write, ids, reasons = set(), set(), [], set()
        for g in grants:
            if g.patient_id != patient_id or not _grant_applies(actor, g) or not g.live(now):
                continue
            secs = set(g.sections) if g.sections else set(all_sections)
            if g.reason == "emergency":
                secs &= set(EMERGENCY_SECTIONS) | {"visit"}
            read |= secs
            if g.can_write:
                write |= secs | {"visit"}
            ids.append(g.id)
            reasons.add(g.reason)
        if not read:
            return Decision(False, "no_active_grant")
        reason = "grant:" + "+".join(sorted(reasons))
        return Decision(True, reason, frozenset(read), frozenset(write & set(SECTIONS)), tuple(ids))

    return Decision(False, "role_has_no_medical_access")


def can_write(decision: Decision, section: str) -> bool:
    return decision.allowed and section in decision.writable


def can_view_demographics(actor: Actor, patient_institution_id: int | None) -> Decision:
    if not actor.is_active:
        return DENY_INACTIVE
    if actor.role == INSTITUTION_ADMIN and actor.institution_id is not None:
        if patient_institution_id in (None, actor.institution_id):
            return Decision(True, "registrar_identity_check")
        return Decision(False, "other_institution")
    return Decision(False, "role_not_permitted")


def can_view_aggregates(actor: Actor) -> bool:
    return actor.is_active and actor.role in (NATIONAL_ADMIN, SUPER_ADMIN)


def can_manage_institutions(actor: Actor) -> bool:
    return actor.is_active and actor.role in (NATIONAL_ADMIN, SUPER_ADMIN)


def can_manage_doctors(actor: Actor, institution_id: int | None) -> bool:
    if not actor.is_active:
        return False
    if actor.role in (NATIONAL_ADMIN, SUPER_ADMIN):
        return True
    return actor.role == INSTITUTION_ADMIN and actor.institution_id == institution_id


def can_manage_staff_accounts(actor: Actor) -> bool:
    return actor.is_active and actor.role == SUPER_ADMIN


def new_emergency_grant(actor: Actor, patient_id: int, justification: str, now: datetime,
                        hours: float = 4) -> Grant:
    if actor.role != DOCTOR or not actor.is_active or not actor.license_valid:
        raise PermissionError("only an active licensed doctor can use emergency access")
    if len((justification or "").strip()) < JUSTIFICATION_MIN_LEN:
        raise ValueError(f"justification must be at least {JUSTIFICATION_MIN_LEN} characters")
    duration = min(timedelta(hours=hours), EMERGENCY_MAX)
    return Grant(patient_id=patient_id, reason="emergency", starts_at=now, expires_at=now + duration,
                 grantee_user_id=actor.user_id, sections=EMERGENCY_SECTIONS, can_write=True)


def new_consent_grant(patient_id: int, doctor_user_id: int, now: datetime, hours: float,
                      sections: tuple[str, ...] | None = None, can_write_: bool = True,
                      reason: str = "consent") -> Grant:
    if hours <= 0:
        raise ValueError("duration must be positive")
    if sections:
        bad = [s for s in sections if s not in SECTIONS]
        if bad:
            raise ValueError("unknown sections: " + ", ".join(bad))
    duration = min(timedelta(hours=hours), CONSENT_MAX)
    return Grant(patient_id=patient_id, reason=reason, starts_at=now, expires_at=now + duration,
                 grantee_user_id=doctor_user_id, sections=tuple(sections) if sections else None,
                 can_write=can_write_)
