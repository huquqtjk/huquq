"""Settings for the automated test-suite (SQLite in memory, console SMS, OTP exposed)."""
import os

os.environ.setdefault("DJANGO_DEBUG", "1")
os.environ.pop("POSTGRES_DB", None)
os.environ.pop("REDIS_URL", None)
os.environ.pop("S3_BUCKET", None)

from .settings import *  # noqa: E402,F401,F403

DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.Argon2PasswordHasher"]
DEV_EXPOSE_OTP = True
SECURE_SSL_REDIRECT = False
MEDIA_ROOT = BASE_DIR / "test-media"  # noqa: F405
SIGNING_KEY_PATH = str(BASE_DIR / "test-media" / "signing.pem")  # noqa: F405
REST_FRAMEWORK = {**REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": {k: "10000/min" for k in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]}}  # noqa: F405
# The Django test runner forces DEBUG off at runtime; tests still need a throwaway signing key.
SIGNING_KEY_AUTOGEN = True
