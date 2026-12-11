"""SMS delivery. ``console`` prints to the server log (development); ``http`` posts to an
operator gateway (Tcell, Megafon, Babilon-M, ZET-Mobile, ... - contract and API are per operator)."""
import json
import logging
import urllib.request

from django.conf import settings

log = logging.getLogger("tjmedical.sms")


def send_sms(phone: str, text: str) -> bool:
    if settings.SMS_BACKEND == "console":
        log.warning("SMS to %s: %s", phone, text)
        return True
    if settings.SMS_BACKEND == "http":
        body = json.dumps({"to": phone, "from": settings.SMS_SENDER, "text": text}).encode()
        req = urllib.request.Request(settings.SMS_HTTP_URL, data=body, method="POST", headers={
            "Content-Type": "application/json", "Authorization": f"Bearer {settings.SMS_HTTP_TOKEN}"})
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return 200 <= resp.status < 300
        except OSError:
            log.exception("SMS gateway error")
            return False
    raise RuntimeError(f"unknown SMS_BACKEND {settings.SMS_BACKEND}")


OTP_TEXT = {
    "tj": "TJ MEDICAL: рамзи тасдиқ {code}. Ба ҳеҷ кас нагӯед. Муҳлат 5 дақиқа.",
    "ru": "TJ MEDICAL: код подтверждения {code}. Никому не сообщайте. Действует 5 минут.",
    "en": "TJ MEDICAL: verification code {code}. Do not share it. Valid for 5 minutes.",
}
