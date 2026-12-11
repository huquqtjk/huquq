"""Authentication services: OTP challenges, login lockout, token issuing and rotation."""
import hashlib
import secrets
import uuid
from datetime import timedelta

import jwt
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from core import otp, policy
from core.crypto import FieldCipher, key_from_b64

from .models import Device, LoginAttempt, OtpChallenge, User
from .sms import OTP_TEXT, send_sms


# ------------------------------------------------------------------ field encryption
_cipher = None


def field_cipher() -> FieldCipher:
    global _cipher
    if _cipher is None:
        ring = {}
        for part in filter(None, (settings.FIELD_ENCRYPTION_KEYS or "").split(",")):
            kid, _, b64 = part.partition(":")
            ring[kid.strip()] = key_from_b64(b64.strip())
        if not ring:  # development only (settings refuse to start without keys in production)
            ring = {"dev": hashlib.sha256(("field:" + settings.SECRET_KEY).encode()).digest()}
            _cipher = FieldCipher(ring, "dev")
        else:
            _cipher = FieldCipher(ring, settings.FIELD_ENCRYPTION_ACTIVE_KEY)
    return _cipher


def blind_key() -> bytes:
    if settings.BLIND_INDEX_KEY:
        return key_from_b64(settings.BLIND_INDEX_KEY)
    return hashlib.sha256(("blind:" + settings.SECRET_KEY).encode()).digest()


def file_master_key() -> bytes:
    if settings.FILE_MASTER_KEY:
        return key_from_b64(settings.FILE_MASTER_KEY)
    return hashlib.sha256(("file:" + settings.SECRET_KEY).encode()).digest()


# ------------------------------------------------------------------ OTP
def start_challenge(user, purpose: str, *, ip=None, device_name="", platform="", client="", phone=None):
    method = "totp" if (purpose == "login" and user and user.mfa_method == "totp" and user.totp_secret_enc) else "sms"
    ch = OtpChallenge(user=user, purpose=purpose, method=method, ip=ip, device_name=device_name[:120],
                      platform=platform[:20], client=client[:10], expires_at=timezone.now() + settings.OTP_TTL)
    code = None
    if method == "sms":
        code = otp.generate_code()
        ch.code_hash = otp.hash_code(code, settings.OTP_HASH_SECRET, str(ch.id))
        target = phone or (user.phone if user else "")
        lang = (user.language if user else "tj") or "tj"
        send_sms(target, OTP_TEXT.get(lang, OTP_TEXT["tj"]).format(code=code))
    ch.save()
    return ch, code


def check_challenge(challenge_id, code: str, purpose: str):
    """Returns (challenge, error). Counts attempts; a challenge is single-use."""
    try:
        ch = OtpChallenge.objects.select_related("user").get(pk=challenge_id, purpose=purpose)
    except (OtpChallenge.DoesNotExist, ValueError, Exception):
        return None, "challenge_invalid"
    if not ch.usable():
        return None, "challenge_expired"
    ch.attempts += 1
    ok = False
    if ch.method == "totp" and ch.user:
        secret = field_cipher().decrypt(ch.user.totp_secret_enc, aad=f"user:{ch.user_id}")
        ok = otp.verify_totp(secret, code)
    else:
        ok = otp.verify_code(code, ch.code_hash, settings.OTP_HASH_SECRET, str(ch.id))
    if ok:
        ch.consumed_at = timezone.now()
    ch.save(update_fields=["attempts", "consumed_at"])
    return (ch, None) if ok else (None, "code_wrong")


# ------------------------------------------------------------------ lockout
def register_failure(user, username, ip):
    LoginAttempt.objects.create(username=username[:64], ip=ip, success=False)
    if user is not None:
        user.failed_logins += 1
        if user.failed_logins >= settings.LOGIN_MAX_FAILURES:
            user.locked_until = timezone.now() + timedelta(minutes=settings.LOGIN_LOCK_MINUTES)
            user.failed_logins = 0
            from apps.audit.services import alert
            alert("account_locked", f"Account {user.username} locked after repeated failed logins",
                  "warning", user=user, ip=ip)
        user.save(update_fields=["failed_logins", "locked_until"])
    since = timezone.now() - timedelta(minutes=10)
    if ip and LoginAttempt.objects.filter(ip=ip, success=False, created_at__gte=since).count() == 20:
        from apps.audit.services import alert
        alert("bruteforce_ip", f"20 failed logins from {ip} in 10 minutes", "critical", ip=ip)


def register_success(user, ip):
    LoginAttempt.objects.create(username=user.username, ip=ip, success=True)
    if user.failed_logins:
        user.failed_logins = 0
        user.save(update_fields=["failed_logins"])


# ------------------------------------------------------------------ tokens
def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def access_token(user, device) -> str:
    now = timezone.now()
    payload = {"sub": str(user.pk), "role": user.role, "did": str(device.pk), "typ": "access",
               "iat": int(now.timestamp()), "exp": int((now + settings.ACCESS_TOKEN_TTL).timestamp()),
               "jti": uuid.uuid4().hex}
    return jwt.encode(payload, settings.JWT_SIGNING_KEY, algorithm="HS256")


def decode_access(token: str) -> dict:
    payload = jwt.decode(token, settings.JWT_SIGNING_KEY, algorithms=["HS256"], options={"require": ["exp", "sub", "did"]})
    if payload.get("typ") != "access":
        raise jwt.InvalidTokenError("wrong token type")
    return payload


def _refresh_ttl(user):
    return settings.REFRESH_TOKEN_TTL if user.role == policy.CITIZEN else settings.STAFF_REFRESH_TOKEN_TTL


def create_device_session(user, name: str, platform: str, ip) -> tuple[Device, str, str]:
    raw = secrets.token_urlsafe(48)
    is_new_kind = not user.devices.filter(name=name, platform=platform).exists()
    device = Device.objects.create(user=user, name=name[:120] or "Device", platform=platform[:20],
                                   refresh_hash=_hash_token(raw), last_ip=ip,
                                   refresh_expires_at=timezone.now() + _refresh_ttl(user))
    if is_new_kind and user.devices.count() > 1:
        from apps.health.models import Notification
        Notification.objects.create(user=user, kind="security.new_device", title="new_device",
                                    body=f"{device.name} · {device.platform}", data={"device_id": str(device.pk)})
    return device, access_token(user, device), raw


@transaction.atomic
def rotate_refresh(raw: str, ip) -> tuple[Device | None, str | None, str | None, str]:
    h = _hash_token(raw or "")
    device = Device.objects.select_for_update().select_related("user").filter(refresh_hash=h).first()
    if device is None:
        reused = Device.objects.select_for_update().filter(previous_refresh_hash=h, revoked_at__isnull=True).first()
        if reused:  # an old refresh token came back: assume theft, sign that device out
            reused.revoked_at, reused.revoke_reason = timezone.now(), "refresh_reuse"
            reused.save(update_fields=["revoked_at", "revoke_reason"])
            from apps.audit.services import alert
            alert("refresh_reuse", "Rotated refresh token reused; device signed out", "critical",
                  user=reused.user, ip=ip)
        return None, None, None, "refresh_invalid"
    if not device.active or not device.user.is_active:
        return None, None, None, "refresh_invalid"
    new_raw = secrets.token_urlsafe(48)
    device.previous_refresh_hash, device.refresh_hash = device.refresh_hash, _hash_token(new_raw)
    device.last_seen_at, device.last_ip = timezone.now(), ip
    device.save(update_fields=["previous_refresh_hash", "refresh_hash", "last_seen_at", "last_ip"])
    return device, access_token(device.user, device), new_raw, ""


def revoke_device(device: Device, reason: str):
    if device.revoked_at is None:
        device.revoked_at, device.revoke_reason = timezone.now(), reason[:60]
        device.save(update_fields=["revoked_at", "revoke_reason"])


def revoke_all(user: User, reason: str):
    user.devices.filter(revoked_at__isnull=True).update(revoked_at=timezone.now(), revoke_reason=reason[:60])
