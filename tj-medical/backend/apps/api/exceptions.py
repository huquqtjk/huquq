from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from apps.health.models import AppendOnlyError
from core.sections import ValidationError as SectionError
from core.versioning import VersioningError


def handler(exc, context):
    if isinstance(exc, SectionError):
        return Response({"error": "validation_failed", "fields": exc.errors}, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, VersioningError):
        return Response({"error": "versioning", "detail": str(exc)}, status=status.HTTP_409_CONFLICT)
    if isinstance(exc, AppendOnlyError):
        return Response({"error": "append_only", "detail": str(exc)}, status=status.HTTP_409_CONFLICT)
    if isinstance(exc, DjangoValidationError):
        return Response({"error": "validation_failed", "detail": exc.messages}, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, PermissionError):
        return Response({"error": "forbidden", "detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
    response = exception_handler(exc, context)
    if response is not None and isinstance(response.data, dict) and "detail" in response.data:
        detail = response.data["detail"]
        code = getattr(detail, "code", None) or "error"
        response.data = {"error": str(detail) if code in ("authentication_failed",) else code, "detail": str(detail)}
    return response
