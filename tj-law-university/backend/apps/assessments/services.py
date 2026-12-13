import random
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from . import grading
from .models import Answer, ExamAnswer, ExamResult, GradeScale, Question


def scale_rows():
    rows = [(g.letter, g.min_percent, g.points, g.label) for g in GradeScale.objects.all()]
    return rows or grading.DEFAULT_SCALE


def pick_questions(exam=None, test=None):
    if test is not None:
        return list(test.questions.all())
    qs = list(exam.questions.all())
    if qs:
        return qs
    pool = list(Question.objects.filter(subject=exam.subject))
    kinds = {
        "test": ("single", "multiple"), "open": ("open",), "ticket": ("ticket",), "practical": ("practical",),
        "written": ("open", "ticket", "practical"), "oral": ("ticket",),
    }.get(exam.kind)
    if kinds:
        pool = [q for q in pool if q.kind in kinds]
    random.shuffle(pool)
    return pool[: exam.question_count]


@transaction.atomic
def start_attempt(user, exam=None, test=None):
    questions = pick_questions(exam, test)
    if not questions:
        raise ValueError("Дар ин тест/имтиҳон савол нест.")
    shuffle_q = test.shuffle_questions if test else True
    shuffle_a = test.shuffle_answers if test else True
    if shuffle_q:
        random.shuffle(questions)
    orders = {}
    for q in questions:
        ids = list(q.answers.values_list("id", flat=True))
        if shuffle_a:
            random.shuffle(ids)
        orders[str(q.id)] = ids
    minutes = exam.duration_minutes if exam else test.time_limit_minutes
    deadline = timezone.now() + timedelta(minutes=minutes) if minutes else None
    if exam and exam.ends_at and deadline and deadline > exam.ends_at:
        deadline = exam.ends_at
    return ExamResult.objects.create(user=user, exam=exam, test=test, question_ids=[q.id for q in questions],
                                     answer_orders=orders, deadline_at=deadline,
                                     max_score=sum((q.points for q in questions), Decimal("0")))


def save_answer(result, question_id, selected=None, text=""):
    if result.status != ExamResult.Status.IN_PROGRESS:
        raise ValueError("Кӯшиш аллакай анҷом ёфтааст.")
    if result.deadline_at and timezone.now() > result.deadline_at + timedelta(seconds=30):
        raise ValueError("Вақт тамом шуд.")
    if int(question_id) not in result.question_ids:
        raise ValueError("Ин савол дар кӯшиши шумо нест.")
    valid = set(result.answer_orders.get(str(question_id), []))
    selected = [int(s) for s in (selected or []) if int(s) in valid]
    ans, _ = ExamAnswer.objects.update_or_create(result=result, question_id=question_id,
                                                 defaults={"selected": selected, "text_answer": text[:20000]})
    return ans


@transaction.atomic
def submit_attempt(result):
    """Саволҳои интихобиро худкор месанҷад; саволҳои кушода интизори омӯзгор мемонанд."""
    if result.status != ExamResult.Status.IN_PROGRESS:
        return result
    questions = {q.id: q for q in Question.objects.filter(id__in=result.question_ids).prefetch_related("answers")}
    answers = {a.question_id: a for a in result.answers.all()}
    needs_review = False
    for qid in result.question_ids:
        q = questions.get(qid)
        if q is None:
            continue
        a = answers.get(qid) or ExamAnswer.objects.create(result=result, question=q)
        if q.is_auto_gradable:
            correct_ids = [x.id for x in q.answers.all() if x.is_correct]
            ok, pts = grading.grade_choice(q.kind, correct_ids, a.selected, q.points)
            a.is_correct, a.points_awarded = ok, pts
            a.save(update_fields=["is_correct", "points_awarded"])
        elif (a.text_answer or "").strip():
            needs_review = True
        else:
            a.is_correct, a.points_awarded = False, Decimal("0")
            a.save(update_fields=["is_correct", "points_awarded"])
    result.submitted_at = timezone.now()
    result.status = ExamResult.Status.SUBMITTED if needs_review else ExamResult.Status.GRADED
    recompute(result)
    return result


def recompute(result):
    score = sum((a.points_awarded for a in result.answers.all()), Decimal("0"))
    result.score = score
    result.percent = grading.percent(score, result.max_score)
    letter, pts, _ = grading.letter_for(result.percent, scale_rows())
    result.grade_letter, result.grade_points = letter, pts
    pass_pct = (result.exam.pass_percent if result.exam else result.test.pass_percent) if (result.exam or result.test) else 50
    result.passed = result.percent >= pass_pct
    result.save()
    return result


def expire_overdue():
    """Кӯшишҳои вақташон гузаштаро худкор месупорад (аз management command ё cron)."""
    n = 0
    for r in ExamResult.objects.filter(status=ExamResult.Status.IN_PROGRESS, deadline_at__lt=timezone.now()):
        submit_attempt(r)
        n += 1
    return n


def error_analysis(result):
    """Таҳлили хатогиҳо: саволҳои нодуруст бо шарҳ ва мавзӯъ."""
    out = []
    for a in result.answers.select_related("question__topic").prefetch_related("question__answers"):
        if a.is_correct is False:
            q = a.question
            out.append({
                "question_id": q.id, "text": q.text, "topic": q.topic.title if q.topic else None,
                "your_answers": [x.text for x in q.answers.all() if x.id in (a.selected or [])],
                "correct_answers": [x.text for x in q.answers.all() if x.is_correct],
                "explanation": q.explanation,
            })
    return out


def student_stats(user):
    rows = {}
    for r in ExamResult.objects.filter(user=user).exclude(status="in_progress").select_related("exam__subject",
                                                                                                "test__subject"):
        src = r.exam or r.test
        subj = src.subject.name if src and src.subject else "—"
        d = rows.setdefault(subj, {"subject": subj, "attempts": 0, "sum": Decimal("0"), "best": Decimal("0")})
        d["attempts"] += 1
        d["sum"] += r.percent
        d["best"] = max(d["best"], r.percent)
    return [{"subject": d["subject"], "attempts": d["attempts"], "best": d["best"],
             "average": (d["sum"] / d["attempts"]).quantize(Decimal("0.01"))} for d in rows.values()]


def ordered_answers(result, question):
    order = result.answer_orders.get(str(question.id))
    answers = list(question.answers.all())
    if not order:
        return answers
    pos = {aid: i for i, aid in enumerate(order)}
    return sorted(answers, key=lambda a: pos.get(a.id, 999))


__all__ = ["start_attempt", "save_answer", "submit_attempt", "recompute", "error_analysis", "student_stats",
           "ordered_answers", "expire_overdue", "Answer"]
