"""Offline synchronisation rules.

Clients queue operations while offline. Each operation has a client-generated id (makes
retries idempotent) and, for updates, the ``base_version`` it was edited from. On push the
server decides per operation:

* ``applied``   - accepted, new version returned.
* ``duplicate`` - this op id was already applied (network retry); previous result returned.
* ``conflict``  - the entity changed on the server since ``base_version``. If the client
                  also sent its base snapshot the server tries a field-level three-way merge;
                  otherwise (or on overlapping edits) the client must resolve.
* ``rejected``  - not allowed (permission revoked meanwhile, validation failed, ...).
"""
from __future__ import annotations

from dataclasses import dataclass, field

APPLIED, DUPLICATE, CONFLICT, REJECTED = "applied", "duplicate", "conflict", "rejected"
OP_KINDS = ("create", "update", "delete")


@dataclass
class Op:
    client_op_id: str
    kind: str
    entity: str
    entity_id: str | None = None
    base_version: int | None = None
    payload: dict = field(default_factory=dict)
    base_snapshot: dict | None = None


@dataclass
class ServerState:
    version: int
    data: dict
    deleted: bool = False


@dataclass
class Outcome:
    status: str
    reason: str = ""
    data: dict | None = None
    version: int | None = None
    conflicting_fields: list[str] = field(default_factory=list)


def three_way_merge(base: dict, local: dict, remote: dict) -> tuple[dict, list[str]]:
    """Merge field by field. A field changed on only one side takes that side's value;
    changed on both sides to different values is a conflict (remote kept, field reported)."""
    merged, conflicts = dict(remote), []
    for key in set(base) | set(local) | set(remote):
        b, l, r = base.get(key), local.get(key), remote.get(key)
        if l == r:
            continue
        if l != b and r == b:
            if key in local:
                merged[key] = l
            else:
                merged.pop(key, None)
        elif l != b and r != b:
            conflicts.append(key)
    return merged, sorted(conflicts)


def decide(op: Op, server: ServerState | None, applied_op_ids: set[str], allowed: bool = True) -> Outcome:
    if op.client_op_id in applied_op_ids:
        return Outcome(DUPLICATE, "already applied")
    if op.kind not in OP_KINDS:
        return Outcome(REJECTED, "unknown operation")
    if not allowed:
        return Outcome(REJECTED, "permission denied")

    if op.kind == "create":
        if server is not None:
            return Outcome(REJECTED, "entity already exists")
        return Outcome(APPLIED, data=dict(op.payload), version=1)

    if server is None or server.deleted:
        return Outcome(REJECTED, "entity not found or deleted")

    if op.base_version == server.version:
        if op.kind == "delete":
            return Outcome(APPLIED, data=None, version=server.version + 1)
        return Outcome(APPLIED, data={**server.data, **op.payload}, version=server.version + 1)

    # server moved on while the client was offline
    if op.kind == "update" and op.base_snapshot is not None:
        local = {**op.base_snapshot, **op.payload}
        merged, conflicts = three_way_merge(op.base_snapshot, local, server.data)
        if not conflicts:
            return Outcome(APPLIED, "auto-merged", merged, server.version + 1)
        return Outcome(CONFLICT, "concurrent edits", server.data, server.version, conflicts)
    return Outcome(CONFLICT, "server version changed", server.data, server.version)
