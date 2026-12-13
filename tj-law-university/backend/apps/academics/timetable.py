"""Таҳлили ҷадвали расмии машғулиятҳои дарсии ДМТ (PDF) — бе вобастагӣ аз Django.

Қадамҳо:
  1. extract_tables(pdf_path)  — ҷадвалҳоро бо pdfplumber мегирад;
  2. parse_tables(tables, layouts)  — сатрҳоро ба дарсҳо табдил медиҳад;
  3. build_seed(...)  — фанҳо, омӯзгорон, гурӯҳҳо ва аудиторияҳоро ягона мекунад.

Натиҷа пеш аз сабт ба маъмур ҳамчун пешнамоиш нишон дода мешавад (dry-run).
"""
import re

LEGACY = str.maketrans({
    "њ": "ҳ", "Њ": "Ҳ", "ќ": "қ", "Ќ": "Қ", "ї": "ӣ", "Ї": "Ӣ",
    "љ": "ҷ", "Љ": "Ҷ", "ѓ": "ғ", "Ѓ": "Ғ", "ў": "ӯ", "Ў": "Ӯ",
})
DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
DAY_INDEX = {d: i for i, d in enumerate(DAYS)}
TITLE_RE = re.compile(r"^(дот|доц|проф|асс|м/к|с/п)[:.]\s*")
TIME_RE = re.compile(r"^\d{1,2}:\d{2}$")
TITLE_NAMES = {"дот": "дотсент", "доц": "дотсент", "проф": "профессор", "асс": "ассистент",
               "м/к": "муаллими калон", "с/п": "муаллими калон"}

# Хатоҳои чопии маълум дар ҳуҷҷатҳои манбаъ (шакли дуруст дар худи ҳуҷҷат ҳам вомехӯрад).
TYPOS = {"Қодлирзода": "Қодирзода", "Шерлизода": "Шерализода", "Исмиолзода": "Исмоилзода",
         "Конститутционное": "Конституционное", "Религиоведения": "Религиоведение"}

RU_TO_TG = {
    "Гражданское право": "Ҳуқуқи маданӣ, қисми 1",
    "Гражданское процессуальное право": "Ҳуқуқи мурофиаи маданӣ",
    "Иностранный язык": "Забони хориҷӣ",
    "История правовых и политических учений": "Таърихи афкори сиёсӣ-ҳуқуқӣ",
    "Конституционное право РТ и зарубежных стран": "Ҳуқуқи конститутсионии ҶТ ва мамлакатҳои хориҷӣ",
    "Криминалистика": "Криминалистика",
    "Криминология": "Криминология",
    "Логика": "Мантиқ",
    "Международное публичное право": "Ҳуқуқи байналмилалии оммавӣ",
    "Механизмы защиты прав человека": "Механизмҳои ҳимояи ҳуқуқи инсон",
    "Оперативно-розыскная деятельность": "Фаъолияти оперативӣ-ҷустуҷӯӣ",
    "Правоохранительные органы": "Мақомоти ҳифзи ҳуқуқ",
    "Предпр. и коммер. право": "Ҳуқуқи соҳибкорӣ ва тиҷорат",
    "Предпринимательское и коммерческое право": "Ҳуқуқи соҳибкорӣ ва тиҷорат",
    "Представительная система": "Низоми намояндагӣ",
    "Прокурорский надзор": "Назорати прокурорӣ",
    "Религиоведение": "Диншиносӣ",
    "Римское право": "Ҳуқуқи римӣ",
    "Русский язык": "Забони русӣ",
    "Семейное право": "Ҳуқуқи оилавӣ",
    "Таджикский язык": "Забони тоҷикӣ",
    "Теория государства и права": "Назарияи давлат ва ҳуқуқ",
    "Уголовное право": "Ҳуқуқи ҷиноятӣ",
    "Уголовное процессуальное право": "Ҳуқуқи мурофиаи ҷиноятӣ",
    "Философия": "Фалсафа",
    "Финансовое и налоговое право": "Ҳуқуқи молия ва андоз",
    "Экологическое и аграрное право": "Ҳуқуқи экологӣ ва кишоварзӣ",
    "Экология": "Экология",
    "Экономическая теория": "Назарияи иқтисодӣ",
    "Этика и эстетика": "Этика ва эстетика",
    "Юридическая психология": "Психологияи юридикӣ",
}
TG_ALIASES = {
    "Ҳуқуқи байналхалқии оммавӣ": "Ҳуқуқи байналмилалии оммавӣ",
    "Ҳуқуқи маданӣ": "Ҳуқуқи маданӣ, қисми 1",
    "Ҳуқуқи соҳибкорӣ": "Ҳуқуқи соҳибкорӣ ва тиҷорат",
}
GROUP_HEADER_TG = re.compile(r"КУРСИ\s+(\d)[^-]*-\d+\s*-?\s*([А-ЯЁҲҚҶҒӮӢ]{2,4})", re.S)
GROUP_HEADER_RU = re.compile(r"(\d)\s+КУРС,\s*СПЕЦИАЛЬНОСТЬ", re.S)


def clean(s, fixes=None):
    if not s:
        return ""
    s = s.translate(LEGACY)
    if fixes:
        key = re.sub(r"\s+", " ", s.replace("\n", " ")).strip()
        s = fixes.get(key, s)
    s = s.replace("\n", " ")
    for a, b in TYPOS.items():
        s = s.replace(a, b)
    s = re.sub(r"\s+", " ", s).strip().replace(" ,", ",")
    return s


def detect_groups(header_cells, count):
    """Аз сатри сарлавҳа гурӯҳҳоро муайян мекунад. Агар муайян нашавад — None."""
    found = []
    for cell in header_cells:
        if not cell:
            continue
        text = cell.translate(LEGACY)
        m = GROUP_HEADER_TG.search(text)
        if m:
            found.append((int(m.group(1)), m.group(2), "tg"))
            continue
        m = GROUP_HEADER_RU.search(text)
        if m:
            found.append((int(m.group(1)), "РУС", "ru"))
    return found if len(found) == count else None


def looks_like_teacher(line):
    line = line.strip()
    if TITLE_RE.match(line):
        return True
    return bool(re.search(r"[А-ЯЁҲҚҶҒӮӢ][а-яёҳқҷғӯӣ]+\s+[А-ЯЁҲҚҶҒӮӢ]\.", line))


def parse_teachers(text, fixes=None):
    text = clean(text, fixes)
    if not text:
        return []
    text = re.sub(r"(\b[А-ЯЁҲҚҶҒӮӢ]\.)\s+(?=[А-ЯЁҲҚҶҒӮӢ][а-яёҳқҷғӯӣ]{2,})", r"\1, ", text)
    title = ""
    m = TITLE_RE.match(text)
    if m:
        title, text = m.group(1), text[m.end():]
    result = []
    for i, part in enumerate(p.strip() for p in text.split(",")):
        part = part.strip(" .")
        if not part:
            continue
        if part.lower().startswith("гурӯҳи устодон"):
            result.append({"name": "гурӯҳи устодон", "title": "", "group": True})
            continue
        t = title if not result else ""
        m2 = TITLE_RE.match(part)
        if m2:
            t, part = m2.group(1), part[m2.end():]
        part = re.sub(r"\s+\.$", "", part)
        if re.search(r"\s[А-ЯЁҲҚҶҒӮӢ](\.[А-ЯЁҲҚҶҒӮӢ])?$", part):
            part += "."
        result.append({"name": part, "title": t})
    return result


def split_alternating(subject, teacher_text):
    """«A / B» — дарсҳои ҳафтаи сурат ва махраҷ."""
    if " / " not in subject and not subject.endswith("/"):
        return [(subject, teacher_text, "all")]
    s_parts = [p.strip() for p in subject.rstrip("/ ").split(" / ")]
    if subject.rstrip().endswith("/"):
        s_parts.append("")
    t_parts = []
    for p in re.split(r"\s*/\s*", teacher_text):
        if t_parts and t_parts[-1] in ("м", "с") and p[:1] in ("к", "п"):
            t_parts[-1] += "/" + p
        else:
            t_parts.append(p)
    labels = ["numerator", "denominator"]
    out = []
    for i, sp in enumerate(s_parts[:2]):
        if sp:
            out.append((sp, t_parts[i] if i < len(t_parts) else "", labels[i]))
    return out


def parse_page(rows, groups, shift, fixes=None, row_patches=None):
    """rows — натиҷаи pdfplumber (рӯйхати сатрҳо). groups — [(курс, ҳарфҳо, забон), ...]."""
    rows = [list(r) for r in rows]
    for (ri, ci), val in (row_patches or {}).items():
        rows[ri][ci] = val
    aud_cols = [i for i, c in enumerate(rows[1]) if c and c.startswith("АУД")]
    if len(aud_cols) != len(groups):
        raise ValueError(f"Шумораи сутунҳо ({len(aud_cols)}) ба шумораи гурӯҳҳо ({len(groups)}) мувофиқ нест")
    entries, warnings = [], []
    day_idx, prev = -1, None
    for r in range(2, len(rows)):
        row = rows[r]
        t = (row[1] or "").strip()
        if not TIME_RE.match(t):
            continue
        h, m = map(int, t.split(":"))
        minutes = h * 60 + m
        if prev is None or minutes <= prev:
            day_idx += 1
        prev = minutes
        if day_idx >= len(DAYS):
            warnings.append(f"Сатри {r}: рӯзи иловагӣ нодида гирифта шуд")
            continue
        nxt = rows[r + 1] if r + 1 < len(rows) and not TIME_RE.match((rows[r + 1][1] or "").strip()) else None
        for gi, a in enumerate(aud_cols):
            subj_raw = row[a + 1] or ""
            if "К / м" in subj_raw or "К/м" in subj_raw:
                continue
            teacher_raw = (nxt[a + 1] if nxt else "") or ""
            lines = [ln for ln in subj_raw.split("\n") if ln.strip()]
            if len(lines) > 1 and looks_like_teacher(lines[-1]) and not teacher_raw.strip():
                teacher_raw, lines = lines[-1], lines[:-1]
            subject = clean(" ".join(lines), fixes)
            if not subject or subject.upper() == "ТАЙЁРИИ ҲАРБӢ":
                continue
            if re.search(r"\b[FS]-\d+\b", subject):
                warnings.append(f"Сатри {r}, сутуни {a + 1}: якчанд ячейка якҷоя шудаанд — дастӣ санҷед")
                continue
            course, letters, lang = groups[gi]
            for s, tch, parity in split_alternating(subject, clean(teacher_raw, fixes)):
                entries.append({
                    "course": course, "group": letters, "language": lang, "shift": shift,
                    "day": DAYS[day_idx], "start": f"{h:02d}:{m:02d}", "end": f"{h:02d}:50",
                    "room": clean(row[a]).replace(" ", ""), "subject": s, "week_parity": parity,
                    "teachers": parse_teachers(tch, fixes),
                })
    return entries, warnings


def canonical_subject(name, lang):
    if lang == "ru" or name in RU_TO_TG:
        name = RU_TO_TG.get(name, name)
    return TG_ALIASES.get(name, name)


def _name_key(n):
    k = n.lower().replace("дж", "ч")
    for a, b in (("ҳ", "х"), ("қ", "к"), ("ӣ", "и"), ("ӯ", "у"), ("ҷ", "ч"), ("ғ", "г"), ("ё", "е")):
        k = k.replace(a, b)
    return re.sub(r"[\s.]", "", k)


def _tajik_score(n):
    return sum(n.count(c) for c in "ҲҳҚқӢӣӮӯҶҷҒғ")


def canonical_teachers(names):
    """Шаклҳои гуногуни як ному насабро (русӣ/тоҷикӣ, бо/бе номи падар) ягона мекунад."""
    by_key = {}
    for n in names:
        by_key.setdefault(_name_key(n), []).append(n)
    canon = {}
    for group in by_key.values():
        best = max(group, key=lambda n: (_tajik_score(n), len(n)))
        for n in group:
            canon[n] = best
    bests = set(canon.values())
    for n in list(bests):
        parts = n.split(" ", 1)
        if len(parts) != 2:
            continue
        sur, ini = parts
        fuller = [m for m in bests if m != n and m.startswith(sur + " ") and m.split(" ", 1)[1].startswith(ini)
                  and len(m) > len(n)]
        if len(fuller) == 1:
            for x, y in list(canon.items()):
                if y == n:
                    canon[x] = fuller[0]
    return canon


def build_seed(entries, electives=(), meta=None, notes=()):
    raw = {}
    for e in list(entries) + list(electives):
        for t in e["teachers"]:
            if not t.get("group"):
                raw.setdefault(t["name"], set())
                if t.get("title"):
                    raw[t["name"]].add(t["title"])
    canon = canonical_teachers(raw.keys())
    teachers = {}
    for n, c in canon.items():
        t = teachers.setdefault(c, {"name": c, "aliases": set(), "titles": set()})
        if n != c:
            t["aliases"].add(n)
        t["titles"] |= raw[n]

    def map_t(lst):
        return [{"name": "гурӯҳи устодон", "group": True} if t.get("group") else
                {"name": canon[t["name"]], "title": t.get("title", "")} for t in lst]

    subjects, groups, rooms, out = {}, {}, set(), []
    for e in entries:
        cs = canonical_subject(e["subject"], e["language"])
        s = subjects.setdefault(cs, {"courses": set(), "languages": set()})
        s["courses"].add(e["course"])
        s["languages"].add(e["language"])
        code = f'{e["course"]}-{e["group"]}'
        groups[code] = {"code": code, "course": e["course"], "letters": e["group"], "language": e["language"],
                        "shift": e["shift"]}
        if e["room"]:
            rooms.add(e["room"])
        out.append({"group": code, "day": e["day"], "start": e["start"], "end": e["end"], "room": e["room"],
                    "subject": cs, "subject_label": e["subject"], "week_parity": e["week_parity"],
                    "teachers": map_t(e["teachers"])})
    el_out = []
    for e in electives:
        rooms.add(e["room"])
        el_out.append({"course": e["course"], "day": e["day"], "start": e["start"], "end": e["end"],
                       "room": e["room"], "title": e["title"], "teachers": map_t(e["teachers"])})
    return {
        "meta": meta or {}, "notes": list(notes),
        "groups": sorted(groups.values(), key=lambda g: g["code"]), "rooms": sorted(rooms),
        "subjects": [{"name_tg": k, "courses": sorted(v["courses"]), "languages": sorted(v["languages"])}
                     for k, v in sorted(subjects.items())],
        "teachers": [{"name": n, "aliases": sorted(t["aliases"]),
                      "title_hints": sorted({TITLE_NAMES.get(x, x) for x in t["titles"]})}
                     for n, t in sorted(teachers.items())],
        "entries": out, "electives": el_out,
    }


def extract_tables(pdf_path):
    import pdfplumber

    with pdfplumber.open(pdf_path) as pdf:
        return [max(p.find_tables(), key=lambda t: len(t.extract())).extract() for p in pdf.pages]


def parse_pdf(pdf_path, layouts=None, shifts=None, fixes=None, row_patches=None):
    """layouts: {page_index: [(course, letters, lang), ...]} — агар сарлавҳаҳо худкор муайян нашаванд."""
    tables = extract_tables(pdf_path)
    all_entries, warnings = [], []
    for pi, rows in enumerate(tables):
        aud_count = len([c for c in rows[1] if c and c.startswith("АУД")])
        groups = (layouts or {}).get(pi) or detect_groups(rows[0], aud_count)
        if not groups:
            warnings.append(f"Саҳифаи {pi + 1}: гурӯҳҳо худкор муайян нашуданд — layout-ро дастӣ диҳед")
            continue
        shift = (shifts or {}).get(pi) or (1 if any((r[1] or "").strip() == "8:00" for r in rows) else 2)
        e, w = parse_page(rows, groups, shift, fixes, (row_patches or {}).get(pi))
        all_entries += e
        warnings += [f"Саҳифаи {pi + 1}: {x}" for x in w]
    return all_entries, warnings
