import re

from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

PHONE_RE = re.compile(r"^\+992\d{9}$")


def normalize_phone(value: str) -> str:
    digits = re.sub(r"[^\d+]", "", value or "")
    if digits.startswith("992") and len(digits) == 12:
        digits = "+" + digits
    if len(digits) == 9 and digits.isdigit():
        digits = "+992" + digits
    return digits


def client_ip(request):
    return request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR")


def lang_of(request) -> str:
    lang = (request.query_params.get("lang") if hasattr(request, "query_params") else None) \
        or (request.META.get("HTTP_ACCEPT_LANGUAGE") or "tj")[:2].lower()
    return {"tg": "tj", "tj": "tj", "ru": "ru", "en": "en"}.get(lang, "tj")


def error(code: str, status: int = 400, **extra) -> Response:
    return Response({"error": code, **extra}, status=status)


def roles(*allowed):
    class RolePermission(BasePermission):
        def has_permission(self, request, view):
            u = request.user
            return bool(u and getattr(u, "is_authenticated", False) and u.is_active and u.role in allowed)
    RolePermission.__name__ = "Role_" + "_".join(allowed)
    return RolePermission


class _ScopeThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        u = request.user
        ident = u.pk if (u is not None and getattr(u, "is_authenticated", False)) else self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class AuthThrottle(_ScopeThrottle):
    scope = "auth"


class OtpThrottle(_ScopeThrottle):
    scope = "otp"


class EmergencyThrottle(_ScopeThrottle):
    scope = "emergency"


class SearchThrottle(_ScopeThrottle):
    scope = "search"


def int_param(request, name, default, lo=1, hi=500):
    try:
        return max(lo, min(hi, int(request.query_params.get(name, default))))
    except (TypeError, ValueError):
        return default
