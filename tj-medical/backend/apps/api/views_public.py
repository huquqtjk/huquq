import hashlib

from django.conf import settings
from django.db import connection
from django.utils import timezone
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.audit import services as audit
from apps.health.models import ShareToken

from .common import error


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    try:
        with connection.cursor() as c:
            c.execute("SELECT 1")
        db = True
    except Exception:  # noqa: BLE001
        db = False
    return Response({"status": "ok" if db else "degraded", "version": settings.APP_VERSION}, status=200 if db else 503)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def qr_info(request, token):
    """What an unauthenticated scanner sees. No medical data, unless the patient explicitly turned
    on the public emergency card - then only blood type and critical allergies."""
    t = ShareToken.objects.select_related("patient").filter(
        token_hash=hashlib.sha256(token.encode()).hexdigest()).first()
    if not t or t.expires_at <= timezone.now() or (t.used_at and t.purpose == "doctor_access"):
        return error("token_invalid_or_expired", 410)
    out = {"valid": True, "purpose": t.purpose, "expires_at": t.expires_at.isoformat(),
           "message": "sign_in_as_medical_staff"}
    p = t.patient
    if t.purpose == "emergency_view" and p.public_emergency_enabled:
        crit = p.records.filter(is_current=True, section="allergy", status="final",
                                data__severity__in=["high", "critical"])
        out["public_emergency"] = {"blood_type": p.blood_type,
                                   "critical_allergies": [r.data.get("substance") for r in crit],
                                   "emergency_contact": p.emergency_contact_phone}
        audit.log("card.public_emergency_view", None, object_type="share_token", object_id=t.pk, patient_id=p.pk,
                  request=request)
    return Response(out)
