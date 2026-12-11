"""One-time codes: SMS challenges (stored only as keyed hashes) and TOTP (RFC 6238)."""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time


def generate_code(digits: int = 6) -> str:
    return str(secrets.randbelow(10 ** digits)).zfill(digits)


def hash_code(code: str, secret: str, challenge_id: str) -> str:
    msg = f"{challenge_id}:{code}".encode()
    return hmac.new(secret.encode(), msg, hashlib.sha256).hexdigest()


def verify_code(code: str, hashed: str, secret: str, challenge_id: str) -> bool:
    if not code or not code.isdigit():
        return False
    return hmac.compare_digest(hash_code(code, secret, challenge_id), hashed)


# ---- TOTP (authenticator apps) -------------------------------------------

def new_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _hotp(key: bytes, counter: int, digits: int = 6) -> str:
    mac = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = mac[-1] & 0x0F
    code = (struct.unpack(">I", mac[offset:offset + 4])[0] & 0x7FFFFFFF) % (10 ** digits)
    return str(code).zfill(digits)


def _key(secret_b32: str) -> bytes:
    pad = "=" * (-len(secret_b32) % 8)
    return base64.b32decode(secret_b32.upper() + pad)


def totp(secret_b32: str, at: float | None = None, step: int = 30, digits: int = 6) -> str:
    t = int((time.time() if at is None else at) // step)
    return _hotp(_key(secret_b32), t, digits)


def verify_totp(secret_b32: str, code: str, at: float | None = None, window: int = 1, step: int = 30) -> bool:
    if not code or not code.isdigit():
        return False
    now = time.time() if at is None else at
    for drift in range(-window, window + 1):
        if hmac.compare_digest(totp(secret_b32, now + drift * step, step), code):
            return True
    return False


def provisioning_uri(secret_b32: str, account: str, issuer: str = "TJ MEDICAL") -> str:
    from urllib.parse import quote
    return f"otpauth://totp/{quote(issuer)}:{quote(account)}?secret={secret_b32}&issuer={quote(issuer)}"
