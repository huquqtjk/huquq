from .audit import client_ip
from .models import AuditLog

SKIP_PREFIXES = ("/api/v1/auth/token/refresh/", "/api/health/")
MUTATING = {"POST", "PUT", "PATCH", "DELETE"}


class SecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.setdefault("Permissions-Policy", "camera=(), microphone=(self), geolocation=()")
        if request.path.startswith("/api/"):
            response.setdefault("Cache-Control", "no-store")
        return response


class AuditLogMiddleware:
    """Ҳар дархости тағйирдиҳандаи API-ро сабт мекунад (бе бадани дархост — паролҳо сабт намешаванд)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.method in MUTATING and request.path.startswith("/api/") and not request.path.startswith(SKIP_PREFIXES):
            user = getattr(request, "user", None)
            try:
                AuditLog.objects.create(
                    user=user if user is not None and user.is_authenticated else None,
                    action="api." + request.method.lower(),
                    method=request.method,
                    path=request.path[:500],
                    status_code=response.status_code,
                    ip_address=client_ip(request),
                    user_agent=request.META.get("HTTP_USER_AGENT", "")[:500],
                )
            except Exception:  # noqa: BLE001
                pass
        return response
