"""Боркунии матни расмии санад аз файл (txt/html/pdf), ки аз mmk.tj гирифта шудааст.

    python manage.py load_legislation_text --id 2 --file kodeksi_jinoyati.pdf --revision-date 2025-12-01
"""
from datetime import date

from django.core.management.base import BaseCommand, CommandError

from apps.legislation.models import Legislation
from apps.legislation.services import load_text, text_from_upload


class Command(BaseCommand):
    help = "Матни санадро бор карда ба моддаҳо ҷудо мекунад"

    def add_arguments(self, parser):
        parser.add_argument("--id", type=int, required=True)
        parser.add_argument("--file", required=True)
        parser.add_argument("--revision-date", default="")

    def handle(self, *args, **o):
        leg = Legislation.objects.filter(pk=o["id"]).first()
        if leg is None:
            raise CommandError("Санад ёфт нашуд")
        with open(o["file"], "rb") as fh:  # объекти файл .name ва .read() дорад
            text = text_from_upload(fh)
        rev = date.fromisoformat(o["revision_date"]) if o["revision_date"] else None
        stats = load_text(leg, text, revision_date=rev)
        self.stdout.write(self.style.SUCCESS(f"{leg}: {stats}"))
