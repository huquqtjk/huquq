"""Истинодҳои имзошудаи кӯтоҳмуддат барои <audio>, <video> ва PDF Reader.

Браузер ба <audio src> сарлавҳаи Authorization илова карда наметавонад, бинобар ин
API истиноди муваққатӣ (то 2 соат) медиҳад, ки танҳо ба як объекти мушаххас эътибор дорад.
"""
from django.contrib.auth import get_user_model
from django.core import signing
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

SALT = "tjlaw.media"
MAX_AGE = 2 * 60 * 60


def make_token(user, kind, obj_id):
    return signing.TimestampSigner(salt=SALT).sign_object({"u": user.pk, "k": kind, "o": int(obj_id)})


class SignedMediaAuthentication(BaseAuthentication):
    def authenticate(self, request):
        token = request.query_params.get("token")
        if not token:
            return None
        try:
            data = signing.TimestampSigner(salt=SALT).unsign_object(token, max_age=MAX_AGE)
        except signing.BadSignature as e:
            raise AuthenticationFailed("Истинод нодуруст ё мӯҳлаташ гузаштааст.") from e
        user = get_user_model().objects.filter(pk=data["u"], is_active=True).first()
        if user is None:
            raise AuthenticationFailed("Корбар ёфт нашуд.")
        return user, {"media": data}


def check_media_scope(request, kind, obj_id):
    """Агар дархост бо токени имзошуда омада бошад, он бояд маҳз барои ҳамин объект бошад."""
    auth = getattr(request, "auth", None)
    if isinstance(auth, dict) and "media" in auth:
        m = auth["media"]
        return m.get("k") == kind and m.get("o") == int(obj_id)
    return True
