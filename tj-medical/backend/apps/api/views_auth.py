"""Registration, sign-in with mandatory second factor, sessions/devices, password management."""
from datetime import date

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts import services as auth
from apps.accounts.models import Consent, User
from apps.audit import services as audit
from apps.registry.models import Institution
from core import otp, policy

from .common import AuthThrottle, OtpThrottle, PHONE_RE, client_ip, error, normalize_phone

CONSENT_VERSION = "2026-01"


def _user_out(u: User) -> dict:
    patient = getattr(u, "patient", None) if u.role == policy.CITIZEN else None
    doctor = getattr(u, "doctor", None) if u.role == policy.DOCTOR else None
    return {
        "id": u.pk, "username": u.username, "role": u.role, "first_name": u.first_name, "last_name": u.last_name,
        "patronymic": u.patronymic, "full_name": u.full_name(), "phone": u.phone, "email": u.email,
        "language": u.language, "identity_status": u.identity_status, "mfa_method": u.mfa_method,
        "patient_id": patient.pk if patient else None,
        "institution": {"id": u.institution.pk, "name": u.institution.name(u.language)} if u.institution else None,
        "doctor": {"specialty": doctor.specialty, "license_valid": doctor.license_valid(),
                   "institution": {"id": doctor.institution_id, "name": doctor.institution.name(u.language)}}
        if doctor else None,
    }


def _dev(code):
    return {"dev_code": code} if (settings.DEV_EXPOSE_OTP and code) else {}


# ------------------------------------------------------------------ registration
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([OtpThrottle])
def register_start(request):
    d = request.data
    phone = normalize_phone(d.get("phone", ""))
    if not PHONE_RE.match(phone):
        return error("phone_invalid")
    if d.get("consent_accepted") is not True:
        return error("consent_required")
    required = ("first_name", "last_name", "birth_date", "sex", "password")
    missing = [f for f in required if not str(d.get(f, "")).strip()]
    if missing:
        return error("fields_required", fields=missing)
    if d.get("sex") not in ("male", "female"):
        return error("sex_invalid")
    try:
        bd = date.fromisoformat(str(d["birth_date"]))
        if bd > timezone.localdate() or bd.year < 1900:
            raise ValueError
    except ValueError:
        return error("birth_date_invalid")
    inst = None
    if d.get("institution_id"):
        inst = Institution.objects.filter(pk=d["institution_id"], is_active=True).first()
    existing = User.objects.filter(username=phone).first()
    if existing and existing.phone_verified:
        return error("already_registered", 409)
    with transaction.atomic():
        user = existing or User(username=phone, role=policy.CITIZEN)
        user.phone = phone
        user.first_name, user.last_name = d["first_name"].strip()[:80], d["last_name"].strip()[:80]
        user.patronymic = str(d.get("patronymic", "")).strip()[:80]
        user.birth_date, user.sex, user.institution = bd, d["sex"], inst
        user.language = d.get("language") if d.get("language") in ("tj", "ru", "en") else "tj"
        user.email = str(d.get("email", "")).strip()[:254]
        try:
            validate_password(d["password"], user)
        except ValidationError as e:
            return error("password_weak", detail=e.messages)
        user.set_password(d["password"])
        user.password_changed_at = timezone.now()
        user.save()
        Consent.objects.create(user=user, kind="data_processing", version=CONSENT_VERSION, ip=client_ip(request))
        if d.get("photo_consent") is True:
            Consent.objects.create(user=user, kind="photo", version=CONSENT_VERSION, ip=client_ip(request))
        ch, code = auth.start_challenge(user, "register", ip=client_ip(request))
    audit.log("account.register_start", user, object_type="user", object_id=user.pk)
    return Response({"challenge_id": str(ch.id), "phone_hint": user.phone_hint(), **_dev(code)}, status=201)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([OtpThrottle])
def register_verify(request):
    ch, err = auth.check_challenge(request.data.get("challenge_id"), str(request.data.get("code", "")), "register")
    if err:
        return error(err)
    user = ch.user
    user.phone_verified = True
    user.identity_status = "pending"
    user.save(update_fields=["phone_verified", "identity_status"])
    audit.log("account.phone_verified", user, object_type="user", object_id=user.pk)
    return Response({"status": "identity_pending", "next": "verify_identity_at_institution"})


# ------------------------------------------------------------------ sign-in
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def login(request):
    d = request.data
    portal = d.get("portal", "citizen")
    username = str(d.get("username", "")).strip()
    if portal == "citizen":
        username = normalize_phone(username)
    ip = client_ip(request)
    user = User.objects.filter(username=username).first()
    if user and user.is_locked():
        return error("account_locked", 423, until=user.locked_until.isoformat())
    if not user or not user.check_password(str(d.get("password", ""))) or not user.is_active:
        auth.register_failure(user if (user and user.is_active) else None, username, ip)
        return error("credentials_invalid", 401)
    role_ok = user.role == policy.CITIZEN if portal == "citizen" else user.role in policy.STAFF_ROLES
    if not role_ok:  # citizen and staff accounts never share a sign-in
        auth.register_failure(None, username, ip)
        return error("credentials_invalid", 401)
    if user.role == policy.CITIZEN and not user.phone_verified:
        ch, code = auth.start_challenge(user, "register", ip=ip)
        return Response({"phone_unverified": True, "challenge_id": str(ch.id), **_dev(code)}, status=403)
    ch, code = auth.start_challenge(user, "login", ip=ip, device_name=str(d.get("device_name", ""))[:120],
                                    platform=str(d.get("platform", "web"))[:20], client=str(d.get("client", ""))[:10])
    return Response({"mfa_required": True, "challenge_id": str(ch.id), "method": ch.method,
                     "phone_hint": user.phone_hint(), **_dev(code)})


def _issue(request, user, device_name, platform, client):
    device, access, refresh = auth.create_device_session(user, device_name, platform, client_ip(request))
    auth.register_success(user, client_ip(request))
    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])
    audit.log("auth.login", user, object_type="device", object_id=device.pk,
              details={"platform": platform, "device": device.name})
    body = {"access": access, "user": _user_out(user), "device_id": str(device.pk),
            "access_expires_in": int(settings.ACCESS_TOKEN_TTL.total_seconds())}
    resp = Response(body)
    if client == "web":
        resp.set_cookie(settings.REFRESH_COOKIE_NAME, refresh, max_age=int(auth._refresh_ttl(user).total_seconds()),
                        httponly=True, secure=settings.REFRESH_COOKIE_SECURE, samesite="Strict", path="/api/v1/auth/")
    else:
        body["refresh"] = refresh
        resp.data = body
    return resp


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([OtpThrottle])
def login_verify(request):
    ch, err = auth.check_challenge(request.data.get("challenge_id"), str(request.data.get("code", "")), "login")
    if err:
        if err == "code_wrong":
            auth.LoginAttempt.objects.create(username="(otp)", ip=client_ip(request), success=False, stage="otp")
        return error(err, 401)
    if not ch.user.is_active or ch.user.is_locked():
        return error("account_inactive", 403)
    return _issue(request, ch.user, ch.device_name or "Device", ch.platform or "web", ch.client)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def refresh(request):
    raw = request.data.get("refresh")
    from_cookie = False
    if not raw:
        if request.META.get("HTTP_X_TJM_CLIENT") != "web":  # cookie use requires the custom header (CSRF guard)
            return error("refresh_invalid", 401)
        raw, from_cookie = request.COOKIES.get(settings.REFRESH_COOKIE_NAME), True
    device, access, new_raw, err = auth.rotate_refresh(raw, client_ip(request))
    if err:
        resp = error(err, 401)
        if from_cookie:
            resp.delete_cookie(settings.REFRESH_COOKIE_NAME, path="/api/v1/auth/")
        return resp
    body = {"access": access, "user": _user_out(device.user),
            "access_expires_in": int(settings.ACCESS_TOKEN_TTL.total_seconds())}
    resp = Response(body)
    if from_cookie:
        resp.set_cookie(settings.REFRESH_COOKIE_NAME, new_raw,
                        max_age=int(auth._refresh_ttl(device.user).total_seconds()), httponly=True,
                        secure=settings.REFRESH_COOKIE_SECURE, samesite="Strict", path="/api/v1/auth/")
    else:
        resp.data = {**body, "refresh": new_raw}
    return resp


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    auth.revoke_device(request.device, "logout")
    audit.log("auth.logout", request.user, object_type="device", object_id=request.device.pk)
    resp = Response({"ok": True})
    resp.delete_cookie(settings.REFRESH_COOKIE_NAME, path="/api/v1/auth/")
    return resp


# ------------------------------------------------------------------ password
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([OtpThrottle])
def password_reset_start(request):
    username = str(request.data.get("username", "")).strip()
    phone = normalize_phone(username)
    user = User.objects.filter(username__in=[username, phone], is_active=True).first()
    if user and user.phone:
        ch, code = auth.start_challenge(user, "reset", ip=client_ip(request))
        return Response({"challenge_id": str(ch.id), **_dev(code)})
    # same response shape for unknown accounts (no account enumeration)
    from apps.accounts.models import OtpChallenge
    ch = OtpChallenge.objects.create(user=None, purpose="reset", expires_at=timezone.now() + settings.OTP_TTL,
                                     code_hash=otp.hash_code(otp.generate_code(), settings.OTP_HASH_SECRET, "x"))
    return Response({"challenge_id": str(ch.id)})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([OtpThrottle])
def password_reset_confirm(request):
    ch, err = auth.check_challenge(request.data.get("challenge_id"), str(request.data.get("code", "")), "reset")
    if err or ch.user is None:
        return error(err or "challenge_invalid")
    user = ch.user
    try:
        validate_password(str(request.data.get("new_password", "")), user)
    except ValidationError as e:
        return error("password_weak", detail=e.messages)
    user.set_password(request.data["new_password"])
    user.password_changed_at, user.locked_until, user.failed_logins = timezone.now(), None, 0
    user.save()
    auth.revoke_all(user, "password_reset")
    audit.log("auth.password_reset", user, object_type="user", object_id=user.pk)
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def password_change(request):
    user = request.user
    if not user.check_password(str(request.data.get("old_password", ""))):
        return error("credentials_invalid", 400)
    try:
        validate_password(str(request.data.get("new_password", "")), user)
    except ValidationError as e:
        return error("password_weak", detail=e.messages)
    user.set_password(request.data["new_password"])
    user.password_changed_at = timezone.now()
    user.save()
    user.devices.filter(revoked_at__isnull=True).exclude(pk=request.device.pk).update(
        revoked_at=timezone.now(), revoke_reason="password_changed")
    audit.log("auth.password_change", user, object_type="user", object_id=user.pk)
    return Response({"ok": True})


# ------------------------------------------------------------------ me / devices / TOTP
@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def me(request):
    user = request.user
    if request.method == "PATCH":
        if request.data.get("language") in ("tj", "ru", "en"):
            user.language = request.data["language"]
        if "email" in request.data:
            user.email = str(request.data["email"]).strip()[:254]
        user.save(update_fields=["language", "email"])
    return Response(_user_out(user))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def devices(request):
    rows = request.user.devices.all()[:50]
    return Response([{"id": str(d.pk), "name": d.name, "platform": d.platform, "created_at": d.created_at.isoformat(),
                      "last_seen_at": d.last_seen_at.isoformat(), "active": d.active,
                      "current": d.pk == request.device.pk, "revoked_at": d.revoked_at.isoformat() if d.revoked_at else None}
                     for d in rows])


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def device_revoke(request, device_id):
    d = request.user.devices.filter(pk=device_id).first()
    if not d:
        return error("not_found", 404)
    auth.revoke_device(d, "revoked_by_user")
    audit.log("auth.device_revoke", request.user, object_type="device", object_id=d.pk)
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def totp_setup(request):
    secret = otp.new_totp_secret()
    request.user.totp_secret_enc = auth.field_cipher().encrypt(secret, aad=f"user:{request.user.pk}")
    request.user.save(update_fields=["totp_secret_enc"])
    return Response({"secret": secret, "uri": otp.provisioning_uri(secret, request.user.username)})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def totp_enable(request):
    u = request.user
    if not u.totp_secret_enc:
        return error("totp_not_set_up")
    secret = auth.field_cipher().decrypt(u.totp_secret_enc, aad=f"user:{u.pk}")
    if not otp.verify_totp(secret, str(request.data.get("code", ""))):
        return error("code_wrong")
    u.mfa_method = "totp"
    u.save(update_fields=["mfa_method"])
    audit.log("auth.totp_enabled", u, object_type="user", object_id=u.pk)
    return Response({"ok": True})
