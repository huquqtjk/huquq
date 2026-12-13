"""Ёрдамчии AI дар сервер.

Пулакӣ аст: барои кор калиди API лозим (ANTHROPIC_API_KEY дар .env). Бе калид, барнома ба саволҳои асосӣ
худаш аз рӯи маълумот ҷавоб медиҳад. AI ҳеҷ гоҳ маълумотро худаш тағйир намедиҳад — танҳо ҷавоб медиҳад.
"""
import json
import urllib.error
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from ..models import AIConversation, DailyTask, Expense, Goal, HealthRecord, Income, Meal
from .calc import budget_info, fin_stats, month_bounds, task_stats, total_balance, week_bounds

RULES_TJ = ("Ту ёрдамчии шахсии барномаи MY LIFE OS ҳастӣ. Ба забони тоҷикии адабӣ (кириллӣ) кӯтоҳ ва фаҳмо ҷавоб деҳ. "
            "Танҳо маълумоти воқеии корбарро истифода бар, рақам аз худ насоз. Маблағҳо бо сомонӣ. "
            "Дар масъалаҳои саломатӣ ташхис нагузор ва ба духтур муроҷиат карданро маслиҳат деҳ. "
            "Нагӯй, ки маълумотро тағйир додӣ — корбар тағйиротро худаш дар барнома сабт мекунад.")
RULES_RU = ("Ты личный помощник приложения MY LIFE OS. Отвечай по-русски, кратко и понятно. Используй только реальные данные "
            "пользователя, не выдумывай цифры. Суммы в сомони. В вопросах здоровья не ставь диагнозы и советуй обратиться к врачу. "
            "Не говори, что изменил данные — пользователь вносит изменения сам.")


def build_context(user) -> str:
    today = timezone.localdate()
    now = timezone.localtime()
    lines = [f"Ҳозир: {today.isoformat()} {now:%H:%M} (Asia/Dushanbe). Корбар: {user.first_name or user.username}."]
    tasks = DailyTask.active.filter(user=user, date=today).order_by("time")
    lines.append("Вазифаҳои имрӯз: " + ("; ".join(f"{t.time:%H:%M} {t.title} ({t.duration_min} дақ){' ✓' if t.done else ''}{' ✗ ' + t.skip_reason if t.skip_reason else ''}" for t in tasks) or "нест"))
    tomorrow = DailyTask.active.filter(user=user, date=today + timedelta(days=1)).order_by("time")
    lines.append("Вазифаҳои фардо: " + ("; ".join(f"{t.time:%H:%M} {t.title}" for t in tomorrow) or "нест"))
    wa, wb = week_bounds(today)
    ws = task_stats(user, wa, min(wb, today))
    lines.append(f"Ҳафта то имрӯз: иҷро {ws['done']}/{ws['total']} ({ws['percent']}%), иҷронашуда бо сабаб {ws['skipped']}.")
    fa, fb = month_bounds(today)
    mf, td, bi = fin_stats(user, fa, fb), fin_stats(user, today, today), budget_info(user, today)
    lines.append(f"Молияи имрӯз: даромад {td['income']}, хароҷот {td['expense']}.")
    lines.append(f"Молияи моҳ: даромад {mf['income']}, хароҷот {mf['expense']}, пасандоз {mf['savings']}, буҷет {bi['budget']}, "
                 f"боқимонда {bi['remain']}, рӯзҳои боқимонда {bi['days_left']}, имрӯз метавон {bi['allow_today']}. Бақияи умумӣ {total_balance(user)}.")
    lines.append("Хароҷот аз рӯи категория: " + ", ".join(f"{c} {v}" for c, v in mf["by_category"].items()))
    lines.append("Ҳадафҳо: " + ("; ".join(f"{g.title} ({g.start_date}..{g.end_date}, {g.status})" for g in Goal.active.filter(user=user, end_date__gte=fa)) or "нест"))
    h = HealthRecord.active.filter(user=user, date=today).first()
    last_w = HealthRecord.active.filter(user=user, weight_kg__isnull=False).order_by("-date").first()
    lines.append(f"Саломатӣ: об {h.water_ml if h else 0} мл / {user.water_goal_ml}, хоб {h.sleep_hours if h and h.sleep_hours else '-'} соат, "
                 f"вазни охирин {last_w.weight_kg if last_w else '-'} кг.")
    kcal = sum(m.kcal for m in Meal.active.filter(user=user, date=today))
    lines.append(f"Калорияи имрӯз: {kcal} / {user.kcal_goal}.")
    return "\n".join(lines)


def ask(user, question: str, lang: str = "tj") -> str:
    key = getattr(settings, "ANTHROPIC_API_KEY", "")
    if not key:
        return ("AI фаъол нест: дар файли .env калиди ANTHROPIC_API_KEY-ро гузоред." if lang != "ru"
                else "AI не включён: укажите ANTHROPIC_API_KEY в файле .env.")
    history = list(AIConversation.objects.filter(user=user).order_by("-created_at")[:8])[::-1]
    hist = "\n".join(("Корбар: " if m.role == "user" else "Ёрдамчӣ: ") + m.content[:1500] for m in history)
    content = f"=== МАЪЛУМОТИ КОРБАР ===\n{build_context(user)}\n\n=== СУҲБАТИ ПЕШИНА ===\n{hist or '—'}\n\n=== САВОЛ ===\n{question}"
    body = {"model": settings.AI_MODEL, "max_tokens": 1200, "system": RULES_RU if lang == "ru" else RULES_TJ,
            "messages": [{"role": "user", "content": content}]}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(),
                                 headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.loads(r.read())
        answer = "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip() or "—"
    except urllib.error.HTTPError as e:
        answer = f"Хатогии AI ({e.code}). Калид ё маҳдудиятро санҷед."
    except Exception as e:  # шабака ва ғ.
        answer = f"Хатогии AI: {e}"
    AIConversation.objects.create(user=user, role="user", content=question)
    AIConversation.objects.create(user=user, role="assistant", content=answer)
    return answer
