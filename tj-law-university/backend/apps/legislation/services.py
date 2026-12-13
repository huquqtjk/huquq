from django.db import transaction

from apps.core.text import fold_for_search

from .models import Amendment, ArticleRevision, LegalArticle, Legislation
from .parser import parse_act


def text_from_upload(uploaded):
    """Матнро аз .txt/.html ё .pdf мегирад."""
    name = (uploaded.name or "").lower()
    if name.endswith(".pdf"):
        import pdfplumber

        with pdfplumber.open(uploaded) as pdf:
            return "\n".join((p.extract_text() or "") for p in pdf.pages)
    raw = uploaded.read()
    for enc in ("utf-8", "cp1251"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise ValueError("Рамзгузории матн муайян нашуд (UTF-8 ё Windows-1251 лозим аст)")
    if name.endswith((".html", ".htm")):
        import re
        from html import unescape

        text = re.sub(r"<(br|p|div|li|h\d)[^>]*>", "\n", text, flags=re.I)
        text = unescape(re.sub(r"<[^>]+>", "", text))
    return text


@transaction.atomic
def load_text(legislation: Legislation, raw_text: str, revision_date=None, keep_history=True):
    """Матни санадро ба моддаҳо ҷудо карда сабт мекунад; матни пешинаи моддаҳо ба таърих мегузарад."""
    act = parse_act(raw_text)
    if not act.articles:
        raise ValueError("Дар матн ягон модда ёфт нашуд. Санҷед, ки сарлавҳаҳо бо «Моддаи N.» оғоз мешаванд.")
    existing = {a.number: a for a in legislation.articles.all()}
    created = updated = 0
    seen = set()
    for pa in act.articles:
        seen.add(pa.number)
        art = existing.get(pa.number)
        if art is None:
            LegalArticle.objects.create(legislation=legislation, number=pa.number, sort_key=pa.sort_key,
                                        title=pa.title, chapter=pa.chapter, part=pa.part, text=pa.text,
                                        text_folded=fold_for_search(pa.title + " " + pa.text),
                                        is_repealed=pa.is_repealed, revision_date=revision_date)
            created += 1
        elif art.text.strip() != pa.text.strip() or art.title != pa.title:
            if keep_history:
                ArticleRevision.objects.create(article=art, text=art.text, valid_to=revision_date,
                                               valid_from=art.revision_date)
            art.title, art.text, art.chapter, art.part = pa.title, pa.text, pa.chapter, pa.part
            art.sort_key, art.is_repealed, art.revision_date = pa.sort_key, pa.is_repealed, revision_date
            art.text_folded = fold_for_search(pa.title + " " + pa.text)
            art.save()
            updated += 1
    for d, num in act.amendments:
        Amendment.objects.get_or_create(legislation=legislation, act_number=num, act_date=d,
                                        defaults={"amending_act": f"Қонуни ҶТ аз {d:%d.%m.%Y} №{num}"})
    legislation.full_text = raw_text
    legislation.is_text_loaded = True
    legislation.text_revision_date = revision_date
    legislation.save(update_fields=["full_text", "is_text_loaded", "text_revision_date", "updated_at"])
    return {"articles": len(act.articles), "created": created, "updated": updated,
            "amendments_found": len(act.amendments), "missing_in_new_text": sorted(set(existing) - seen)}


def search_articles(query, legislation=None, limit=50):
    q = fold_for_search(query)
    qs = LegalArticle.objects.select_related("legislation")
    if legislation is not None:
        qs = qs.filter(legislation=legislation)
    if not q:
        return qs.none()
    terms = [t for t in q.split() if len(t) > 1][:6]
    for t in terms:
        qs = qs.filter(text_folded__contains=t)
    return qs.order_by("legislation__order", "sort_key")[:limit]
