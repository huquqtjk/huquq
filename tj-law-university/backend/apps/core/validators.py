import os
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.deconstruct import deconstructible

from .filecheck import UploadRejected, check_upload


@deconstructible
class SecureFileValidator:
    """Валидатори Django барои FileField: пасванд, ҳаҷм ва имзои дохилии файл."""

    def __init__(self, kind):
        self.kind = kind

    def __call__(self, f):
        pos = f.tell() if hasattr(f, "tell") else 0
        try:
            f.seek(0)
            header = f.read(64)
            f.seek(pos)
        except Exception:  # noqa: BLE001
            header = b""
        if isinstance(header, str):
            header = header.encode("utf-8", "ignore")
        max_mb = settings.UPLOAD_LIMITS_MB.get(self.kind, 50)
        try:
            check_upload(getattr(f, "name", ""), header, getattr(f, "size", 0) or 0, self.kind, max_mb)
        except UploadRejected as e:
            raise ValidationError(str(e)) from e

    def __eq__(self, other):
        return isinstance(other, SecureFileValidator) and other.kind == self.kind


@deconstructible
class RandomPath:
    """Номи файлро бо UUID иваз мекунад, то номи аслӣ ба роҳ таъсир нарасонад."""

    def __init__(self, prefix):
        self.prefix = prefix

    def __call__(self, instance, filename):
        ext = os.path.splitext(filename)[1].lower()[:10]
        return f"{self.prefix}/{uuid.uuid4().hex[:2]}/{uuid.uuid4().hex}{ext}"

    def __eq__(self, other):
        return isinstance(other, RandomPath) and other.prefix == self.prefix
