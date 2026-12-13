"""Сабти ҷадвали таҳлилшуда дар пойгоҳи додаҳо ва ҳисоби «Дарси имрӯза»."""
from datetime import time

from django.db import transaction
from django.utils import timezone

from apps.core.models import DataOrigin

from .models import (Course, ElectiveCourse, Lesson, Room, ScheduleEntry, ScheduleNote, Semester, StudyGroup, Subject,
                     SubjectOffering)
from .timetable import DAY_INDEX

COURSE_TITLES = {1: "Курси 1", 2: "Курси 2", 3: "Курси 3", 4: "Курси 4"}


def _t(s):
    h, m = map(int, s.split(":"))
    return time(h, m)


@transaction.atomic
def import_timetable(seed, semester: Semester, replace=True, source_title=""):
    """seed — натиҷаи timetable.build_seed (ё файли seed/*.json). Бармегардонад омори сабт."""
    from apps.faculty.models import Teacher

    source_title = source_title or seed.get("meta", {}).get("source", "Ҷадвали машғулиятҳои дарсӣ")
    stats = {"groups": 0, "subjects_created": 0, "teachers_created": 0, "entries": 0, "electives": 0}
    if replace:
        ScheduleEntry.objects.filter(semester=semester).delete()
        ElectiveCourse.objects.filter(semester=semester).delete()
        ScheduleNote.objects.filter(semester=semester).delete()

    courses = {}
    for n in range(1, 5):
        courses[n], _ = Course.objects.get_or_create(number=n, defaults={"title": COURSE_TITLES[n]})
    rooms = {code: Room.objects.get_or_create(code=code)[0] for code in seed.get("rooms", [])}

    groups = {}
    spec = seed.get("meta", {}).get("specialty_code", "")
    for g in seed["groups"]:
        obj, created = StudyGroup.objects.update_or_create(
            code=g["code"], defaults={"course": courses[g["course"]], "letters": g["letters"],
                                      "language": g["language"], "shift": g["shift"], "specialty_code": spec})
        groups[g["code"]] = obj
        stats["groups"] += int(created)

    subjects = {}
    for s in seed["subjects"]:
        obj, created = Subject.objects.get_or_create(name=s["name_tg"], defaults={
            "name_ru": s.get("name_ru", ""), "name_en": s.get("name_en", ""),
            "origin": DataOrigin.OFFICIAL, "source_title": source_title, "is_catalog_only": False})
        if not created:
            changed = False
            for f in ("name_ru", "name_en"):
                if s.get(f) and not getattr(obj, f):
                    setattr(obj, f, s[f])
                    changed = True
            if obj.is_catalog_only:
                obj.is_catalog_only = False
                changed = True
            if obj.origin == DataOrigin.PENDING:
                obj.origin, obj.source_title, changed = DataOrigin.OFFICIAL, source_title, True
            if changed:
                obj.save()
        subjects[s["name_tg"]] = obj
        stats["subjects_created"] += int(created)

    teachers = {}
    for t in seed["teachers"]:
        obj = Teacher.objects.filter(short_name=t["name"]).first()
        if obj is None:
            for alias in t.get("aliases", []):
                obj = Teacher.objects.filter(short_name=alias).first()
                if obj:
                    break
        if obj is None:
            obj = Teacher.objects.create(short_name=t["name"], aliases=t.get("aliases", []),
                                         title_hint=", ".join(t.get("title_hints", [])),
                                         origin=DataOrigin.OFFICIAL, source_title=source_title)
            stats["teachers_created"] += 1
        else:
            merged = sorted(set(obj.aliases or []) | set(t.get("aliases", [])))
            if merged != (obj.aliases or []):
                obj.aliases = merged
                obj.save(update_fields=["aliases"])
        teachers[t["name"]] = obj

    offering_teachers = {}
    for e in seed["entries"]:
        g = groups[e["group"]]
        entry = ScheduleEntry.objects.create(
            semester=semester, group=g, weekday=DAY_INDEX[e["day"]], start_time=_t(e["start"]),
            end_time=_t(e["end"]), room=rooms.get(e["room"]), subject=subjects[e["subject"]],
            subject_label=e.get("subject_label", ""), week_parity=e.get("week_parity", "all"),
            teacher_text=", ".join(t["name"] for t in e["teachers"]))
        ts = [teachers[t["name"]] for t in e["teachers"] if not t.get("group") and t["name"] in teachers]
        if ts:
            entry.teachers.set(ts)
        key = (e["subject"], g.course.number)
        offering_teachers.setdefault(key, {"teachers": set(), "langs": set()})
        offering_teachers[key]["teachers"].update(ts)
        offering_teachers[key]["langs"].add(g.language)
        stats["entries"] += 1

    for (subj_name, course_no), data in offering_teachers.items():
        off, _ = SubjectOffering.objects.update_or_create(
            subject=subjects[subj_name], course=courses[course_no], semester=semester,
            defaults={"languages": sorted(data["langs"]), "source": source_title})
        off.teachers.set(data["teachers"])

    for e in seed.get("electives", []):
        el = ElectiveCourse.objects.create(
            semester=semester, course=courses[e["course"]], title=e["title"], weekday=DAY_INDEX[e["day"]],
            start_time=_t(e["start"]), end_time=_t(e["end"]), room=rooms.get(e["room"]),
            teacher_text=", ".join(t["name"] for t in e["teachers"]))
        el.teachers.set([teachers[t["name"]] for t in e["teachers"] if t["name"] in teachers])
        stats["electives"] += 1

    for n in seed.get("notes", []):
        ScheduleNote.objects.create(semester=semester, courses=n.get("courses", []),
                                    weekday=DAY_INDEX.get(n.get("day")), text=n["text"])
    return stats


def today_for_student(student, day=None):
    """Маълумот барои блоки «Дарси имрӯза»: ҷадвали рӯз + нақшаи дарс (агар омӯзгор ворид карда бошад)."""
    day = day or timezone.localdate()
    if not student.group_id:
        return {"date": day, "group": None, "items": [], "message": "Гурӯҳи шумо ҳанӯз муайян нашудааст."}
    semester = Semester.objects.filter(is_current=True).first()
    weekday = day.weekday()
    parity = semester.week_parity(day) if semester else None
    entries = ScheduleEntry.objects.filter(semester=semester, group=student.group, weekday=weekday) \
        .select_related("subject", "room").prefetch_related("teachers").order_by("start_time")
    if parity:
        entries = entries.filter(week_parity__in=["all", parity])
    lessons = {(ls.subject_id): ls for ls in Lesson.objects.filter(
        date=day, is_published=True, subject__in=[e.subject_id for e in entries]).filter(
        models_q_group(student.group)).select_related("topic", "book", "teacher", "test")}
    items = []
    for e in entries:
        ls = lessons.get(e.subject_id)
        items.append({"entry": e, "lesson": ls})
    return {"date": day, "group": student.group, "parity": parity, "items": items}


def models_q_group(group):
    from django.db.models import Q

    return Q(group=group) | Q(group__isnull=True, course=group.course) | Q(group__isnull=True, course__isnull=True)
