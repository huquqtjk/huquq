"""Санҷиши бехатари файлҳои боршаванда (бе вобастагӣ аз Django).

Танҳо ба пасванди файл бовар намекунем: имзои дохилии файл (magic bytes) низ санҷида мешавад.
"""
import os

ALLOWED = {
    "pdf": {".pdf"},
    "audio": {".mp3", ".m4a", ".ogg", ".oga", ".wav", ".aac", ".opus", ".webm"},
    "video": {".mp4", ".webm", ".m4v"},
    "image": {".jpg", ".jpeg", ".png", ".webp"},
    "document": {".pdf", ".docx", ".txt", ".html", ".htm"},
    "subtitle": {".vtt", ".srt", ".txt"},
}


def _is_mp4_family(h: bytes) -> bool:
    return len(h) >= 12 and h[4:8] == b"ftyp"


SIGNATURES = {
    ".pdf": lambda h: h.startswith(b"%PDF-"),
    ".mp3": lambda h: h.startswith(b"ID3") or (len(h) > 1 and h[0] == 0xFF and (h[1] & 0xE0) == 0xE0),
    ".m4a": _is_mp4_family,
    ".aac": lambda h: (len(h) > 1 and h[0] == 0xFF and (h[1] & 0xF6) == 0xF0) or _is_mp4_family(h),
    ".ogg": lambda h: h.startswith(b"OggS"),
    ".oga": lambda h: h.startswith(b"OggS"),
    ".opus": lambda h: h.startswith(b"OggS"),
    ".wav": lambda h: h.startswith(b"RIFF") and h[8:12] == b"WAVE",
    ".mp4": _is_mp4_family,
    ".m4v": _is_mp4_family,
    ".webm": lambda h: h.startswith(b"\x1a\x45\xdf\xa3"),
    ".jpg": lambda h: h.startswith(b"\xff\xd8\xff"),
    ".jpeg": lambda h: h.startswith(b"\xff\xd8\xff"),
    ".png": lambda h: h.startswith(b"\x89PNG\r\n\x1a\n"),
    ".webp": lambda h: h.startswith(b"RIFF") and h[8:12] == b"WEBP",
    ".docx": lambda h: h.startswith(b"PK\x03\x04"),
    ".vtt": lambda h: h.lstrip(b"\xef\xbb\xbf").startswith(b"WEBVTT"),
}

TEXT_EXTS = {".txt", ".srt", ".html", ".htm"}


class UploadRejected(ValueError):
    pass


def check_upload(filename: str, header: bytes, size: int, kind: str, max_mb: int) -> str:
    """Санҷиш. Пасвандро бармегардонад ё UploadRejected мебарорад."""
    ext = os.path.splitext(filename or "")[1].lower()
    allowed = ALLOWED.get(kind)
    if allowed is None:
        raise UploadRejected(f"Навъи номаълуми файл: {kind}")
    if ext not in allowed:
        raise UploadRejected(f"Пасванди «{ext or '—'}» барои ин бахш иҷозат нест. Иҷозатдодашуда: {', '.join(sorted(allowed))}")
    if size <= 0:
        raise UploadRejected("Файл холӣ аст.")
    if size > max_mb * 1024 * 1024:
        raise UploadRejected(f"Ҳаҷми файл аз {max_mb} МБ зиёд аст.")
    if ext in TEXT_EXTS:
        if b"\x00" in header:
            raise UploadRejected("Файли матнӣ рамзҳои бинарӣ дорад.")
        if ext in (".html", ".htm") and b"<script" in header.lower():
            raise UploadRejected("Файли HTML набояд скрипт дошта бошад.")
        return ext
    sig = SIGNATURES.get(ext)
    if sig and not sig(header):
        raise UploadRejected("Мундариҷаи файл ба пасванди он мувофиқ нест.")
    return ext
