"""Воридоти ҷадвали машғулиятҳо аз PDF ё JSON.

    python manage.py import_timetable --seed seed/timetable_2026_2027_s1.json
    python manage.py import_timetable --pdf jadval.pdf --layouts layouts.json --dry-run
"""
import json

from django.core.management.base import BaseCommand, CommandError

from apps.academics import services, timetable
from apps.academics.models import Semester


class Command(BaseCommand):
    help = "Ҷадвали расмии машғулиятҳоро ворид мекунад"

    def add_arguments(self, parser):
        parser.add_argument("--pdf")
        parser.add_argument("--seed")
        parser.add_argument("--layouts", help="JSON: {page_index: [[course, letters, lang], ...]}")
        parser.add_argument("--year", default="2026-2027")
        parser.add_argument("--semester", type=int, default=1)
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **o):
        if o["seed"]:
            with open(o["seed"], encoding="utf-8") as fh:
                seed = json.load(fh)
            warnings = []
        elif o["pdf"]:
            layouts = {}
            if o["layouts"]:
                with open(o["layouts"], encoding="utf-8") as fh:
                    layouts = {int(k): [tuple(g) for g in v] for k, v in json.load(fh).items()}
            entries, warnings = timetable.parse_pdf(o["pdf"], layouts=layouts)
            seed = timetable.build_seed(entries, meta={"source": o["pdf"]})
        else:
            raise CommandError("--pdf ё --seed лозим аст")
        for w in warnings:
            self.stdout.write(self.style.WARNING(w))
        self.stdout.write(f"Гурӯҳҳо: {len(seed['groups'])}, фанҳо: {len(seed['subjects'])}, "
                          f"омӯзгорон: {len(seed['teachers'])}, дарсҳо: {len(seed['entries'])}")
        if o["dry_run"]:
            return
        sem, _ = Semester.objects.get_or_create(academic_year=o["year"], number=o["semester"])
        stats = services.import_timetable(seed, sem, replace=True)
        self.stdout.write(self.style.SUCCESS(f"Сабт шуд: {stats}"))
