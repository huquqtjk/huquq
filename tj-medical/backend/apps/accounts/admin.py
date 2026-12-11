"""Operations console: accounts and devices only. Medical data is deliberately NOT registered
here, so technical administrators cannot browse patient records."""
from django.contrib import admin

from .models import Device, LoginAttempt, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("username", "role", "last_name", "first_name", "is_active", "identity_status", "locked_until")
    list_filter = ("role", "is_active", "identity_status")
    search_fields = ("username", "last_name")
    exclude = ("password", "totp_secret_enc")
    readonly_fields = ("last_login", "date_joined", "failed_logins")


@admin.register(Device)
class DeviceAdmin(admin.ModelAdmin):
    list_display = ("user", "name", "platform", "last_seen_at", "revoked_at")
    exclude = ("refresh_hash", "previous_refresh_hash")
    readonly_fields = ("user", "name", "platform", "created_at", "last_seen_at", "last_ip", "refresh_expires_at")


@admin.register(LoginAttempt)
class LoginAttemptAdmin(admin.ModelAdmin):
    list_display = ("username", "ip", "success", "created_at")
    list_filter = ("success",)

    def has_change_permission(self, request, obj=None):
        return False
