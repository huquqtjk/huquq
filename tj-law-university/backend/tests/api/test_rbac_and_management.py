import pytest

from apps.core import roles as R

pytestmark = pytest.mark.django_db


def test_public_can_read_departments_but_not_write(api, base_data):
    assert api.get("/api/v1/faculty/departments/").status_code == 200
    assert api.post("/api/v1/faculty/departments/", {"name": "X"}).status_code == 401


def test_student_cannot_manage_departments_or_users(make_user, login, base_data):
    client = login(make_user("st", R.STUDENT))
    assert client.post("/api/v1/faculty/departments/", {"faculty": base_data["faculty"].id, "name": "Нав"}).status_code == 403
    assert client.get("/api/v1/auth/users/").status_code == 403


def test_admin_manages_department_teacher_subject(make_user, login, base_data):
    client = login(make_user("adm", R.FACULTY_ADMIN))
    r = client.post("/api/v1/faculty/departments/", {"faculty": base_data["faculty"].id, "name": "Кафедраи нав",
                                                     "slug": "new-dept"}, format="json")
    assert r.status_code == 201, r.data
    r = client.post("/api/v1/faculty/teachers/", {"short_name": "Каримов А.", "department": r.data["id"]}, format="json")
    assert r.status_code == 201, r.data
    r = client.post("/api/v1/academics/subjects/", {"name": "Ҳуқуқи иттилоотӣ"}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["slug"]


def test_head_of_department_edits_only_own_department(make_user, login, base_data):
    from apps.faculty.models import Department

    head = make_user("head", R.HEAD_OF_DEPARTMENT)
    t = base_data["teacher"]
    t.user = head
    t.save()
    dept = base_data["dept"]
    dept.head = t
    dept.save()
    other = Department.objects.create(faculty=base_data["faculty"], name="Дигар", slug="other")
    client = login(head)
    assert client.patch(f"/api/v1/faculty/departments/{dept.slug}/", {"research_area": "Нав"}, format="json").status_code == 200
    assert client.patch(f"/api/v1/faculty/departments/{other.slug}/", {"research_area": "X"}, format="json").status_code == 403


def test_teacher_can_add_topic_only_to_own_subject(teacher_user, login, base_data):
    from apps.academics.models import Subject

    client = login(teacher_user)
    ok = client.post("/api/v1/academics/topics/", {"subject": base_data["subject"].id, "title": "Мавзӯи 1"}, format="json")
    assert ok.status_code == 201, ok.data
    foreign = Subject.objects.create(name="Фалсафа")
    bad = client.post("/api/v1/academics/topics/", {"subject": foreign.id, "title": "X"}, format="json")
    assert bad.status_code == 403


def test_student_personal_data_is_private(make_user, login, student, base_data):
    other = login(make_user("other_student", R.STUDENT))
    assert other.get("/api/v1/academics/students/").status_code == 403
    dean = login(make_user("dean", R.DEAN))
    assert dean.get("/api/v1/academics/students/").status_code == 200


def test_role_change_is_audited(make_user, login):
    from apps.core.models import AuditLog

    admin = make_user("adm2", R.FACULTY_ADMIN)
    target = make_user("target", R.STUDENT)
    client = login(admin)
    r = client.patch(f"/api/v1/auth/users/{target.id}/", {"role": "teacher"}, format="json")
    assert r.status_code == 200
    assert AuditLog.objects.filter(action="user.role_changed", object_id=str(target.id)).exists()


def test_only_super_admin_grants_super_admin(make_user, login):
    client = login(make_user("adm3", R.FACULTY_ADMIN))
    target = make_user("t2", R.STUDENT)
    assert client.patch(f"/api/v1/auth/users/{target.id}/", {"role": "super_admin"}, format="json").status_code == 400


def test_schedule_today_for_student(login, student, base_data):
    r = login(student).get("/api/v1/academics/lessons/today/?date=2026-12-14")  # душанбе
    assert r.status_code == 200
    assert r.data["group"] == "3-АБВ"
    assert r.data["items"][0]["entry"]["subject_name"] == "Криминалистика"


def test_timetable_seed_import_dry_run(make_user, login, base_data, tmp_path):
    import json

    seed = {"meta": {}, "groups": [{"code": "1-АБВ", "course": 1, "letters": "АБВ", "language": "tg", "shift": 2}],
            "rooms": ["F-1"], "subjects": [{"name_tg": "Диншиносӣ"}],
            "teachers": [{"name": "Қаландарзода М.", "aliases": [], "title_hints": ["дотсент"]}],
            "entries": [{"group": "1-АБВ", "day": "monday", "start": "13:00", "end": "13:50", "room": "F-1",
                         "subject": "Диншиносӣ", "week_parity": "all",
                         "teachers": [{"name": "Қаландарзода М.", "title": "дот"}]}], "electives": []}
    f = tmp_path / "seed.json"
    f.write_text(json.dumps(seed, ensure_ascii=False), encoding="utf-8")
    client = login(make_user("adm4", R.FACULTY_ADMIN))
    with open(f, "rb") as fh:
        r = client.post("/api/v1/academics/timetable/import/", {"seed": fh, "dry_run": "true"}, format="multipart")
    assert r.status_code == 200 and r.data["summary"]["entries"] == 1
    with open(f, "rb") as fh:
        r = client.post("/api/v1/academics/timetable/import/", {"seed": fh, "dry_run": "false"}, format="multipart")
    assert r.status_code == 201 and r.data["stats"]["entries"] == 1
