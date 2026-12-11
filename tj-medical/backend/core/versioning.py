"""Append-only record versioning.

A signed medical record is never updated or deleted. A correction writes a new version that
supersedes the old one; withdrawing a wrong entry writes a version with status
``entered_in_error``. The full history stays readable.
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime

FINAL = "final"
ENTERED_IN_ERROR = "entered_in_error"
REASON_MIN_LEN = 5


class VersioningError(ValueError):
    pass


@dataclass(frozen=True)
class RecordVersion:
    group_id: str
    version: int
    status: str
    data: dict
    author_id: int
    created_at: datetime
    is_current: bool = True
    change_reason: str = ""
    code: str | None = None


def first_version(group_id: str, data: dict, author_id: int, now: datetime, code: str | None = None) -> RecordVersion:
    return RecordVersion(group_id, 1, FINAL, dict(data), author_id, now, True, "", code)


def _check(current: RecordVersion, reason: str):
    if not current.is_current:
        raise VersioningError("only the current version can be changed")
    if current.status == ENTERED_IN_ERROR:
        raise VersioningError("record was withdrawn as entered-in-error")
    if len((reason or "").strip()) < REASON_MIN_LEN:
        raise VersioningError(f"a reason of at least {REASON_MIN_LEN} characters is required")


def correct(current: RecordVersion, new_data: dict, author_id: int, now: datetime, reason: str,
            code: str | None = None) -> tuple[RecordVersion, RecordVersion]:
    """Return (old version marked not-current, new current version)."""
    _check(current, reason)
    if new_data == current.data and (code or current.code) == current.code:
        raise VersioningError("no changes")
    old = replace(current, is_current=False)
    new = RecordVersion(current.group_id, current.version + 1, FINAL, dict(new_data), author_id, now,
                        True, reason.strip(), code if code is not None else current.code)
    return old, new


def withdraw(current: RecordVersion, author_id: int, now: datetime, reason: str) -> tuple[RecordVersion, RecordVersion]:
    _check(current, reason)
    old = replace(current, is_current=False)
    new = RecordVersion(current.group_id, current.version + 1, ENTERED_IN_ERROR, dict(current.data),
                        author_id, now, True, reason.strip(), current.code)
    return old, new


def history_is_consistent(versions: list[RecordVersion]) -> bool:
    if not versions:
        return False
    vs = sorted(versions, key=lambda v: v.version)
    if [v.version for v in vs] != list(range(1, len(vs) + 1)):
        return False
    if len({v.group_id for v in vs}) != 1:
        return False
    return [v.is_current for v in vs] == [False] * (len(vs) - 1) + [True]
