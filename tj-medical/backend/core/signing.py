"""Electronic signing of medical records (Ed25519 over canonical JSON).

In the prototype the server signs on behalf of the authenticated doctor after a step-up
check. For state use this module is the seam where a qualified electronic signature from
the national PKI (per the RT law on electronic digital signatures) is plugged in.
"""
from __future__ import annotations

import base64
import hashlib
import json
from dataclasses import dataclass

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey


def canonical(obj) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str).encode()


def content_hash(obj) -> str:
    return hashlib.sha256(canonical(obj)).hexdigest()


@dataclass
class Signature:
    alg: str
    key_id: str
    content_hash: str
    value: str

    def as_dict(self) -> dict:
        return {"alg": self.alg, "key_id": self.key_id, "content_hash": self.content_hash, "value": self.value}


class RecordSigner:
    def __init__(self, private_key: Ed25519PrivateKey, key_id: str):
        self._key = private_key
        self.key_id = key_id

    @classmethod
    def generate(cls, key_id: str = "dev-1") -> "RecordSigner":
        return cls(Ed25519PrivateKey.generate(), key_id)

    @classmethod
    def from_pem(cls, pem: bytes, key_id: str) -> "RecordSigner":
        key = serialization.load_pem_private_key(pem, password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise ValueError("signing key must be Ed25519")
        return cls(key, key_id)

    def private_pem(self) -> bytes:
        return self._key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                       serialization.NoEncryption())

    def public_pem(self) -> bytes:
        return self._key.public_key().public_bytes(serialization.Encoding.PEM,
                                                   serialization.PublicFormat.SubjectPublicKeyInfo)

    def sign(self, payload: dict) -> Signature:
        digest = content_hash(payload)
        sig = self._key.sign(digest.encode())
        return Signature("Ed25519", self.key_id, digest, base64.b64encode(sig).decode())


def verify(payload: dict, signature: dict, public_pem: bytes) -> bool:
    if content_hash(payload) != signature.get("content_hash"):
        return False
    key = serialization.load_pem_public_key(public_pem)
    if not isinstance(key, Ed25519PublicKey):
        return False
    try:
        key.verify(base64.b64decode(signature["value"]), signature["content_hash"].encode())
        return True
    except (InvalidSignature, ValueError, KeyError):
        return False
