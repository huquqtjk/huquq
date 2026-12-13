"""TJ LAW AI — ёвари ҳуқуқӣ, ки танҳо ба манбаъҳои платформа такя мекунад (бе вобастагӣ аз Django).

Принсипҳо:
  * ҷавоб танҳо аз манбаъҳое сохта мешавад, ки ҷустуҷӯ дар платформа ёфт;
  * барои ҳар иддаои ҳуқуқӣ санад, модда ва санаи таҳрир нишон дода мешавад;
  * агар манбаъ набошад — ошкоро гуфта мешавад, ки маълумоти тасдиқшуда нест;
  * модели забонӣ (агар пайваст бошад) танҳо матни манбаъҳоро ҷамъбаст мекунад.
"""
import json
import re
import urllib.request

NO_SOURCE_MESSAGE = (
    "Дар манбаъҳои тасдиқшудаи платформа (TJ LEGAL DATABASE, маводи таълимӣ, луғати истилоҳот ва китобхона) "
    "оид ба ин савол маълумот ёфт нашуд. Ман маълумоти тасдиқшуда надорам ва ҷавоби тахминӣ намедиҳам. "
    "Лутфан саволро аниқтар кунед ё ба омӯзгор муроҷиат намоед."
)
UNGROUNDED_WARNING = ("Огоҳӣ: қисме аз ин ҷавоб бо манбаъҳои платформа тасдиқ нашуд. "
                      "Онро ҳамчун маълумоти ҳуқуқии дақиқ истифода набаред.")

TASKS = {
    "ask": "Ба саволи донишҷӯ ҷавоб деҳ.",
    "explain_concept": "Мафҳуми ҳуқуқиро шарҳ деҳ: таъриф, аломатҳо, мисол.",
    "explain_article": "Моддаи қонунро бо забони содда шарҳ деҳ: мазмун, унсурҳо, мисоли таълимӣ.",
    "find_law": "Санадҳо ва моддаҳои дахлдорро номбар кун ва мухтасар шарҳ деҳ, ки чаро дахл доранд.",
    "analyze_case": "Масъалаи таълимиро таҳлил кун: ҳолатҳо, меъёрҳои дахлдор, хулоса. Агар меъёр дар манбаъҳо набошад, инро гӯй.",
    "make_test": "Аз рӯйи маводи додашуда 5 саволи тестӣ бо 4 вариант соз; ҷавоби дуруст ва шарҳро нишон деҳ.",
    "lecture_plan": "Нақшаи лексияро соз: мақсад, саволҳои асосӣ, мафҳумҳо, моддаҳои қонун, саволҳои назоратӣ.",
    "explain_book": "Мазмуни қисмати китобро ҷамъбаст кун.",
    "translate_term": "Истилоҳи ҳуқуқиро тарҷума ва шарҳ деҳ, танҳо аз луғати платформа.",
    "exam_prep": "Барои омодагӣ ба имтиҳон нақшаи такрор ва саволҳои худсанҷӣ пешниҳод кун.",
}

SYSTEM_PROMPT = """Ту TJ LAW AI — ёвари таълимии факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон ҳастӣ.
Қоидаҳои ҳатмӣ:
1. Танҳо аз манбаъҳои дар қисми «МАНБАЪҲО» додашуда истифода бар. Дониши берунаро ҳамчун ҳақиқат пешниҳод накун.
2. Барои ҳар иддаои ҳуқуқӣ иқтибос гузор: [M1], [M2] ... (рақами манбаъ). Номи санад, рақами модда ва санаи таҳрирро аз манбаъ нишон деҳ.
3. Агар ҷавоб дар манбаъҳо набошад, ошкоро навис: «Дар манбаъҳои платформа маълумоти тасдиқшуда нест.» ва чизе илова накун.
4. Рақами модда, сана ё номи санадро ихтироъ накун.
5. Бо забони адабии тоҷикӣ навис (агар корбар бо забони дигар напурсад), бо имлои дуруст: ғ, қ, ҳ, ӯ, ҷ, ӣ.
6. Ин ёрии таълимӣ аст, на машварати ҳуқуқии расмӣ."""


def format_sources(sources):
    blocks = []
    for i, s in enumerate(sources, start=1):
        cite = s.get("citation") or {}
        head = f"[M{i}] {s.get('title', '')}"
        meta = []
        if cite.get("act"):
            meta.append(f"Санад: {cite['act']}")
        if cite.get("article"):
            meta.append(f"Модда: {cite['article']}")
        if cite.get("revision_date"):
            meta.append(f"Таҳрир: {cite['revision_date']}")
        if cite.get("status"):
            meta.append(f"Ҳолат: {cite['status']}")
        blocks.append("\n".join([head, "; ".join(meta), s.get("text", "")[:3000]]).strip())
    return "\n\n".join(blocks)


def build_user_prompt(task, question, sources):
    return (f"ВАЗИФА: {TASKS.get(task, TASKS['ask'])}\n\nСАВОЛ:\n{question.strip()}\n\n"
            f"МАНБАЪҲО:\n{format_sources(sources)}")


def extractive_answer(task, question, sources):
    """Ҷавоб бе модели забонӣ: иқтибосҳои мувофиқтарин бо нишонии манбаъ."""
    if not sources:
        return NO_SOURCE_MESSAGE
    lines = ["Аз манбаъҳои тасдиқшудаи платформа инҳо ёфт шуданд (иқтибоси айнан):", ""]
    for i, s in enumerate(sources[:5], start=1):
        cite = s.get("citation") or {}
        ref = ", ".join(x for x in [cite.get("act"), f"моддаи {cite['article']}" if cite.get("article") else None,
                                    f"таҳрири {cite['revision_date']}" if cite.get("revision_date") else None] if x)
        lines.append(f"[M{i}] {s.get('title', '')}" + (f" — {ref}" if ref else ""))
        lines.append(_snippet(s.get("text", ""), question))
        lines.append("")
    lines.append("Модели забонӣ пайваст нест, бинобар ин ҷамъбасти автоматӣ дода намешавад.")
    return "\n".join(lines).strip()


def _snippet(text, question, width=600):
    words = [w for w in re.findall(r"\w{4,}", question.lower())][:8]
    low = text.lower()
    pos = min((low.find(w[:6]) for w in words if low.find(w[:6]) >= 0), default=0)
    start = max(0, pos - 150)
    return ("…" if start else "") + text[start:start + width].strip() + ("…" if start + width < len(text) else "")


def is_grounded(answer, n_sources):
    if NO_SOURCE_MESSAGE[:40] in answer or "маълумоти тасдиқшуда нест" in answer:
        return True
    cited = {int(x) for x in re.findall(r"\[M(\d+)\]", answer)}
    return bool(cited) and all(1 <= c <= n_sources for c in cited)


def call_llm(provider, api_key, model, base_url, system, user, timeout=60):
    if provider == "anthropic":
        url = (base_url or "https://api.anthropic.com") + "/v1/messages"
        body = {"model": model, "max_tokens": 1500, "system": system, "messages": [{"role": "user", "content": user}]}
        headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"}
    elif provider == "openai_compatible":
        url = (base_url or "").rstrip("/") + "/chat/completions"
        body = {"model": model, "max_tokens": 1500, "temperature": 0.2,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        headers = {"Authorization": f"Bearer {api_key}", "content-type": "application/json"}
    else:
        raise RuntimeError("AI provider not configured")
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 — URL аз танзимоти маъмур
        data = json.loads(resp.read().decode("utf-8"))
    if provider == "anthropic":
        return "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text")
    return data["choices"][0]["message"]["content"]


def answer(task, question, sources, provider="", api_key="", model="", base_url="", timeout=60):
    """Бармегардонад (text, grounded: bool, used_llm: bool)."""
    if not sources:
        return NO_SOURCE_MESSAGE, True, False
    if not provider or not api_key:
        return extractive_answer(task, question, sources), True, False
    try:
        text = call_llm(provider, api_key, model, base_url, SYSTEM_PROMPT, build_user_prompt(task, question, sources),
                        timeout)
    except Exception:  # noqa: BLE001 — дар ҳолати хато ба иқтибос бармегардем
        return extractive_answer(task, question, sources), True, False
    grounded = is_grounded(text, len(sources))
    if not grounded:
        text = f"{text}\n\n{UNGROUNDED_WARNING}"
    return text, grounded, True
