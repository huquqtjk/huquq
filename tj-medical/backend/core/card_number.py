"""Medical card numbers: TJM + 12 digits, the last one a Luhn check digit.

Display form: ``TJM 4821 0937 5512``. Storage form: ``TJM482109375512``.
"""
from __future__ import annotations

import re
import secrets

PREFIX = "TJM"
_DIGITS = 12
_RE = re.compile(r"^TJM\d{12}$")


def luhn_check_digit(payload: str) -> str:
    total = 0
    for i, ch in enumerate(reversed(payload)):
        d = int(ch)
        if i % 2 == 0:  # positions that get doubled once the check digit is appended
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return str((10 - total % 10) % 10)


def luhn_valid(number: str) -> bool:
    if not number.isdigit() or len(number) < 2:
        return False
    return luhn_check_digit(number[:-1]) == number[-1]


def generate() -> str:
    body = str(secrets.randbelow(9) + 1) + "".join(str(secrets.randbelow(10)) for _ in range(_DIGITS - 2))
    return PREFIX + body + luhn_check_digit(body)


def normalize(value: str) -> str:
    return re.sub(r"[\s-]", "", (value or "").upper())


def is_valid(value: str) -> bool:
    v = normalize(value)
    return bool(_RE.match(v)) and luhn_valid(v[3:])


def display(value: str) -> str:
    v = normalize(value)
    d = v[3:]
    return f"{PREFIX} {d[0:4]} {d[4:8]} {d[8:12]}"


def mask(value: str) -> str:
    v = normalize(value)
    return f"{PREFIX} •••• •••• {v[-4:]}"
