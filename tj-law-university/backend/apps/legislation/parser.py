"""Таҳлили матни санадҳои меъёрии ҳуқуқӣ (Конститутсия, кодексҳо, қонунҳо).

Модули мустақил (бе Django), то бо pytest-и оддӣ санҷида шавад.
Матни расмии санадҳо аз сомонаи Маркази миллии қонунгузорӣ (mmk.tj) ё нашри
расмӣ гирифта мешавад; ин модул танҳо онро ба моддаҳо ҷудо мекунад.
"""
import re
from dataclasses import dataclass, field
from datetime import date

try:  # дар дохили лоиҳа
    from apps.core.text import fix_legacy_tajik
except ImportError:  # барои тестҳои мустақил
    from ..core.text import fix_legacy_tajik  # type: ignore

ARTICLE_RE = re.compile(
    r"^\s*(?:Моддаи|МОДДАИ|Статья|СТАТЬЯ|Article)\s+(\d+(?:[\.\-]\d+)?(?:\(\d+\))?)\s*[\.:]?\s*(.*)$")
CHAPTER_RE = re.compile(r"^\s*(?:БОБИ|Боби|ГЛАВА|Глава)\s+([\dIVXLC]+)\.?\s*(.*)$")
PART_RE = re.compile(r"^\s*(?:ҚИСМИ|Қисми|ФАСЛИ|Фасли|РАЗДЕЛ|Раздел|ЧАСТЬ)\s+([\dIVXLC]+|[А-ЯЁҲҚҶҒӮӢа-яёҳқҷғӯӣ]+)\.?\s*(.*)$")
AMEND_RE = re.compile(r"аз\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s*(?:с\.\s*)?№\s*(\d+)", re.IGNORECASE)
HEADER_AMEND_RE = re.compile(r"\((?:Қонуни|Қонунҳои)\s+ҶТ\s+([^)]*)\)")
REPEALED_RE = re.compile(r"(хориҷ карда шуд|хориҷ карда шудааст|утратила силу|исключена)", re.IGNORECASE)


@dataclass
class ParsedArticle:
    number: str
    title: str
    text: str
    chapter: str = ""
    part: str = ""
    sort_key: int = 0
    is_repealed: bool = False


@dataclass
class ParsedAct:
    title: str = ""
    preamble: str = ""
    articles: list = field(default_factory=list)
    amendments: list = field(default_factory=list)  # [(date, number)]


def article_sort_key(number: str) -> int:
    m = re.match(r"(\d+)(?:[\.\-](\d+))?(?:\((\d+)\))?", number)
    if not m:
        return 0
    a = int(m.group(1))
    b = int(m.group(2) or m.group(3) or 0)
    return a * 1000 + b


def parse_amendments(text: str):
    """Истинодҳои «(Қонуни ҶТ аз 2.01.2018 № 1501, аз 20.06.2024 №2076)»-ро меёбад."""
    found = []
    for block in HEADER_AMEND_RE.findall(text):
        for d, m, y, num in AMEND_RE.findall(block):
            try:
                found.append((date(int(y), int(m), int(d)), num))
            except ValueError:
                continue
    seen, out = set(), []
    for item in found:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def parse_act(raw_text: str) -> ParsedAct:
    text = fix_legacy_tajik(raw_text).replace("\r\n", "\n").replace("\r", "\n")
    # рақами саҳифаҳо ва сатрҳои холии такрорӣ
    lines = [ln.rstrip() for ln in text.split("\n")]
    lines = [ln for ln in lines if not re.fullmatch(r"\s*\d{1,4}\s*", ln)]
    act = ParsedAct()
    act.amendments = parse_amendments(text[:5000])
    chapter = part = ""
    current = None
    buf = []
    preamble = []

    def flush():
        nonlocal current, buf
        if current is not None:
            body = "\n".join(buf).strip()
            body = re.sub(r"\n{3,}", "\n\n", body)
            current.text = body
            current.is_repealed = bool(REPEALED_RE.search(current.title + " " + body[:200])) and len(body) < 400
            act.articles.append(current)
        current, buf = None, []

    for ln in lines:
        m = ARTICLE_RE.match(ln)
        if m:
            flush()
            number, title = m.group(1), m.group(2).strip()
            current = ParsedArticle(number=number, title=title, text="", chapter=chapter, part=part,
                                    sort_key=article_sort_key(number))
            continue
        mc = CHAPTER_RE.match(ln)
        if mc and (ln.strip().isupper() or ln.strip().startswith(("БОБИ", "ГЛАВА", "Боби", "Глава"))):
            flush()
            chapter = f"Боби {mc.group(1)}. {mc.group(2).strip()}".strip()
            continue
        mp = PART_RE.match(ln)
        if mp and ln.strip().isupper():
            flush()
            part = ln.strip()
            continue
        if current is None:
            if ln.strip():
                preamble.append(ln.strip())
        else:
            buf.append(ln)
    flush()
    if preamble:
        act.title = preamble[0]
        act.preamble = "\n".join(preamble[1:])
    # рақамҳои такрорӣ (мас. мундариҷа дар аввал): охирин нусхаи пурраро нигоҳ медорем
    uniq = {}
    for a in act.articles:
        if a.number not in uniq or len(a.text) > len(uniq[a.number].text):
            uniq[a.number] = a
    act.articles = sorted(uniq.values(), key=lambda a: a.sort_key)
    return act
