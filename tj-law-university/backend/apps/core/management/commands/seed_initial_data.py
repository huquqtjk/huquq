"""Пур кардани платформа бо маълумоти ибтидоӣ. Такроран иҷро шуданаш бехатар аст (idempotent).

    python manage.py seed_initial_data
    python manage.py seed_initial_data --skip-timetable
"""
import json
from datetime import date
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.academics.models import Course, Semester, Subject
from apps.academics.services import import_timetable
from apps.assessments.grading import DEFAULT_SCALE
from apps.assessments.models import GradeScale
from apps.core.models import SiteSetting
from apps.faculty.models import Department, Faculty, FacultyPage, LeadershipPosition, Specialty
from apps.languages.models import GrammarRule, LanguageCourse, LanguageLesson, LanguageLevel, Vocabulary
from apps.legislation.models import Legislation
from apps.practice.models import DocumentTemplate, LegalCase, SimulatorScenario
from apps.research_career.models import CareerGuide, CareerTrack
from seed import base, career, languages, practice

TIMETABLE_FILE = Path(settings.BASE_DIR) / "seed" / "timetable_2026_2027_s1.json"


def src(obj, pair, origin):
    obj.source_title, obj.source_url = pair
    obj.origin = origin


class Command(BaseCommand):
    help = "Маълумоти ибтидоии TJ LAW UNIVERSITY-ро ворид мекунад"

    def add_arguments(self, parser):
        parser.add_argument("--skip-timetable", action="store_true")

    @transaction.atomic
    def handle(self, *args, **opts):
        faculty = self.faculty()
        self.departments(faculty)
        self.specialties(faculty)
        sem = self.semester()
        if not opts["skip_timetable"]:
            self.timetable(sem)
        self.subjects_catalog()
        self.legislation()
        self.grade_scale()
        self.languages()
        self.practice()
        self.career()
        SiteSetting.objects.update_or_create(key="platform", defaults={"is_public": True, "value": {
            "name": "TJ LAW UNIVERSITY", "name_tg": "ФАКУЛТЕТИ ЭЛЕКТРОНИИ ҲУҚУҚШИНОСӢ",
            "faculty": "Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон"}})
        self.stdout.write(self.style.SUCCESS("Маълумоти ибтидоӣ ворид карда шуд."))

    # --- факултет
    def faculty(self):
        f = base.FACULTY
        faculty, _ = Faculty.objects.update_or_create(name=f["name"], defaults={
            "name_ru": f["name_ru"], "name_en": f["name_en"], "university": f["university"],
            "founded_year": f["founded_year"], "website": f["website"], "address": f["address"],
            "origin": "official", "source_title": f["source"][0], "source_url": f["source"][1]})
        for p in base.PAGES:
            FacultyPage.objects.update_or_create(slug=p["slug"], defaults={
                "faculty": faculty, "section": p["section"], "title": p["title"], "title_ru": p["title_ru"],
                "title_en": p["title_en"], "body": p["body"], "order": p["order"], "origin": p["origin"],
                "source_title": p["source"][0], "source_url": p["source"][1]})
        for pos in base.LEADERSHIP:
            LeadershipPosition.objects.update_or_create(faculty=faculty, title=pos["title"], defaults={
                "category": pos["category"], "person_name": pos["person_name"], "order": pos["order"],
                "origin": pos["origin"], "source_title": pos["source"][0], "source_url": pos["source"][1]})
        return faculty

    def departments(self, faculty):
        for i, (slug, name, ru, en) in enumerate(base.DEPARTMENTS, start=1):
            Department.objects.update_or_create(slug=slug, defaults={
                "faculty": faculty, "name": name, "name_ru": ru, "name_en": en, "order": i, "origin": "official",
                "source_title": base.SRC_PROGRAM[0], "source_url": base.SRC_PROGRAM[1]})

    def specialties(self, faculty):
        for code, name, ru, level, form in base.SPECIALTIES:
            Specialty.objects.update_or_create(faculty=faculty, name=name, level=level, study_form=form, defaults={
                "code": code, "name_ru": ru, "origin": "official",
                "source_title": base.SRC_PROGRAM[0], "source_url": base.SRC_PROGRAM[1]})

    # --- нимсола ва ҷадвал
    def semester(self):
        meta = json.loads(TIMETABLE_FILE.read_text(encoding="utf-8"))["meta"] if TIMETABLE_FILE.exists() else {}
        sem, _ = Semester.objects.update_or_create(academic_year="2026-2027", number=1, defaults={
            "is_current": True, "timetable_source": meta.get("source", ""), "approved_by": meta.get("approved_by", "")})
        for n, text in base.COURSE_INFO.items():
            Course.objects.update_or_create(number=n, defaults={"title": f"Курси {n}", "description": text})
        return sem

    def timetable(self, sem):
        seed = json.loads(TIMETABLE_FILE.read_text(encoding="utf-8"))
        stats = import_timetable(seed, sem, replace=True, source_title=base.SRC_TIMETABLE[0])
        self.stdout.write(f"Ҷадвал: {stats}")

    def subjects_catalog(self):
        for name, (ru, en) in base.SUBJECT_NAMES.items():
            s = Subject.objects.filter(name=name).first()
            if s and (not s.name_ru or not s.name_en):
                s.name_ru, s.name_en = s.name_ru or ru, s.name_en or en
                s.save()
        for name, mapped in base.CATALOG_SUBJECTS:
            if mapped:
                continue  # дар ҷадвали тасдиқшуда ҳаст
            ru, en = base.CATALOG_EN.get(name, ("", ""))
            Subject.objects.get_or_create(name=name, defaults={
                "name_ru": ru, "name_en": en, "is_catalog_only": True, "origin": "pending",
                "source_title": "Феҳристи ибтидоии фанҳо (бояд бо нақшаи таълимии тасдиқшудаи ДМТ мутобиқ карда шавад)"})

    def legislation(self):
        for item in base.LEGISLATION:
            pair = item.get("source", base.SRC_MMK)
            adopted = date.fromisoformat(item["adopted_on"]) if item.get("adopted_on") else None
            Legislation.objects.update_or_create(title=item["title"], defaults={
                "short_title": item["short_title"], "kind": item["kind"], "branch": item["branch"],
                "adopted_on": adopted, "issuing_body": item.get("issuing_body", ""), "order": item["order"],
                "status": "in_force", "origin": "pending", "source_title": pair[0], "source_url": pair[1]})

    def grade_scale(self):
        if GradeScale.objects.exists():
            return
        for letter, pct, pts, label in DEFAULT_SCALE:
            GradeScale.objects.create(letter=letter, min_percent=pct, points=pts, label=label)

    # --- забонҳо
    def languages(self):
        for c in languages.COURSES:
            course, _ = LanguageCourse.objects.update_or_create(code=c["code"], defaults={
                "title": c["title"], "native_title": c["native_title"], "description": c["description"],
                "is_rtl": c["is_rtl"], "order": c["order"]})
            for order, (code, title) in enumerate(languages.LEVELS[: languages.LEVELS_FOR[c["code"]]]):
                level, _ = LanguageLevel.objects.update_or_create(course=course, code=code,
                                                                  defaults={"title": title, "order": order})
                topics = languages.PLAN[c["code"]].get(code, [])
                for i, topic in enumerate(topics, start=1):
                    data = languages.LESSONS.get((c["code"], code, topic))
                    lesson, _ = LanguageLesson.objects.get_or_create(level=level, order=i, defaults={"title": topic})
                    if data:
                        for f in ("title", "grammar_rule", "explanation", "examples", "pronunciation", "reading_text",
                                  "reading_translation", "writing_exercise", "writing_answer", "speaking_exercise",
                                  "quiz"):
                            setattr(lesson, f, data[f])
                        lesson.status = "published"
                        lesson.origin = "pending"
                        lesson.source_title = languages.AUTHOR_NOTE
                        lesson.save()
                        lesson.vocabulary.all().delete()
                        for j, (word, tr, tg) in enumerate(data["vocabulary"]):
                            Vocabulary.objects.create(lesson=lesson, word=word, transcription=tr, translation_tg=tg,
                                                      order=j)
                        GrammarRule.objects.update_or_create(course=course, lesson=lesson, defaults={
                            "title": data["title"], "rule": data["grammar_rule"], "examples": data["examples"]})
                    elif lesson.status != "published":
                        lesson.title = topic
                        lesson.save()
                LanguageLesson.objects.get_or_create(level=level, order=99, defaults={
                    "title": f"Имтиҳони ҷамъбастии сатҳи {code}", "is_final_exam": True, "status": "planned"})

    # --- амалия, симулятор, шаблонҳо
    def practice(self):
        subjects = {s.name: s for s in Subject.objects.all()}
        for c in practice.CASES:
            LegalCase.objects.update_or_create(title=c["title"], defaults={
                "branch": c["branch"], "difficulty": c["difficulty"], "subject": subjects.get(c.get("subject")),
                "facts": c["facts"], "tasks": c["tasks"], "analysis_steps": c["analysis_steps"],
                "model_answer": c["model_answer"], "legal_commentary": c["legal_commentary"],
                "article_refs_text": c.get("article_refs_text", ""), "author": practice.AUTHOR,
                "origin": "pending", "source_title": practice.AUTHOR})
        for s in practice.SIMULATOR:
            SimulatorScenario.objects.update_or_create(title=s["title"], defaults={
                "body": s["body"], "module": s["module"], "description": s["description"], "steps": s["steps"],
                "difficulty": s["difficulty"], "order": s["order"], "origin": "pending", "source_title": practice.AUTHOR})
        for t in practice.TEMPLATES:
            DocumentTemplate.objects.update_or_create(title=t["title"], defaults={
                "category": t["category"], "description": t.get("description", ""), "body": t["body"],
                "fields": t["fields"], "guidance": t.get("guidance", ""), "origin": "pending",
                "source_title": practice.AUTHOR})

    def career(self):
        subjects = {s.name: s for s in Subject.objects.all()}
        for t in career.TRACKS:
            obj, _ = CareerTrack.objects.update_or_create(profession=t["profession"], defaults={
                "title": t["title"], "overview": t["overview"], "duties": t["duties"], "skills": t["skills"],
                "path": t["path"], "legal_basis_note": t["legal_basis_note"], "order": t["order"],
                "origin": "pending", "source_title": "Маводи таълимии TJ LAW UNIVERSITY"})
            obj.related_subjects.set([subjects[n] for n in t["subjects"] if n in subjects])
        for g in career.GUIDES:
            CareerGuide.objects.update_or_create(topic=g["topic"], defaults={
                "title": g["title"], "body": g["body"], "order": g["order"], "origin": "pending",
                "source_title": "Маводи таълимии TJ LAW UNIVERSITY"})
