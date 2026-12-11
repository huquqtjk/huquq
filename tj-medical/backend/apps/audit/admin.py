from django.contrib import admin

from .models import AuditLog, SecurityAlert


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("seq", "timestamp", "actor_name", "actor_role", "action", "object_type", "patient_id", "ip")
    list_filter = ("action", "actor_role")
    readonly_fields = [f.name for f in AuditLog._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SecurityAlert)
class SecurityAlertAdmin(admin.ModelAdmin):
    list_display = ("created_at", "kind", "severity", "message", "resolved_at")
    list_filter = ("severity", "kind")
