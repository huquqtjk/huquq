"""Tamper-evident audit log: every entry carries the SHA-256 of the previous one.

Changing, deleting or reordering any stored entry breaks verification from that point on.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass

GENESIS = "0" * 64

HASHED_FIELDS = ("seq", "timestamp", "actor_id", "actor_role", "action", "object_type",
                 "object_id", "patient_id", "ip", "details")


def entry_payload(entry: dict) -> bytes:
    data = {k: entry.get(k) for k in HASHED_FIELDS}
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str).encode()


def compute_hash(prev_hash: str, entry: dict) -> str:
    return hashlib.sha256(prev_hash.encode() + entry_payload(entry)).hexdigest()


@dataclass
class ChainReport:
    ok: bool
    checked: int
    broken_at_seq: int | None = None
    reason: str = ""


def verify_chain(entries: list[dict], start_prev: str = GENESIS) -> ChainReport:
    prev = start_prev
    expected_seq = entries[0]["seq"] if entries else 1
    for i, e in enumerate(entries):
        if e["seq"] != expected_seq:
            return ChainReport(False, i, e["seq"], "sequence gap or reorder")
        if e.get("prev_hash") != prev:
            return ChainReport(False, i, e["seq"], "prev_hash mismatch")
        if compute_hash(prev, e) != e.get("hash"):
            return ChainReport(False, i, e["seq"], "entry content changed")
        prev = e["hash"]
        expected_seq += 1
    return ChainReport(True, len(entries))
