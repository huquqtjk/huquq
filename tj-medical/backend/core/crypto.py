"""Encryption at rest.

* ``FieldCipher`` - AES-256-GCM for sensitive columns (national ID etc.), with a key id
  prefix so keys can be rotated: ``k1:<base64(nonce|ciphertext)>``.
* ``blind_index`` - keyed HMAC so an encrypted column can still be looked up by equality.
* ``encrypt_blob`` / ``decrypt_blob`` - envelope encryption for files (a fresh data key per
  file, wrapped by the master key) before they go to S3-compatible storage.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def _b64e(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode()


def _b64d(s: str) -> bytes:
    return base64.urlsafe_b64decode(s.encode())


def key_from_b64(value: str) -> bytes:
    key = _b64d(value)
    if len(key) != 32:
        raise ValueError("Encryption key must be 32 bytes (base64url encoded)")
    return key


def new_key_b64() -> str:
    return _b64e(AESGCM.generate_key(bit_length=256))


class FieldCipher:
    def __init__(self, keys: dict[str, bytes], active_key_id: str):
        if active_key_id not in keys:
            raise ValueError("active key id missing from key ring")
        self.keys = keys
        self.active = active_key_id

    def encrypt(self, plaintext: str | None, aad: str = "") -> str | None:
        if plaintext is None:
            return None
        nonce = os.urandom(12)
        ct = AESGCM(self.keys[self.active]).encrypt(nonce, plaintext.encode(), aad.encode())
        return f"{self.active}:{_b64e(nonce + ct)}"

    def decrypt(self, token: str | None, aad: str = "") -> str | None:
        if token is None:
            return None
        key_id, _, body = token.partition(":")
        raw = _b64d(body)
        return AESGCM(self.keys[key_id]).decrypt(raw[:12], raw[12:], aad.encode()).decode()

    def needs_rotation(self, token: str) -> bool:
        return not token.startswith(self.active + ":")


def blind_index(value: str, key: bytes) -> str:
    norm = "".join(value.split()).upper()
    return hmac.new(key, norm.encode(), hashlib.sha256).hexdigest()


def encrypt_blob(data: bytes, master_key: bytes) -> tuple[bytes, str]:
    data_key = AESGCM.generate_key(bit_length=256)
    nonce = os.urandom(12)
    blob = nonce + AESGCM(data_key).encrypt(nonce, data, None)
    wn = os.urandom(12)
    wrapped = _b64e(wn + AESGCM(master_key).encrypt(wn, data_key, b"tjm-file-key"))
    return blob, wrapped


def decrypt_blob(blob: bytes, wrapped_key: str, master_key: bytes) -> bytes:
    raw = _b64d(wrapped_key)
    data_key = AESGCM(master_key).decrypt(raw[:12], raw[12:], b"tjm-file-key")
    return AESGCM(data_key).decrypt(blob[:12], blob[12:], None)


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
