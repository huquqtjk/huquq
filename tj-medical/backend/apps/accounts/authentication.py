import jwt
from django.utils import timezone
from rest_framework import authentication, exceptions

from .models import Device, User
from .services import decode_access


class JWTAuthentication(authentication.BaseAuthentication):
    """``Authorization: Bearer <access>``. The token is bound to a device session, so revoking
    a device (or the account) cuts access immediately, not when the token expires."""
    keyword = "Bearer"

    def authenticate(self, request):
        header = authentication.get_authorization_header(request).decode("latin-1")
        if not header:
            return None
        parts = header.split()
        if len(parts) != 2 or parts[0] != self.keyword:
            raise exceptions.AuthenticationFailed("invalid_authorization_header")
        try:
            payload = decode_access(parts[1])
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed("token_expired") from None
        except jwt.InvalidTokenError:
            raise exceptions.AuthenticationFailed("token_invalid") from None
        try:
            user = User.objects.select_related("institution").get(pk=int(payload["sub"]))
            device = Device.objects.get(pk=payload["did"], user=user)
        except (User.DoesNotExist, Device.DoesNotExist, ValueError):
            raise exceptions.AuthenticationFailed("token_invalid") from None
        if not user.is_active or user.role != payload.get("role"):
            raise exceptions.AuthenticationFailed("account_inactive")
        if device.revoked_at is not None:
            raise exceptions.AuthenticationFailed("device_revoked")
        now = timezone.now()
        if (now - device.last_seen_at).total_seconds() > 300:
            Device.objects.filter(pk=device.pk).update(last_seen_at=now)
        request.device = device
        return user, payload

    def authenticate_header(self, request):
        return self.keyword
