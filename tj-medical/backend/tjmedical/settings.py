"""TJ MEDICAL - Django settings. All secrets come from environment variables (see .env.example)."""
from datetime import timedelta
from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent


def env(name, default=None):
    return os.environ.get(name, default)


def env_bool(name, default=False):
    return str(env(name, str(default))).lower() in ("1", "true", "yes", "on")


DEBUG = env_bool("DJANGO_DEBUG", False)
SECRET_KEY = env("DJANGO_SECRET_KEY") or ("dev-insecure-key-change-me-0123456789abcdef" if DEBUG else None)
if not SECRET_KEY:
    raise RuntimeError("DJANGO_SECRET_KEY must be set when DEBUG is off")

ALLOWED_HOSTS = [h.strip() for h in env("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in env("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",") if o.strip()]
PUBLIC_BASE_URL = env("PUBLIC_BASE_URL", "http://localhost:3000")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "apps.accounts",
    "apps.registry",
    "apps.health",
    "apps.audit",
    "apps.api",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "apps.audit.middleware.RequestContextMiddleware",
]

ROOT_URLCONF = "tjmedical.urls"
WSGI_APPLICATION = "tjmedical.wsgi.application"
ASGI_APPLICATION = "tjmedical.asgi.application"

TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [],
    "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]

# ---- Database: PostgreSQL in Docker/production, SQLite only for a quick local try-out ----
if env("POSTGRES_DB"):
    DATABASES = {"default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB"),
        "USER": env("POSTGRES_USER", "tjmedical"),
        "PASSWORD": env("POSTGRES_PASSWORD", ""),
        "HOST": env("POSTGRES_HOST", "db"),
        "PORT": env("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": 60,
        "OPTIONS": {"sslmode": env("POSTGRES_SSLMODE", "prefer")},
    }}
else:
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}

# ---- Cache (Redis): rate limits, login lockouts, OTP throttling ----
if env("REDIS_URL"):
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": env("REDIS_URL")}}
else:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

AUTH_USER_MODEL = "accounts.User"

# Argon2id first: new and re-hashed passwords use Argon2id (argon2-cffi).
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "tg"
LANGUAGES = [("tg", "Тоҷикӣ"), ("ru", "Русский"), ("en", "English")]
TIME_ZONE = "Asia/Dushanbe"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = Path(env("MEDIA_ROOT", str(BASE_DIR / "media")))
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
DATA_UPLOAD_MAX_MEMORY_SIZE = 12 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 12 * 1024 * 1024
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
ALLOWED_ATTACHMENT_TYPES = ("application/pdf", "image/jpeg", "image/png", "application/dicom")

# ---- File storage: encrypted blobs; S3-compatible in production (MinIO, Ceph, ...) ----
if env("S3_BUCKET"):
    STORAGES = {
        "default": {"BACKEND": "storages.backends.s3.S3Storage", "OPTIONS": {
            "bucket_name": env("S3_BUCKET"), "endpoint_url": env("S3_ENDPOINT_URL"),
            "access_key": env("S3_ACCESS_KEY"), "secret_key": env("S3_SECRET_KEY"),
            "region_name": env("S3_REGION", "us-east-1"), "default_acl": "private",
            "querystring_auth": True, "file_overwrite": False}},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
else:
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }

# ---- REST API ----
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.accounts.authentication.JWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": env("THROTTLE_ANON", "60/min"),
        "user": env("THROTTLE_USER", "600/min"),
        "auth": env("THROTTLE_AUTH", "10/min"),
        "otp": env("THROTTLE_OTP", "5/min"),
        "emergency": "10/hour",
        "search": "60/min",
    },
    "EXCEPTION_HANDLER": "apps.api.exceptions.handler",
    "UNAUTHENTICATED_USER": None,
}

# ---- Tokens / MFA ----
JWT_SIGNING_KEY = env("JWT_SIGNING_KEY") or SECRET_KEY
if len(JWT_SIGNING_KEY.encode()) < 32 and not DEBUG:
    raise RuntimeError("JWT signing key must be at least 32 bytes (set JWT_SIGNING_KEY or a longer DJANGO_SECRET_KEY)")
ACCESS_TOKEN_TTL = timedelta(minutes=int(env("ACCESS_TOKEN_MINUTES", "15")))
REFRESH_TOKEN_TTL = timedelta(days=int(env("REFRESH_TOKEN_DAYS", "30")))
STAFF_REFRESH_TOKEN_TTL = timedelta(hours=int(env("STAFF_REFRESH_TOKEN_HOURS", "12")))
OTP_TTL = timedelta(minutes=5)
OTP_MAX_ATTEMPTS = 5
OTP_HASH_SECRET = env("OTP_HASH_SECRET") or SECRET_KEY
LOGIN_MAX_FAILURES = 5
LOGIN_LOCK_MINUTES = 15
REFRESH_COOKIE_NAME = "tjm_refresh"
REFRESH_COOKIE_SECURE = not DEBUG

# SMS gateway: "console" (development) or "http" (production gateway of a TJ operator)
SMS_BACKEND = env("SMS_BACKEND", "console")
SMS_HTTP_URL = env("SMS_HTTP_URL", "")
SMS_HTTP_TOKEN = env("SMS_HTTP_TOKEN", "")
SMS_SENDER = env("SMS_SENDER", "TJMEDICAL")
# Shows the OTP in API responses so testers can sign in without an SMS gateway. Never in production.
DEV_EXPOSE_OTP = env_bool("DEV_EXPOSE_OTP", DEBUG)
if DEV_EXPOSE_OTP and not DEBUG:
    raise RuntimeError("DEV_EXPOSE_OTP must not be enabled when DEBUG is off")

# ---- Encryption at rest ----
FIELD_ENCRYPTION_KEYS = env("FIELD_ENCRYPTION_KEYS", "")  # "k1:<b64>,k2:<b64>"
FIELD_ENCRYPTION_ACTIVE_KEY = env("FIELD_ENCRYPTION_ACTIVE_KEY", "k1")
BLIND_INDEX_KEY = env("BLIND_INDEX_KEY", "")
FILE_MASTER_KEY = env("FILE_MASTER_KEY", "")
SIGNING_KEY_PATH = env("SIGNING_KEY_PATH", str(BASE_DIR / "secrets" / "signing_ed25519.pem"))
SIGNING_KEY_ID = env("SIGNING_KEY_ID", "tjm-dev-1")
# Generate a throwaway signing key when none exists (development only; production must provide one).
SIGNING_KEY_AUTOGEN = DEBUG
if not DEBUG and not (FIELD_ENCRYPTION_KEYS and BLIND_INDEX_KEY and FILE_MASTER_KEY):
    raise RuntimeError("Encryption keys (FIELD_ENCRYPTION_KEYS, BLIND_INDEX_KEY, FILE_MASTER_KEY) are required in production")

# ---- Access rules ----
EMERGENCY_ACCESS_HOURS = 4
SHARE_TOKEN_MINUTES = 15
MAX_CONSENT_HOURS = 24 * 365

# ---- CORS (only needed when the web app is served from a different origin) ----
CORS_ALLOWED_ORIGINS = [o.strip() for o in env("CORS_ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = ["authorization", "content-type", "accept-language", "x-tjm-client", "x-request-id"]

# ---- HTTPS / headers ----
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", not DEBUG)
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_HSTS_SECONDS = 0 if DEBUG else 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SECURE_HSTS_PRELOAD = False
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
ADMIN_URL = env("DJANGO_ADMIN_URL", "ops-console/")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": env("LOG_LEVEL", "INFO")},
}

APP_VERSION = "1.0.0-prototype"
