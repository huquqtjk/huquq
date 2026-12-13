"""Токен бо мӯҳлат: пас аз TOKEN_TTL_DAYS рӯз токен беэътибор мешавад ва бояд аз нав ворид шуд."""
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed


class ExpiringTokenAuthentication(TokenAuthentication):
    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        if token.created < timezone.now() - timedelta(days=settings.TOKEN_TTL_DAYS):
            token.delete()
            raise AuthenticationFailed("Token expired")
        return user, token
