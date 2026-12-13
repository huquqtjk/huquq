"""Мантиқи баҳогузорӣ ва генератори билетҳо (бе вобастагӣ аз Django)."""
import random
from decimal import ROUND_HALF_UP, Decimal

# Ҷадвали пешфарзи низоми кредитӣ. Маъмур онро дар «Ҷадвали баҳогузорӣ» тағйир медиҳад,
# то бо низомномаи амалкунандаи ДМТ пурра мувофиқ бошад.
DEFAULT_SCALE = [
    ("A", Decimal("95"), Decimal("4.00"), "Аъло"),
    ("A-", Decimal("90"), Decimal("3.67"), "Аъло"),
    ("B+", Decimal("85"), Decimal("3.33"), "Хуб"),
    ("B", Decimal("80"), Decimal("3.00"), "Хуб"),
    ("B-", Decimal("75"), Decimal("2.67"), "Хуб"),
    ("C+", Decimal("70"), Decimal("2.33"), "Қаноатбахш"),
    ("C", Decimal("65"), Decimal("2.00"), "Қаноатбахш"),
    ("C-", Decimal("60"), Decimal("1.67"), "Қаноатбахш"),
    ("D+", Decimal("55"), Decimal("1.33"), "Қаноатбахш"),
    ("D", Decimal("50"), Decimal("1.00"), "Қаноатбахш"),
    ("Fx", Decimal("45"), Decimal("0.00"), "Ғайриқаноатбахш"),
    ("F", Decimal("0"), Decimal("0.00"), "Ғайриқаноатбахш"),
]


def grade_choice(kind: str, correct_ids, selected_ids, points) -> tuple:
    """Бармегардонад (is_correct, points_awarded).

    single   — танҳо ҷавоби дуруст пурра баҳо мегирад.
    multiple — ҳамаи ҷавобҳои дуруст ва ҳеҷ ҷавоби нодуруст: пурра; вагарна 0
               (қисман ҳисоб намешавад, то тахмин кардан фоида надиҳад).
    """
    points = Decimal(str(points))
    correct, selected = set(correct_ids), set(selected_ids or [])
    if not selected:
        return False, Decimal("0")
    if kind == "single":
        ok = len(selected) == 1 and selected <= correct
    else:
        ok = selected == correct
    return ok, (points if ok else Decimal("0"))


def percent(score, max_score) -> Decimal:
    score, max_score = Decimal(str(score)), Decimal(str(max_score))
    if max_score <= 0:
        return Decimal("0.00")
    return (score * 100 / max_score).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def letter_for(pct, scale=None):
    """(letter, points, label) барои фоизи додашуда."""
    pct = Decimal(str(pct))
    rows = sorted(scale or DEFAULT_SCALE, key=lambda r: r[1], reverse=True)
    for letter, min_pct, pts, label in rows:
        if pct >= Decimal(str(min_pct)):
            return letter, Decimal(str(pts)), label
    last = rows[-1]
    return last[0], Decimal(str(last[2])), last[3]


def generate_tickets(theory_questions, practical_questions, tickets_count, per_ticket, include_practical=True, seed=0):
    """Билетҳо месозад: ҳар билет `per_ticket` саволи назариявӣ (+1 масъалаи амалӣ).

    theory_questions: [(id, topic_id), ...]. Саволҳо дар як билет такрор намешаванд ва
    то имкон аз мавзӯъҳои гуногун интихоб мешаванд. Агар саволҳо кам бошанд,
    байни билетҳо такрор мешаванд (на дар дохили як билет).
    """
    if per_ticket < 1 or tickets_count < 1:
        raise ValueError("Шумораи билетҳо ва саволҳо бояд мусбат бошад")
    if len(theory_questions) < per_ticket:
        raise ValueError(f"Барои {per_ticket} савол дар як билет ҳадди ақал {per_ticket} саволи билетӣ лозим аст")
    rnd = random.Random(seed)
    pool = list(theory_questions)
    rnd.shuffle(pool)
    usage = {qid: 0 for qid, _ in pool}
    tickets = []
    prac = list(practical_questions)
    rnd.shuffle(prac)
    for t in range(tickets_count):
        chosen, topics = [], set()
        # аввал саволҳои камтар истифодашуда, баъд мавзӯъҳои нав
        candidates = sorted(pool, key=lambda q: (usage[q[0]], rnd.random()))
        for qid, topic in candidates:
            if len(chosen) == per_ticket:
                break
            if topic is not None and topic in topics:
                continue
            chosen.append(qid)
            topics.add(topic)
        for qid, _ in candidates:  # агар мавзӯъҳо кам бошанд
            if len(chosen) == per_ticket:
                break
            if qid not in chosen:
                chosen.append(qid)
        for qid in chosen:
            usage[qid] += 1
        if include_practical and prac:
            chosen.append(prac[t % len(prac)])
        tickets.append(chosen)
    return tickets
