from django.urls import path

from . import views_admin as adm
from . import views_auth as auth
from . import views_citizen as cit
from . import views_doctor as doc
from . import views_institution as inst
from . import views_public as pub
from . import views_sync as sync

urlpatterns = [
    # public
    path("health", pub.health),
    path("public/qr/<str:token>", pub.qr_info),
    path("institutions", cit.institutions),

    # auth
    path("auth/register/start", auth.register_start),
    path("auth/register/verify", auth.register_verify),
    path("auth/login", auth.login),
    path("auth/login/verify", auth.login_verify),
    path("auth/refresh", auth.refresh),
    path("auth/logout", auth.logout),
    path("auth/password/reset/start", auth.password_reset_start),
    path("auth/password/reset/confirm", auth.password_reset_confirm),
    path("auth/password/change", auth.password_change),
    path("auth/me", auth.me),
    path("auth/devices", auth.devices),
    path("auth/devices/<uuid:device_id>/revoke", auth.device_revoke),
    path("auth/totp/setup", auth.totp_setup),
    path("auth/totp/enable", auth.totp_enable),

    # shared
    path("notifications", cit.notifications),
    path("notifications/<int:notification_id>/read", cit.notification_read),
    path("doctors", cit.doctors_directory),
    path("records/<uuid:group_id>/history", cit.record_history),
    path("attachments/<uuid:attachment_id>", doc.download_attachment),
    path("icd10", doc.icd10),
    path("sync/pull", sync.pull),
    path("sync/push", sync.push),

    # citizen
    path("me/card", cit.card),
    path("me/card.pdf", cit.card_pdf),
    path("me/card.fhir", cit.card_fhir),
    path("me/backup", cit.backup),
    path("me/emergency", cit.emergency_card),
    path("me/profile", cit.profile),
    path("me/access", cit.access),
    path("me/access/<int:grant_id>/revoke", cit.access_revoke),
    path("me/access-requests", cit.access_requests),
    path("me/access-requests/<int:request_id>/decide", cit.access_request_decide),
    path("me/share-tokens", cit.share_token),
    path("me/access-log", cit.access_log),
    path("me/reminders", cit.reminders),
    path("me/reminders/<uuid:reminder_id>", cit.reminder_detail),
    path("me/appointments", cit.appointments),
    path("me/appointments/<uuid:appointment_id>/cancel", cit.appointment_cancel),
    path("me/consents", cit.consents),

    # doctor
    path("doctor/patients", doc.my_patients),
    path("doctor/search", doc.search),
    path("doctor/patients/<int:patient_id>/card", doc.patient_card),
    path("doctor/patients/<int:patient_id>/emergency-access", doc.emergency_access),
    path("doctor/patients/<int:patient_id>/request-access", doc.request_access),
    path("doctor/patients/<int:patient_id>/records", doc.add_record),
    path("doctor/patients/<int:patient_id>/attachments", doc.upload_attachment),
    path("doctor/records/<uuid:group_id>/correct", doc.correct_record),
    path("doctor/records/<uuid:group_id>/withdraw", doc.withdraw_record),
    path("doctor/redeem", doc.redeem_token),
    path("doctor/appointments", doc.doctor_appointments),

    # institution
    path("institution/overview", inst.overview),
    path("institution/doctors", inst.doctors),
    path("institution/doctors/<int:doctor_id>", inst.doctor_update),
    path("institution/identity-queue", inst.identity_queue),
    path("institution/identity/<int:user_id>/verify", inst.verify_identity),
    path("institution/appointments", inst.appointments),
    path("institution/appointments/<uuid:appointment_id>", inst.appointment_update),
    path("institution/emergency-reviews", inst.emergency_reviews),
    path("institution/emergency-reviews/<int:grant_id>", inst.emergency_review),

    # national administration
    path("national/stats", adm.stats),
    path("national/health", adm.system_health),
    path("national/institutions", adm.institutions),
    path("national/institutions/<int:institution_id>", adm.institution_update),
    path("national/doctors", adm.doctors),
    path("national/doctors/<int:doctor_id>", adm.doctor_set_active),
    path("national/security-alerts", adm.security_alerts),
    path("national/security-alerts/<int:alert_id>/resolve", adm.security_alert_resolve),

    # super administrator
    path("super/users", adm.staff_users),
    path("super/users/<int:user_id>", adm.staff_user_update),
    path("super/audit", adm.audit_list),
    path("super/audit/verify", adm.audit_verify),
    path("super/security", adm.security_overview),
]
