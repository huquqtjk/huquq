from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from apps.core import roles as R

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["username", "email", "last_name", "first_name", "role", "is_active", "totp_enabled", "last_login"]
    list_filter = ["role", "is_active", "totp_enabled"]
    search_fields = ["username", "email", "first_name", "last_name"]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("TJ LAW", {"fields": ("middle_name", "role", "phone", "preferred_language", "avatar", "totp_enabled",
                               "failed_login_attempts", "locked_until")}),
    )

    def _ok(self, request):
        return R.has_role(request.user, R.ADMINS)

    def has_module_permission(self, request):
        return self._ok(request)

    def has_view_permission(self, request, obj=None):
        return self._ok(request)

    def has_add_permission(self, request):
        return self._ok(request)

    def has_change_permission(self, request, obj=None):
        return self._ok(request)

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser
