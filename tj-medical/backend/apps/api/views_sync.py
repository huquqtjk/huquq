"""Offline synchronisation: ``pull`` returns changes since a cursor; ``push`` applies queued
offline operations with idempotency and conflict detection (rules in core.sync_logic)."""
import uuid
from datetime import datetime

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.health import services as hs
from apps.health.models import Appointment, MedicalRecord, Patient, Reminder, SyncError, SyncOp
from apps.registry.models import Institution
from core import policy, sync_logic
from core.sections import ValidationError as SectionError
from core.versioning import VersioningError

from .common import error, lang_of
from .views_citizen import appointment_out

MAX_OPS = 200


def _cursor(request):
    raw = request.query_params.get("cursor")
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw)
        return dt if dt.tzinfo else timezone.make_aware(dt)
    except ValueError:
        return None


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def pull(request):
    user, since, lang = request.user, _cursor(request), lang_of(request)
    now = timezone.now()
    out = {"cursor": now.isoformat(), "full": since is None, "records": [], "reminders": [], "appointments": [],
           "notifications": [], "patient": None}
    if user.role == policy.CITIZEN:
        p = getattr(user, "patient", None)
        if p and user.identity_status == "verified":
            recs = MedicalRecord.objects.filter(patient=p).select_related("author", "institution")
            if since:
                recs = recs.filter(created_at__gt=since)
            else:
                recs = recs.filter(is_current=True)
            out["records"] = [hs.record_out(r, lang) for r in recs]
            rem = p.reminders.all() if since else p.reminders.filter(deleted=False)
            if since:
                rem = rem.filter(updated_at__gt=since)
            out["reminders"] = [{"id": str(r.id), "version": r.version, "deleted": r.deleted, **r.as_sync_data()} for r in rem]
            appts = p.appointments.select_related("institution", "doctor", "patient")
            if since:
                appts = appts.filter(updated_at__gt=since)
            out["appointments"] = [appointment_out(a, lang) for a in appts[:200]]
            out["patient"] = hs.patient_out(p, lang)
            out["emergency"] = hs.emergency_out(p, lang)
    notes = user.notifications.all()
    if since:
        notes = notes.filter(created_at__gt=since)
    out["notifications"] = [{"id": n.pk, "kind": n.kind, "title": n.title, "body": n.body, "data": n.data,
                             "created_at": n.created_at.isoformat(), "read": n.read_at is not None} for n in notes[:100]]
    return Response(out)


def _apply(user, op: sync_logic.Op) -> sync_logic.Outcome:
    patient = getattr(user, "patient", None) if user.role == policy.CITIZEN else None

    if op.entity == "reminder":
        if patient is None:
            return sync_logic.Outcome(sync_logic.REJECTED, "not a patient")
        row = None
        if op.entity_id:
            try:
                row = Reminder.objects.select_for_update().filter(pk=uuid.UUID(str(op.entity_id)), patient=patient).first()
            except ValueError:
                return sync_logic.Outcome(sync_logic.REJECTED, "entity_id must be a UUID")
        server = sync_logic.ServerState(row.version, row.as_sync_data(), row.deleted) if row else None
        out = sync_logic.decide(op, server, set())
        if out.status != sync_logic.APPLIED:
            return out
        if op.kind == "create":
            p = op.payload
            extra = {}
            if op.entity_id:
                try:
                    extra["id"] = uuid.UUID(str(op.entity_id))
                except ValueError:
                    return sync_logic.Outcome(sync_logic.REJECTED, "entity_id must be a UUID")
            kind = p.get("kind") if p.get("kind") in dict(Reminder.KINDS) else "other"
            row = Reminder.objects.create(patient=patient, kind=kind, title=str(p.get("title", ""))[:200] or "—",
                                          times=[str(t)[:5] for t in (p.get("times") or [])][:6],
                                          active=p.get("active", True) is not False, **extra)
        elif op.kind == "delete":
            row.deleted, row.version = True, out.version
            row.save()
        else:
            for k in ("title", "times", "active", "end_date"):
                if k in out.data:
                    setattr(row, k, out.data[k])
            row.version = out.version
            row.save()
        return sync_logic.Outcome(out.status, out.reason, {"id": str(row.id), **row.as_sync_data()}, row.version)

    if op.entity == "appointment" and op.kind == "create":
        if patient is None:
            return sync_logic.Outcome(sync_logic.REJECTED, "not a patient")
        p = op.payload
        inst = Institution.objects.filter(pk=p.get("institution_id"), is_active=True).first()
        if not inst or not p.get("preferred_date") or not p.get("reason"):
            return sync_logic.Outcome(sync_logic.REJECTED, "invalid appointment")
        a = Appointment.objects.create(patient=patient, institution=inst, preferred_date=p["preferred_date"],
                                       preferred_time=str(p.get("preferred_time", ""))[:5], reason=str(p["reason"])[:300])
        return sync_logic.Outcome(sync_logic.APPLIED, data={"id": str(a.id)}, version=1)

    if op.entity == "notification_read":
        user.notifications.filter(pk=op.entity_id, read_at__isnull=True).update(read_at=timezone.now())
        return sync_logic.Outcome(sync_logic.APPLIED)

    if op.entity == "record" and user.role == policy.DOCTOR:
        if op.kind == "create":
            pt = Patient.objects.filter(pk=op.payload.get("patient_id")).first()
            section = op.payload.get("section")
            if not pt:
                return sync_logic.Outcome(sync_logic.REJECTED, "patient not found")
            allowed = policy.can_write(hs.decide(user, pt), section)
            out = sync_logic.decide(op, None, set(), allowed=allowed)
            if out.status != sync_logic.APPLIED:
                return out
            try:
                rec = hs.create_record(user, pt, section, op.payload.get("data") or {}, code=op.payload.get("code"),
                                       client_op_id=op.client_op_id)
            except SectionError as e:
                return sync_logic.Outcome(sync_logic.REJECTED, "validation: " + str(e))
            return sync_logic.Outcome(sync_logic.APPLIED, data=hs.record_out(rec), version=1)
        if op.kind == "update":
            cur = MedicalRecord.objects.select_related("patient").filter(group_id=op.entity_id, is_current=True).first()
            if not cur:
                return sync_logic.Outcome(sync_logic.REJECTED, "record not found")
            allowed = policy.can_write(hs.decide(user, cur.patient), cur.section)
            out = sync_logic.decide(op, sync_logic.ServerState(cur.version, cur.data), set(), allowed=allowed)
            if out.status == sync_logic.CONFLICT:
                # medical records are never auto-merged: the doctor must review the newer version
                return sync_logic.Outcome(sync_logic.CONFLICT, "record changed on server", hs.record_out(cur), cur.version)
            if out.status != sync_logic.APPLIED:
                return out
            try:
                rec = hs.correct_record(user, cur, {**cur.data, **op.payload.get("data", {})},
                                        str(op.payload.get("reason", "")))
            except (SectionError, VersioningError) as e:
                return sync_logic.Outcome(sync_logic.REJECTED, str(e))
            return sync_logic.Outcome(sync_logic.APPLIED, data=hs.record_out(rec), version=rec.version)

    return sync_logic.Outcome(sync_logic.REJECTED, "unsupported operation")


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def push(request):
    ops = request.data.get("ops") or []
    if not isinstance(ops, list) or len(ops) > MAX_OPS:
        return error("ops_invalid", detail=f"list of at most {MAX_OPS} operations")
    results = []
    for raw in ops:
        try:
            op = sync_logic.Op(client_op_id=str(raw["client_op_id"])[:64], kind=raw["kind"], entity=raw["entity"],
                               entity_id=raw.get("entity_id"), base_version=raw.get("base_version"),
                               payload=raw.get("payload") or {}, base_snapshot=raw.get("base_snapshot"))
        except (KeyError, TypeError):
            results.append({"client_op_id": str((raw or {}).get("client_op_id", "")), "status": "rejected",
                            "reason": "malformed"})
            continue
        prior = SyncOp.objects.filter(user=request.user, client_op_id=op.client_op_id).first()
        if prior:
            results.append({"client_op_id": op.client_op_id, "status": sync_logic.DUPLICATE, **prior.result})
            continue
        try:
            with transaction.atomic():
                out = _apply(request.user, op)
                body = {"reason": out.reason, "data": out.data, "version": out.version,
                        "conflicting_fields": out.conflicting_fields}
                if out.status == sync_logic.APPLIED:
                    SyncOp.objects.create(user=request.user, client_op_id=op.client_op_id, entity=op.entity,
                                          status=out.status, result=body)
        except IntegrityError:
            out = sync_logic.Outcome(sync_logic.DUPLICATE, "already applied")
            body = {"reason": out.reason}
        if out.status in (sync_logic.CONFLICT, sync_logic.REJECTED):
            SyncError.objects.create(user=request.user, client_op_id=op.client_op_id, entity=op.entity,
                                     status=out.status, reason=out.reason[:300])
        results.append({"client_op_id": op.client_op_id, "status": out.status, **body})
    return Response({"results": results, "server_time": timezone.now().isoformat()})


