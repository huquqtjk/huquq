#!/usr/bin/env python3
"""Маълумоти версияи мустақил (бе сервер) аз ҳамон манбаъҳое, ки `seed_initial_data` истифода мебарад.

Натиҷа — `standalone/build/data.json`: ҷадвалҳо бо ҳамон майдонҳое, ки сериализаторҳои API медиҳанд.
Ҳеҷ маълумоти нав ихтироъ намешавад: факултет, кафедраҳо ва ҷадвал аз манбаъҳои расмӣ, маводи таълимӣ
бо ҳамон нишонаи «pending» (интизори санҷиши кафедра), ки дар сервер дорад.

Иҷро: python3 standalone/build_data.py
"""
import ast
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
sys.path.insert(0, str(BACKEND))

from seed import base, career, languages, practice  # noqa: E402

TIMETABLE = json.loads((BACKEND / "seed" / "timetable_2026_2027_s1.json").read_text(encoding="utf-8"))
DAY_INDEX = {"monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3, "friday": 4, "saturday": 5, "sunday": 6}
WEEKDAYS = ["Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе", "Якшанбе"]
SEMESTER_LABEL = "2026-2027, нимсолаи 1"


def choices():
    """Номҳои интихобҳо (TextChoices) аз models.py — то нишонаҳо бо сервер якхела бошанд."""
    out = {}
    for path in (BACKEND / "apps").glob("*/models.py"):
        app = path.parent.name
        tree = ast.parse(path.read_text(encoding="utf-8"))

        def walk(node, prefix):
            for item in getattr(node, "body", []):
                if not isinstance(item, ast.ClassDef):
                    continue
                bases = [getattr(b, "attr", getattr(b, "id", "")) for b in item.bases]
                if "TextChoices" in bases:
                    vals = {}
                    for a in item.body:
                        if isinstance(a, ast.Assign) and isinstance(a.value, ast.Tuple) and len(a.value.elts) == 2:
                            v, label = (ast.literal_eval(e) for e in a.value.elts)
                            vals[v] = label
                    out[f"{app}.{prefix}{item.name}"] = vals
                walk(item, f"{prefix}{item.name}.")

        walk(tree, "")
    return out


def slugify(value):
    """Мисли django.utils.text.slugify(allow_unicode=True)."""
    value = unicodedata.normalize("NFKC", str(value))
    value = re.sub(r"[^\w\s-]", "", value.lower())
    return re.sub(r"[-\s]+", "-", value).strip("-_")


def src(pair):
    return {"source_title": pair[0], "source_url": pair[1], "verified_at": None}


def main():
    C = choices()
    meta = TIMETABLE["meta"]
    tt_src = base.SRC_TIMETABLE[0]

    faculty = {"id": 1, "name": base.FACULTY["name"], "name_ru": base.FACULTY["name_ru"], "name_en": base.FACULTY["name_en"],
               "university": base.FACULTY["university"], "founded_year": base.FACULTY["founded_year"],
               "address": base.FACULTY["address"], "phone": "", "email": "", "website": base.FACULTY["website"], "logo": None,
               "origin": "official", **src(base.FACULTY["source"])}
    pages = [{"id": i, "faculty": 1, "section": p["section"], "slug": p["slug"], "title": p["title"], "title_ru": p["title_ru"],
              "title_en": p["title_en"], "body": p["body"], "body_ru": "", "body_en": "", "order": p["order"],
              "is_published": True, "origin": p["origin"], **src(p["source"])} for i, p in enumerate(base.PAGES, start=1)]
    leadership = [{"id": i, "faculty": 1, "category": p["category"], "title": p["title"], "person_name": p["person_name"],
                   "teacher": None, "reception_hours": "", "room": "", "phone": "", "email": "", "order": p["order"],
                   "origin": p["origin"], **src(p["source"])} for i, p in enumerate(base.LEADERSHIP, start=1)]
    departments = [{"id": i, "faculty": 1, "name": n, "name_ru": ru, "name_en": en, "slug": slug, "head": None, "head_name": None,
                    "founded_year": None, "research_area": "", "description": "", "programs": "", "room": "", "phone": "",
                    "email": "", "order": i, "origin": "official", **src(base.SRC_PROGRAM)}
                   for i, (slug, n, ru, en) in enumerate(base.DEPARTMENTS, start=1)]
    specialties = [{"id": i, "faculty": 1, "code": code, "name": n, "name_ru": ru, "name_en": "", "level": lv, "study_form": f,
                    "duration_years": None, "description": "", "curriculum_file": None, "origin": "official", **src(base.SRC_PROGRAM)}
                   for i, (code, n, ru, lv, f) in enumerate(base.SPECIALTIES, start=1)]
    courses = [{"id": n, "number": n, "title": f"Курси {n}", "description": base.COURSE_INFO[n], "learning_outcomes": ""}
               for n in range(1, 5)]
    semester = {"id": 1, "academic_year": "2026-2027", "number": 1, "start_date": None, "end_date": None,
                "numerator_week_start": None, "is_current": True, "timetable_source": meta.get("source", ""),
                "approved_by": meta.get("approved_by", "")}

    rooms = [{"id": i, "code": code, "building": "", "capacity": None} for i, code in enumerate(TIMETABLE["rooms"], start=1)]
    room_id = {r["code"]: r["id"] for r in rooms}
    groups = [{"id": i, "code": g["code"], "course": g["course"], "course_number": g["course"], "specialty": None,
               "specialty_code": meta.get("specialty_code", ""), "letters": g["letters"], "language": g["language"],
               "shift": g["shift"], "student_count": 0} for i, g in enumerate(TIMETABLE["groups"], start=1)]
    group_by_code = {g["code"]: g for g in groups}

    teachers = []
    for i, t in enumerate(TIMETABLE["teachers"], start=1):
        teachers.append({"id": i, "user": None, "full_name": "", "short_name": t["name"], "display_name": t["name"],
                         "aliases": t.get("aliases", []), "photo": None, "academic_degree": "", "academic_title": "",
                         "position": "", "title_hint": ", ".join(t.get("title_hints", [])), "department": None,
                         "biography": "", "research_areas": "", "email": "", "phone": "", "is_active": True,
                         "origin": "official", "source_title": tt_src, "source_url": "", "verified_at": None})
    teacher_id = {t["short_name"]: t["id"] for t in teachers}

    subjects, used_slugs = [], set()

    def add_subject(name, ru, en, catalog_only, origin, source_title):
        slug = base_slug = slugify(en or name) or f"s{len(subjects) + 1}"
        k = 2
        while slug in used_slugs:
            slug, k = f"{base_slug}-{k}", k + 1
        used_slugs.add(slug)
        s = {"id": len(subjects) + 1, "name": name, "name_ru": ru, "name_en": en, "slug": slug, "department": None,
             "goals": "", "expected_outcomes": "", "syllabus": "", "syllabus_file": None, "main_book": None,
             "additional_books": [], "scientific_sources": "", "final_exam_info": "", "credits": None, "hours_total": None,
             "is_catalog_only": catalog_only, "offerings": [], "origin": origin, "source_title": source_title,
             "source_url": "", "verified_at": None}
        subjects.append(s)
        return s

    subject_by_name = {}
    for s in TIMETABLE["subjects"]:
        ru, en = s.get("name_ru", ""), s.get("name_en", "")
        if not (ru and en):
            ru2, en2 = base.SUBJECT_NAMES.get(s["name_tg"], ("", ""))
            ru, en = ru or ru2, en or en2
        subject_by_name[s["name_tg"]] = add_subject(s["name_tg"], ru, en, False, "official", tt_src)

    schedule, offerings = [], {}
    for i, e in enumerate(TIMETABLE["entries"], start=1):
        g = group_by_code[e["group"]]
        subj = subject_by_name[e["subject"]]
        tids = [teacher_id[t["name"]] for t in e["teachers"] if not t.get("group") and t["name"] in teacher_id]
        wd = DAY_INDEX[e["day"]]
        schedule.append({"id": i, "semester": 1, "group": g["id"], "weekday": wd, "start_time": e["start"] + ":00",
                         "end_time": e["end"] + ":00", "room": room_id.get(e["room"]), "subject": subj["id"],
                         "subject_label": e.get("subject_label", ""), "teachers": tids,
                         "teacher_text": ", ".join(t["name"] for t in e["teachers"]),
                         "week_parity": e.get("week_parity", "all"), "lesson_type": ""})
        key = (subj["id"], g["course"])
        off = offerings.setdefault(key, {"teachers": [], "langs": set()})
        off["teachers"] += [t for t in tids if t not in off["teachers"]]
        off["langs"].add(g["language"])
    for n, ((sid, course_no), data) in enumerate(sorted(offerings.items()), start=1):
        subjects[sid - 1]["offerings"].append({"id": n, "subject": sid, "course": course_no, "course_number": course_no,
                                               "semester": 1, "semester_label": SEMESTER_LABEL, "teachers": data["teachers"],
                                               "languages": sorted(data["langs"]), "hours_lecture": None, "hours_seminar": None,
                                               "hours_independent": None, "control_form": "", "source": tt_src})

    # Феҳристи ибтидоии фанҳо (танҳо онҳое, ки дар ҷадвали тасдиқшуда нестанд)
    for name, mapped in base.CATALOG_SUBJECTS:
        if mapped or name in subject_by_name:
            continue
        ru, en = base.CATALOG_EN.get(name, ("", ""))
        subject_by_name[name] = add_subject(
            name, ru, en, True, "pending",
            "Феҳристи ибтидоии фанҳо (бояд бо нақшаи таълимии тасдиқшудаи ДМТ мутобиқ карда шавад)")

    electives = []
    for i, e in enumerate(TIMETABLE.get("electives", []), start=1):
        electives.append({"id": i, "semester": 1, "course": e["course"], "course_number": e["course"], "title": e["title"],
                          "weekday": DAY_INDEX[e["day"]], "start_time": e["start"] + ":00", "end_time": e["end"] + ":00",
                          "room": room_id.get(e["room"]), "room_code": e["room"] or None,
                          "teachers": [teacher_id[t["name"]] for t in e["teachers"] if t["name"] in teacher_id],
                          "teacher_text": ", ".join(t["name"] for t in e["teachers"])})
    notes = [{"id": i, "semester": 1, "courses": n.get("courses", []), "weekday": DAY_INDEX.get(n.get("day")), "text": n["text"]}
             for i, n in enumerate(TIMETABLE.get("notes", []), start=1)]

    kinds, statuses = C["legislation.Legislation.Kind"], C["legislation.Legislation.Status"]
    legislation = []
    for i, item in enumerate(base.LEGISLATION, start=1):
        pair = item.get("source", base.SRC_MMK)
        legislation.append({"id": i, "title": item["title"], "short_title": item["short_title"], "title_ru": "",
                            "kind": item["kind"], "kind_label": kinds.get(item["kind"], item["kind"]), "branch": item["branch"],
                            "number": "", "adopted_on": item.get("adopted_on"), "effective_on": None, "status": "in_force",
                            "status_label": statuses["in_force"], "repealed_on": None, "replaced_by": None,
                            "issuing_body": item.get("issuing_body", ""), "official_publication": "", "language": "tg",
                            "text_revision_date": None, "is_text_loaded": False, "order": item["order"], "article_count": 0,
                            "has_pdf": False, "origin": "pending", **src(pair)})

    lang_courses, lang_levels, lang_lessons = [], [], []
    for ci, c in enumerate(languages.COURSES, start=1):
        lang_courses.append({"id": ci, "code": c["code"], "title": c["title"], "native_title": c["native_title"],
                             "description": c["description"], "is_rtl": c["is_rtl"], "order": c["order"]})
        for order, (code, title) in enumerate(languages.LEVELS[: languages.LEVELS_FOR[c["code"]]]):
            level = {"id": len(lang_levels) + 1, "course": ci, "code": code, "title": title, "description": "", "order": order}
            lang_levels.append(level)
            topics = languages.PLAN[c["code"]].get(code, [])
            items = [(i, topic) for i, topic in enumerate(topics, start=1)] + [(99, None)]
            for i, topic in items:
                data = languages.LESSONS.get((c["code"], code, topic)) if topic else None
                lesson = {"id": len(lang_lessons) + 1, "level": level["id"], "order": i, "status": "planned",
                          "is_final_exam": topic is None, "grammar_rule": "", "explanation": "", "examples": [],
                          "pronunciation": "", "reading_text": "", "reading_translation": "", "writing_exercise": "",
                          "writing_answer": "", "speaking_exercise": "", "quiz": [], "audio": None, "vocabulary": [],
                          "grammar_rules": [], "origin": "pending", "source_title": "",
                          "title": topic if topic else f"Имтиҳони ҷамъбастии сатҳи {code}"}
                if data:
                    for f in ("title", "grammar_rule", "explanation", "examples", "pronunciation", "reading_text",
                              "reading_translation", "writing_exercise", "writing_answer", "speaking_exercise", "quiz"):
                        lesson[f] = data[f]
                    lesson["status"] = "published"
                    lesson["source_title"] = languages.AUTHOR_NOTE
                    lesson["vocabulary"] = [{"id": lesson["id"] * 100 + j, "lesson": lesson["id"], "word": w, "transcription": tr,
                                             "translation_tg": tg, "example": "", "example_tg": "", "audio": None, "order": j}
                                            for j, (w, tr, tg) in enumerate(data["vocabulary"])]
                    lesson["grammar_rules"] = [{"id": lesson["id"], "course": ci, "lesson": lesson["id"], "title": data["title"],
                                                "rule": data["grammar_rule"], "examples": data["examples"]}]
                lang_lessons.append(lesson)

    branch_l, diff_l = C["practice.LegalCase.Branch"], C["practice.Difficulty"]
    cases = [{"id": i, "title": c["title"], "branch": c["branch"], "branch_label": branch_l.get(c["branch"], c["branch"]),
              "difficulty": c["difficulty"], "difficulty_label": diff_l[c["difficulty"]],
              "subject": subject_by_name[c["subject"]]["id"] if c.get("subject") in subject_by_name else None,
              "facts": c["facts"], "tasks": c["tasks"], "analysis_steps": c["analysis_steps"], "model_answer": c["model_answer"],
              "legal_commentary": c["legal_commentary"], "article_refs_text": c.get("article_refs_text", ""), "articles": [],
              "author": practice.AUTHOR, "is_published": True, "origin": "pending", "source_title": practice.AUTHOR,
              "source_url": "", "verified_at": None} for i, c in enumerate(practice.CASES, start=1)]
    body_l = C["practice.SimulatorScenario.Body"]
    simulator = [{"id": i, "body": s["body"], "body_label": body_l[s["body"]], "module": s["module"], "title": s["title"],
                  "description": s["description"], "difficulty": s["difficulty"], "steps": s["steps"], "order": s["order"],
                  "is_published": True, "origin": "pending", "source_title": practice.AUTHOR, "source_url": "", "verified_at": None}
                 for i, s in enumerate(practice.SIMULATOR, start=1)]
    cat_l = C["practice.DocumentTemplate.Category"]
    templates = [{"id": i, "category": t["category"], "category_label": cat_l[t["category"]], "title": t["title"],
                  "description": t.get("description", ""), "body": t["body"], "fields": t["fields"],
                  "guidance": t.get("guidance", ""), "is_published": True, "origin": "pending", "source_title": practice.AUTHOR,
                  "source_url": "", "verified_at": None} for i, t in enumerate(practice.TEMPLATES, start=1)]

    prof_l = C["research_career.CareerTrack.Profession"]
    material = "Маводи таълимии TJ LAW UNIVERSITY"
    tracks = [{"id": i, "profession": t["profession"], "profession_label": prof_l.get(t["profession"], t["profession"]),
               "title": t["title"], "overview": t["overview"], "duties": t["duties"], "skills": t["skills"], "path": t["path"],
               "legal_basis_note": t["legal_basis_note"],
               "related_subjects": [subject_by_name[n]["id"] for n in t["subjects"] if n in subject_by_name],
               "order": t["order"], "origin": "pending", "source_title": material, "source_url": "", "verified_at": None}
              for i, t in enumerate(career.TRACKS, start=1)]
    guides = [{"id": i, "topic": g["topic"], "title": g["title"], "body": g["body"], "order": g["order"], "origin": "pending",
               "source_title": material, "source_url": "", "verified_at": None} for i, g in enumerate(career.GUIDES, start=1)]

    from decimal import Decimal  # noqa: F401 — барои eval-и DEFAULT_SCALE лозим нест
    scale_src = (BACKEND / "apps" / "assessments" / "grading.py").read_text(encoding="utf-8")
    grade_scale = [{"id": i, "letter": m[0], "min_percent": m[1], "points": m[2], "label": m[3]}
                   for i, m in enumerate(re.findall(r'\("([A-F][+-]?x?)", Decimal\("([\d.]+)"\), Decimal\("([\d.]+)"\), "([^"]+)"\)',
                                                    scale_src), start=1)]

    data = {
        "meta": {**meta, "semester_label": SEMESTER_LABEL, "weekdays": WEEKDAYS},
        "choices": C, "faculty": faculty, "pages": pages, "leadership": leadership, "departments": departments,
        "specialties": specialties, "courses": courses, "semester": semester, "rooms": rooms, "groups": groups,
        "teachers": teachers, "subjects": subjects, "schedule": schedule, "electives": electives, "notes": notes,
        "legislation": legislation, "lang_courses": lang_courses, "lang_levels": lang_levels, "lang_lessons": lang_lessons,
        "cases": cases, "simulator": simulator, "templates": templates, "career_tracks": tracks, "career_guides": guides,
        "grade_scale": grade_scale,
    }
    out = Path(__file__).resolve().parent / "build" / "data.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{out}: {out.stat().st_size // 1024} KB — гурӯҳҳо {len(groups)}, фанҳо {len(subjects)}, омӯзгорон {len(teachers)}, "
          f"дарсҳо {len(schedule)}, курсҳои махсус {len(electives)}, санадҳо {len(legislation)}, "
          f"дарсҳои забон {sum(1 for x in lang_lessons if x['status'] == 'published')}/{len(lang_lessons)}, "
          f"баҳо {len(grade_scale)}")


if __name__ == "__main__":
    main()
