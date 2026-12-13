import re

import pyotp
import pytest
from django.core import mail

from .conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_register_creates_unverified_student(api, base_data):
    r = api.post("/api/v1/auth/register/", {
        "username": "new_student", "email": "new@example.tj", "password": PASSWORD,
        "first_name": "Фарҳод", "last_name": "Каримов", "group_code": "3-АБВ"}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["user"]["role"] == "student"
    assert r.data["user"]["student"]["is_verified"] is False
    assert r.data["access"] and r.data["refresh"]


def test_register_rejects_weak_password_and_duplicate_email(api, make_user):
    make_user("taken")
    r = api.post("/api/v1/auth/register/", {"username": "x_user", "email": "taken@example.tj", "password": "123",
                                            "first_name": "А", "last_name": "Б"}, format="json")
    assert r.status_code == 400


def test_login_with_username_or_email(api, make_user):
    make_user("ali")
    assert api.post("/api/v1/auth/login/", {"username": "ali", "password": PASSWORD}).status_code == 200
    assert api.post("/api/v1/auth/login/", {"username": "ali@example.tj", "password": PASSWORD}).status_code == 200


def test_login_lockout_after_failed_attempts(api, make_user, settings):
    settings.LOGIN_MAX_ATTEMPTS = 3
    make_user("victim")
    for _ in range(3):
        assert api.post("/api/v1/auth/login/", {"username": "victim", "password": "wrong"}).status_code == 401
    r = api.post("/api/v1/auth/login/", {"username": "victim", "password": PASSWORD})
    assert r.status_code == 423


def test_password_reset_flow(api, make_user):
    user = make_user("forgetful")
    r = api.post("/api/v1/auth/password/reset/", {"email": "forgetful@example.tj"})
    assert r.status_code == 200 and len(mail.outbox) == 1
    link = re.search(r"uid=([^&\s]+)&token=([^\s]+)", mail.outbox[0].body)
    new = "N3w-Strong-Pass!2026"
    r = api.post("/api/v1/auth/password/reset/confirm/", {"uid": link.group(1), "token": link.group(2),
                                                          "new_password": new})
    assert r.status_code == 200
    user.refresh_from_db()
    assert user.check_password(new)


def test_password_reset_does_not_reveal_unknown_email(api, db):
    r = api.post("/api/v1/auth/password/reset/", {"email": "nobody@example.tj"})
    assert r.status_code == 200 and len(mail.outbox) == 0


def test_two_factor_login(api, make_user, login):
    user = make_user("secure")
    client = login(user)
    secret = client.post("/api/v1/auth/2fa/setup/").data["secret"]
    assert client.post("/api/v1/auth/2fa/enable/", {"otp": pyotp.TOTP(secret).now()}).status_code == 200
    client.force_authenticate(user=None)
    r = client.post("/api/v1/auth/login/", {"username": "secure", "password": PASSWORD})
    assert r.data.get("two_factor_required") is True
    r = client.post("/api/v1/auth/login/", {"username": "secure", "password": PASSWORD, "otp": pyotp.TOTP(secret).now()})
    assert r.status_code == 200 and "access" in r.data


def test_me_requires_auth(api, db):
    assert api.get("/api/v1/auth/me/").status_code == 401
