from django.contrib import admin

from . import roles as R


class RoleAdmin(admin.ModelAdmin):
    """ModelAdmin, ки дастрасиро аз рӯйи нақши корбар медиҳад (на аз рӯйи permissions-и Django)."""

    admin_roles = R.ADMINS
    list_per_page = 50

    def _ok(self, request):
        return R.has_role(request.user, self.admin_roles)

    def has_module_permission(self, request):
        return self._ok(request)

    def has_view_permission(self, request, obj=None):
        return self._ok(request)

    def has_add_permission(self, request):
        return self._ok(request)

    def has_change_permission(self, request, obj=None):
        return self._ok(request)

    def has_delete_permission(self, request, obj=None):
        return self._ok(request)


class LibraryAdmin(RoleAdmin):
    admin_roles = R.LIBRARY_STAFF
