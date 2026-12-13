import logging
import threading

from django.db import close_old_connections, transaction

from apps.core.text import fix_legacy_tajik, fold_for_search

logger = logging.getLogger(__name__)


def extract_book_text(book_id):
    """Матни ҳар саҳифаро барои ҷустуҷӯ ва ёвари AI нигоҳ медорад."""
    from .models import Book, BookPage

    close_old_connections()
    try:
        book = Book.objects.get(pk=book_id)
        if not book.file:
            return 0
        import pdfplumber

        pages = []
        with pdfplumber.open(book.file.path) as pdf:
            for i, page in enumerate(pdf.pages, start=1):
                text = fix_legacy_tajik(page.extract_text() or "")
                pages.append(BookPage(book=book, number=i, text=text, text_folded=fold_for_search(text)))
            count = len(pdf.pages)
        with transaction.atomic():
            BookPage.objects.filter(book=book).delete()
            BookPage.objects.bulk_create(pages, batch_size=200)
            Book.objects.filter(pk=book.pk).update(text_extracted=True, pages=book.pages or count)
        return count
    except Exception:  # noqa: BLE001
        logger.exception("Book text extraction failed for %s", book_id)
        return 0
    finally:
        close_old_connections()


def schedule_extraction(book_id):
    transaction.on_commit(lambda: threading.Thread(target=extract_book_text, args=(book_id,), daemon=True).start())


def search_in_book(book, query, limit=50):
    q = fold_for_search(query)
    if len(q) < 2:
        return []
    results = []
    for page in book.page_texts.filter(text_folded__contains=q).only("number", "text", "text_folded")[:limit]:
        idx = page.text_folded.find(q)
        start = max(0, idx - 80)
        snippet = page.text[start: idx + len(q) + 120].replace("\n", " ")
        results.append({"page": page.number, "snippet": snippet})
    return results
