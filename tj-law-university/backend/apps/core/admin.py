from django.contrib import admin

from .admin_mixins import RoleAdmin
from .models import AuditLog, Notification, SiteSetting


@admin.register(AuditLog)
class AuditLogAdmin(RoleAdmin):
    list_display = ["created_at", "user", "action", "method", "path", "status_code", "ip_address"]
    list_filter = ["action", "method", "status_code"]
    search_fields = ["path", "user__username", "action"]
    readonly_fields = [f.name for f in AuditLog._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Notification)
class NotificationAdmin(RoleAdmin):
    list_display = ["title", "recipient", "kind", "is_read", "created_at"]
    list_filter = ["kind", "is_read"]
    search_fields = ["title", "recipient__username"]


@admin.register(SiteSetting)
class SiteSettingAdmin(RoleAdmin):
    list_display = ["key", "is_public", "updated_at"]
