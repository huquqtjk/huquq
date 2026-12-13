"""Ҳисобҳо ва маводи намоишӣ (DEMO) — аз маълумоти воқеӣ пурра ҷудо.

    python manage.py demo_data --create   # ҳисобҳои demo_* месозад (парол аз --password ё тасодуфӣ)
    python manage.py demo_data --remove   # ҳамаи маводи DEMO-ро нест мекунад

Ҳамаи сабтҳо бо пешванди «demo_» ва нишонаи origin="demo" қайд мешаванд ва дар интерфейс
бо нишони «DEMO» нишон дода мешаванд. Дар сервери истеҳсолӣ иҷро накунед.
"""
import secrets

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.academics.models import Student, StudyGroup, Subject, SubjectOffering
from apps.accounts.models import User
from apps.core import roles as R
from apps.faculty.models import Teacher

DEMO_USERS = [
    ("demo_admin", R.FACULTY_ADMIN, "Маъмур", "DEMO"),
    ("demo_dean", R.DEAN, "Декан", "DEMO"),
    ("demo_teacher", R.TEACHER, "Омӯзгор", "DEMO"),
    ("demo_librarian", R.LIBRARIAN, "Китобдор", "DEMO"),
    ("demo_student", R.STUDENT, "Донишҷӯ", "DEMO"),
]


class Command(BaseCommand):
    help = "Ҳисобҳои намоишии DEMO-ро месозад ё нест мекунад"

    def add_arguments(self, parser):
        parser.add_argument("--create", action="store_true")
        parser.add_argument("--remove", action="store_true")
        parser.add_argument("--password", default="")

    @transaction.atomic
    def handle(self, *args, **o):
        if o["remove"]:
            n = User.objects.filter(username__startswith="demo_").count()
            Teacher.objects.filter(origin="demo").delete()
            User.objects.filter(username__startswith="demo_").delete()
            self.stdout.write(self.style.SUCCESS(f"Маводи DEMO нест карда шуд ({n} корбар)."))
            return
        if not o["create"]:
            raise CommandError("--create ё --remove-ро интихоб кунед")
        password = o["password"] or secrets.token_urlsafe(12)
        for username, role, first, last in DEMO_USERS:
            u, _ = User.objects.get_or_create(username=username, defaults={
                "email": f"{username}@demo.invalid", "first_name": first, "last_name": last, "role": role})
            u.role = role
            u.set_password(password)
            u.save()
            if role == R.STUDENT:
                group = StudyGroup.objects.filter(code="3-АБВ").first()
                Student.objects.update_or_create(user=u, defaults={"group": group, "is_verified": True,
                                                                   "student_number": "DEMO-0001"})
            if role == R.TEACHER:
                t, _ = Teacher.objects.update_or_create(short_name="Омӯзгори намоишӣ (DEMO)", defaults={
                    "user": u, "origin": "demo", "full_name": "Омӯзгори намоишӣ (DEMO)"})
                subj = Subject.objects.filter(name="Криминалистика").first()
                off = SubjectOffering.objects.filter(subject=subj).first() if subj else None
                if off:
                    off.teachers.add(t)
        self.stdout.write(self.style.WARNING(
            f"Ҳисобҳои DEMO сохта шуданд: {', '.join(u for u, *_ in DEMO_USERS)}. Парол: {password}\n"
            "Пеш аз истифодаи воқеӣ: python manage.py demo_data --remove"))
