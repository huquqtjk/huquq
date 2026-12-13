import logging

from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


def exception_handler(exc, context):
    """Ҷавобҳои хатогиро ба шакли ягона меорад: {"detail": ..., "errors": {...}}."""
    response = drf_exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API error", exc_info=exc)
        return None
    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        return response
    response.data = {"detail": "Маълумоти воридшуда нодуруст аст.", "errors": data}
    return response
