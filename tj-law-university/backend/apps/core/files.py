"""Додани файлҳои ҳифзшуда бо дастгирии HTTP Range (барои PDF, аудио ва видео)."""
import mimetypes
import os
import re

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse

RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")


def _iter_file(path, start, length, chunk=64 * 1024):
    with open(path, "rb") as fh:
        fh.seek(start)
        remaining = length
        while remaining > 0:
            data = fh.read(min(chunk, remaining))
            if not data:
                break
            remaining -= len(data)
            yield data


def serve_protected(request, field_file, download_name=None, as_attachment=False):
    if not field_file:
        raise Http404("Файл мавҷуд нест")
    path = field_file.path
    if not os.path.exists(path):
        raise Http404("Файл дар сервер ёфт нашуд")
    content_type = mimetypes.guess_type(path)[0] or "application/octet-stream"
    disposition = "attachment" if as_attachment else "inline"
    name = download_name or os.path.basename(path)

    if settings.USE_X_ACCEL_REDIRECT:
        rel = os.path.relpath(path, settings.MEDIA_ROOT)
        resp = HttpResponse(content_type=content_type)
        resp["X-Accel-Redirect"] = settings.PROTECTED_MEDIA_INTERNAL_URL + rel
        resp["Content-Disposition"] = f"{disposition}; filename*=UTF-8''{_quote(name)}"
        return resp

    size = os.path.getsize(path)
    rng = request.headers.get("Range")
    if rng:
        m = RANGE_RE.match(rng)
        if m:
            start_s, end_s = m.groups()
            if start_s == "":
                length = int(end_s)
                start = max(size - length, 0)
                end = size - 1
            else:
                start = int(start_s)
                end = int(end_s) if end_s else size - 1
            end = min(end, size - 1)
            if start > end or start >= size:
                resp = HttpResponse(status=416)
                resp["Content-Range"] = f"bytes */{size}"
                return resp
            length = end - start + 1
            resp = StreamingHttpResponse(_iter_file(path, start, length), status=206, content_type=content_type)
            resp["Content-Range"] = f"bytes {start}-{end}/{size}"
            resp["Content-Length"] = str(length)
            resp["Accept-Ranges"] = "bytes"
            resp["Content-Disposition"] = f"{disposition}; filename*=UTF-8''{_quote(name)}"
            resp["Cache-Control"] = "private, max-age=3600"
            return resp
    resp = FileResponse(open(path, "rb"), content_type=content_type, as_attachment=as_attachment, filename=name)
    resp["Accept-Ranges"] = "bytes"
    resp["Cache-Control"] = "private, max-age=3600"
    return resp


def _quote(name):
    from urllib.parse import quote

    return quote(name)
