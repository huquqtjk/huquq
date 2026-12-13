"""Корҳои давравӣ (cron): супоридани кӯшишҳои вақташон гузашта, огоҳиномаҳои дарс ва имтиҳон.

    python manage.py maintenance --expire-attempts --remind
"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.academics.models import Assignment, Student
from apps.assessments import services as exam_services
from apps.assessments.models import Exam
from apps.core.models import Notification


class Command(BaseCommand):
    help = "Корҳои давравии система"

    def add_arguments(self, parser):
        parser.add_argument("--expire-attempts", action="store_true")
        parser.add_argument("--remind", action="store_true")

    def handle(self, *args, **o):
        if o["expire_attempts"]:
            n = exam_services.expire_overdue()
            self.stdout.write(f"Кӯшишҳои ба охир расида: {n}")
        if o["remind"]:
            now = timezone.now()
            soon = now + timedelta(hours=24)
            sent = 0
            for exam in Exam.objects.filter(is_published=True, starts_at__gt=now, starts_at__lte=soon):
                for uid in Student.objects.filter(group__in=exam.groups.all()).values_list("user_id", flat=True):
                    _, created = Notification.objects.get_or_create(
                        recipient_id=uid, kind=Notification.Kind.EXAM, link="/exams",
                        title=f"Пагоҳ имтиҳон: {exam.title}")
                    sent += int(created)
            for a in Assignment.objects.filter(is_published=True, due_at__gt=now, due_at__lte=soon, group__isnull=False):
                for st in Student.objects.filter(group=a.group).exclude(submissions__assignment=a):
                    _, created = Notification.objects.get_or_create(
                        recipient=st.user, kind=Notification.Kind.ASSIGNMENT, link=f"/assignments/{a.id}",
                        title=f"Мӯҳлати супориш наздик аст: {a.title}")
                    sent += int(created)
            self.stdout.write(f"Огоҳиномаҳо фиристода шуданд: {sent}")
