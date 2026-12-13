import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.core import roles as R

pytestmark = pytest.mark.django_db

PDF_BYTES = (b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj "
             b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF")


@pytest.fixture
def book(db, settings, tmp_path):
    from apps.library.models import Book

    settings.MEDIA_ROOT = tmp_path
    return Book.objects.create(title="Криминалистика: китоби дарсӣ", authors="Муаллиф", category="textbook",
                               is_published=True, license="faculty", allow_download=False,
                               file=SimpleUploadedFile("k.pdf", PDF_BYTES, content_type="application/pdf"))


def test_book_search_and_reading(login, student, book):
    client = login(student)
    r = client.get("/api/v1/library/books/?search=Криминалистика")
    assert r.status_code == 200 and r.data["results"][0]["has_file"] is True
    assert client.get(f"/api/v1/library/books/{book.id}/read/").status_code == 200
    assert client.get(f"/api/v1/library/books/{book.id}/download/").status_code == 403


def test_copyrighted_metadata_only_book_file_is_not_served(login, student, book):
    book.license = "metadata_only"
    book.save()
    assert login(student).get(f"/api/v1/library/books/{book.id}/read/").status_code == 403


def test_signed_media_url_works_only_for_its_object(api, login, student, book):
    client = login(student)
    urls = client.get(f"/api/v1/library/books/{book.id}/media-url/").data
    client.force_authenticate(user=None)
    path = urls["read"].split("testserver")[-1]
    assert api.get(path).status_code == 200
    token = path.split("token=")[1]
    assert api.get(f"/api/v1/library/books/?token={token}").status_code == 403


def test_reading_progress_resume(login, student, book):
    client = login(student)
    client.post("/api/v1/library/reading-progress/track/", {"book": book.id, "page": 42, "seconds": 120})
    r = client.get(f"/api/v1/library/books/{book.id}/")
    assert r.data["my_progress"]["last_page"] == 42


def test_bookmark_and_note(login, student, book):
    client = login(student)
    assert client.post("/api/v1/library/bookmarks/", {"book": book.id, "page": 5, "label": "Муҳим"}).status_code == 201
    assert client.post("/api/v1/library/notes/", {"book": book.id, "page": 5, "note": "Қайд"}).status_code == 201
    assert len(client.get(f"/api/v1/library/bookmarks/?book={book.id}").data) == 1


def test_audio_player_progress_and_rate_limits(login, student, db):
    from apps.library.models import AudioBook

    audio = AudioBook.objects.create(title="Лексия", kind="lecture", status="published",
                                     file=SimpleUploadedFile("a.mp3", b"ID3" + b"\x00" * 100, content_type="audio/mpeg"))
    client = login(student)
    r = client.post("/api/v1/library/audio-progress/track/",
                    {"audio": audio.id, "position_seconds": 75.5, "playback_rate": 1.5, "listened_delta": 30})
    assert r.status_code == 200 and r.data["position_seconds"] == 75.5
    assert client.post("/api/v1/library/audio-progress/track/",
                       {"audio": audio.id, "playback_rate": 3.0}).status_code == 400


def test_planned_audio_is_not_shown_as_real(login, student, db):
    from apps.library.models import AudioBook

    AudioBook.objects.create(title="Сабтнашуда", kind="lecture", status="planned")
    data = login(student).get("/api/v1/library/audio/").data
    assert all(a["status"] == "published" for a in data["results"])


def _make_test(subject, teacher_user):
    from apps.assessments.models import Answer, Question, Test

    t = Test.objects.create(title="Тест", subject=subject, is_published=True, created_by=teacher_user)
    for i in range(3):
        q = Question.objects.create(test=t, subject=subject, kind="single", text=f"Савол {i}", explanation="Шарҳ")
        Answer.objects.create(question=q, text="Дуруст", is_correct=True)
        Answer.objects.create(question=q, text="Нодуруст", is_correct=False)
    return t


def test_take_test_keys_hidden_and_result_saved(login, student, teacher_user, base_data):
    t = _make_test(base_data["subject"], teacher_user)
    client = login(student)
    attempt = client.post(f"/api/v1/assessments/tests/{t.id}/start/").data["attempt_id"]
    data = client.get(f"/api/v1/assessments/attempts/{attempt}/").data
    assert "correct_ids" not in data["questions"][0]
    assert all("is_correct" not in a for a in data["questions"][0]["answers"])
    from apps.assessments.models import Answer

    for q in data["questions"]:
        correct = Answer.objects.get(question_id=q["id"], is_correct=True).id
        client.post(f"/api/v1/assessments/attempts/{attempt}/answer/", {"question": q["id"], "selected": [correct]},
                    format="json")
    r = client.post(f"/api/v1/assessments/attempts/{attempt}/submit/")
    assert r.data["status"] == "graded" and float(r.data["percent"]) == 100.0 and r.data["grade_letter"] == "A"
    result = client.get(f"/api/v1/assessments/attempts/{attempt}/").data
    assert result["questions"][0]["correct_ids"]  # пас аз супоридан калид нишон дода мешавад


def test_question_bank_is_hidden_from_students(login, student, teacher_user, base_data):
    _make_test(base_data["subject"], teacher_user)
    assert login(student).get("/api/v1/assessments/questions/").status_code == 403


def test_language_quiz_answers_hidden_until_check(login, student, db):
    from apps.languages.models import LanguageCourse, LanguageLesson, LanguageLevel

    c = LanguageCourse.objects.create(code="en", title="Англисӣ")
    lv = LanguageLevel.objects.create(course=c, code="A1", title="A1")
    lesson = LanguageLesson.objects.create(level=lv, title="Pronouns", status="published",
                                           quiz=[{"q": "I/you?", "options": ["a", "b"], "correct": 1}])
    client = login(student)
    data = client.get(f"/api/v1/languages/lessons/{lesson.id}/").data
    assert "correct" not in data["quiz"][0]
    r = client.post(f"/api/v1/languages/lessons/{lesson.id}/check/", {"answers": [1]}, format="json")
    assert r.data["passed"] is True


def test_case_model_answer_revealed_after_submission(login, student, db):
    from apps.practice.models import LegalCase

    case = LegalCase.objects.create(title="Масъала", branch="criminal", difficulty="easy", facts="Ф", tasks="С",
                                    model_answer="Ҷавоби намунавӣ", legal_commentary="Шарҳ")
    client = login(student)
    assert client.get(f"/api/v1/practice/cases/{case.id}/").data["model_answer"] is None
    r = client.post(f"/api/v1/practice/cases/{case.id}/solve/", {"answers": {"object": "моликият"},
                                                                  "conclusion": "Дуздӣ", "submit": True}, format="json")
    assert r.data["model_answer"] == "Ҷавоби намунавӣ"


def test_document_generation_and_export(login, student, db):
    from apps.practice.models import DocumentTemplate

    tpl = DocumentTemplate.objects.create(category="application", title="Ариза", body="Ба {{to}}\nАРИЗА\n{{text}}",
                                          fields=[{"name": "to", "required": True}, {"name": "text", "required": True}])
    client = login(student)
    assert client.post("/api/v1/practice/documents/", {"template": tpl.id, "title": "Ариза", "data": {"to": "Декан"}},
                       format="json").status_code == 400
    r = client.post("/api/v1/practice/documents/", {"template": tpl.id, "title": "Ариза",
                                                     "data": {"to": "Декан", "text": "Хоҳиш мекунам"}}, format="json")
    assert r.status_code == 201 and "Декан" in r.data["rendered_text"]
    docx = client.get(f"/api/v1/practice/documents/{r.data['id']}/export/?format=docx")
    assert docx.status_code == 200 and docx.content[:2] == b"PK"


def test_legislation_text_load_and_search(make_user, login, db):
    from apps.legislation.models import Legislation

    leg = Legislation.objects.create(title="Кодекси намунавӣ", short_title="КН", kind="code")
    client = login(make_user("lib", R.LIBRARIAN))
    text = "КОДЕКСИ НАМУНАВӢ\nМоддаи 1. Вазифаҳо\nҲифзи ҳуқуқ ва озодиҳои инсон.\nМоддаи 2. Принсипҳо\nАдолат."
    r = client.post(f"/api/v1/legislation/acts/{leg.id}/load-text/", {"text": text, "revision_date": "2026-01-01"},
                    format="json")
    assert r.status_code == 200 and r.data["articles"] == 2
    r = client.get("/api/v1/legislation/articles/search/?q=озодихои")  # бе ҳарфҳои тоҷикӣ ҳам ёфт мешавад
    assert r.data and r.data[0]["number"] == "1"


def test_ai_answers_without_sources_honestly(login, student, settings):
    settings.AI_PROVIDER = ""
    r = login(student).post("/api/v1/ai/ask/", {"question": "Ҷазои ҷинояти номаълум?"}, format="json")
    assert r.status_code == 200 and r.data["has_sources"] is False
    assert "маълумоти тасдиқшуда надорам" in r.data["answer"]


def test_health_endpoint(api, db):
    assert api.get("/api/health/").status_code == 200
