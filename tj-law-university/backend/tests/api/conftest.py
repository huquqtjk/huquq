import pytest
from rest_framework.test import APIClient

from apps.core import roles as R

PASSWORD = "Str0ng-Passw0rd!2026"


@pytest.fixture(autouse=True)
def _clear_cache():
    """Ҳисобкунакҳои маҳдудкунии суръат (throttling) байни тестҳо тоза мешаванд."""
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def make_user(db):
    from apps.accounts.models import User

    def _make(username="user1", role=R.STUDENT, **extra):
        u = User(username=username, email=f"{username}@example.tj", first_name="Ном", last_name="Насаб", role=role,
                 **extra)
        u.set_password(PASSWORD)
        u.save()
        return u

    return _make


@pytest.fixture
def login(api):
    def _login(user):
        api.force_authenticate(user=user)
        return api

    return _login


@pytest.fixture
def base_data(db):
    """Маълумоти ҳадди ақал: курс, нимсола, гурӯҳ, кафедра, омӯзгор, фан ва ҷадвал."""
    from datetime import time

    from apps.academics.models import Course, ScheduleEntry, Semester, StudyGroup, Subject, SubjectOffering
    from apps.faculty.models import Department, Faculty, Teacher

    faculty = Faculty.objects.create(name="Факултети ҳуқуқшиносӣ")
    dept = Department.objects.create(faculty=faculty, name="Кафедраи ҳуқуқи ҷиноятӣ", slug="crim")
    course = Course.objects.create(number=3, title="Курси 3")
    sem = Semester.objects.create(academic_year="2026-2027", number=1, is_current=True)
    group = StudyGroup.objects.create(code="3-АБВ", course=course, letters="АБВ")
    teacher = Teacher.objects.create(short_name="Раҳмон С.С.", department=dept)
    subject = Subject.objects.create(name="Криминалистика", department=dept)
    off = SubjectOffering.objects.create(subject=subject, course=course, semester=sem)
    off.teachers.add(teacher)
    for wd in range(6):
        e = ScheduleEntry.objects.create(semester=sem, group=group, weekday=wd, start_time=time(13, 0),
                                         end_time=time(13, 50), subject=subject)
        e.teachers.add(teacher)
    return {"faculty": faculty, "dept": dept, "course": course, "semester": sem, "group": group,
            "teacher": teacher, "subject": subject}


@pytest.fixture
def student(make_user, base_data):
    from apps.academics.models import Student

    u = make_user("student1", R.STUDENT)
    Student.objects.create(user=u, group=base_data["group"], is_verified=True, student_number="S-1")
    return u


@pytest.fixture
def teacher_user(make_user, base_data):
    u = make_user("teacher1", R.TEACHER)
    t = base_data["teacher"]
    t.user = u
    t.save()
    return u
