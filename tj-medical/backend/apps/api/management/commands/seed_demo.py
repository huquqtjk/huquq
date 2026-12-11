"""Load fictional demo data (shared/demo-data.json). Never run against a production database:
all names, numbers and records are invented for testing."""
import json
from datetime import datetime, time, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Consent, User
from apps.health import services as hs
from apps.health.models import AccessGrant, Appointment, MedicalRecord, Patient, Reminder
from apps.registry.models import DoctorProfile, Icd10Code, Institution
from core import policy, sections

CANDIDATES = [
    Path(settings.BASE_DIR).parent / "shared" / "demo-data.json",
    Path(settings.BASE_DIR) / "shared" / "demo-data.json",
]


class Command(BaseCommand):
    help = "Seed the database with fictional demo data for the prototype."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="allow when DEBUG is off (staging only)")

    def handle(self, *args, **opts):
        if not settings.DEBUG and not opts["force"]:
            raise CommandError("Refusing to seed demo data with DEBUG off. Use --force only on a staging server.")
        path = next((p for p in CANDIDATES if p.exists()), None)
        if not path:
            raise CommandError("shared/demo-data.json not found")
        data = json.loads(path.read_text(encoding="utf-8"))
        if User.objects.filter(username="superadmin").exists():
            self.stdout.write("Demo data already present - skipped.")
            return
        with transaction.atomic():
            self._seed(data)
        self.stdout.write(self.style.SUCCESS(f"Demo data loaded. Password for every demo account: {data['password']}"))

    def _seed(self, data):
        pw = data["password"]
        inst = {}
        for i in data["institutions"]:
            key = i.pop("key")
            inst[key] = Institution.objects.create(**i)
        Icd10Code.objects.bulk_create([Icd10Code(code=c, title_tj=tj, title_ru=ru, title_en=en, icd11_code=i11)
                                       for c, tj, ru, en, i11 in data["icd10"]])
        users = {}
        for s in data["staff"]:
            u = User.objects.create_user(s["username"], pw, role=s["role"], phone=s["phone"], first_name=s["first_name"],
                                         last_name=s["last_name"], patronymic=s.get("patronymic", ""),
                                         institution=inst.get(s.get("institution")), phone_verified=True,
                                         is_staff=s["role"] == policy.SUPER_ADMIN,
                                         is_superuser=s["role"] == policy.SUPER_ADMIN)
            if s.get("doctor"):
                d = s["doctor"]
                DoctorProfile.objects.create(user=u, institution=inst[s["institution"]], specialty=d["specialty"],
                                             license_number=d["license_number"], license_verified=True,
                                             license_expires=d.get("license_expires"))
            users[s["username"]] = u
        tz = timezone.get_current_timezone()
        for c in data["citizens"]:
            u = User.objects.create_user(c["phone"], pw, role=policy.CITIZEN, phone=c["phone"],
                                         first_name=c["first_name"], last_name=c["last_name"],
                                         patronymic=c.get("patronymic", ""), birth_date=c["birth_date"], sex=c["sex"],
                                         institution=inst.get(c.get("institution")), phone_verified=True,
                                         identity_status=c["identity"])
            Consent.objects.create(user=u, kind="data_processing", version="2026-01")
            if c["identity"] != "verified":
                continue
            pd = c.get("patient", {})
            p = Patient.objects.create(user=u, first_name=u.first_name, last_name=u.last_name, patronymic=u.patronymic,
                                       birth_date=c["birth_date"], sex=c["sex"], phone=u.phone,
                                       primary_institution=inst[c["institution"]], identity_verified_at=timezone.now(),
                                       identity_verified_by=users.get("registrar.mc5"), verification_method="demo",
                                       **pd)
            AccessGrant.objects.create(patient=p, grantee_institution=inst[c["institution"]], reason="treating")
            for r in c.get("records", []):
                author = users[r["author"]]
                clean = sections.validate(r["section"], r["data"], r.get("code"))
                if r["section"] == "lab_result":
                    for it in clean["items"]:
                        it["flag"] = sections.lab_flag(it.get("value"), it.get("ref_low"), it.get("ref_high"))
                created = timezone.make_aware(datetime.combine(datetime.fromisoformat(r["created"]).date(), time(10, 0)), tz)
                rec = MedicalRecord(patient=p, section=r["section"], data=clean, author=author,
                                    institution=author.doctor.institution, code=r.get("code") or "",
                                    code_system="ICD-10" if r.get("code") else "", display=hs._display(r["section"], clean),
                                    effective_date=hs._effective(r["section"], clean), created_at=created)
                hs._sign(rec)
                rec.save()
                if r["section"] == "medication" and clean.get("times") and (not clean.get("end") or clean["end"] >= "2026-12-01"):
                    Reminder.objects.create(patient=p, kind="medication", title=f"{clean['name']} {clean['dose']}",
                                            times=clean["times"], start_date=clean["start"], end_date=clean.get("end") or None,
                                            source_record_group=rec.group_id)
            for g in c.get("grants", []):
                start = timezone.now() - timedelta(days=g.get("days_ago", 0))
                AccessGrant.objects.create(patient=p, grantee_user=users[g["doctor"]], reason="consent", starts_at=start,
                                           expires_at=start + timedelta(hours=g["hours"]), created_by=u)
            for r in c.get("reminders", []):
                Reminder.objects.create(patient=p, **r)
            for a in c.get("appointments", []):
                Appointment.objects.create(patient=p, institution=inst[a["institution"]], doctor=users.get(a.get("doctor")),
                                           preferred_date=a["preferred_date"], preferred_time=a.get("preferred_time", ""),
                                           reason=a["reason"], specialty=a.get("specialty", ""), status=a.get("status", "requested"))
