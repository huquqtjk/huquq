"""Role-Based Access Control барои ҳамаи API.

Ҳар view метавонад инҳоро муайян кунад:
    read_roles   — нақшҳо барои GET/HEAD/OPTIONS (ё roles.PUBLIC / roles.AUTHENTICATED)
    write_roles  — нақшҳо барои POST/PUT/PATCH/DELETE
    action_roles — {"action_name": roles} барои амалҳои махсус
    check_object_access(request, obj) -> bool — санҷиши сатҳи объект
"""
from rest_framework.permissions import SAFE_METHODS, BasePermission

from . import roles as R


def _allowed(user, spec):
    if spec == R.PUBLIC:
        return True
    if spec == R.AUTHENTICATED:
        return bool(user and user.is_authenticated)
    if isinstance(spec, str):
        spec = {spec}
    return R.has_role(user, spec)


class RolePermission(BasePermission):
    message = "Барои ин амал ҳуқуқи дастрасӣ надоред."

    def has_permission(self, request, view):
        user = request.user
        if user and user.is_authenticated and not user.is_active:
            return False
        action = getattr(view, "action", None)
        action_roles = getattr(view, "action_roles", {}) or {}
        if action and action in action_roles:
            return _allowed(user, action_roles[action])
        if request.method in SAFE_METHODS:
            return _allowed(user, getattr(view, "read_roles", R.AUTHENTICATED))
        return _allowed(user, getattr(view, "write_roles", R.ADMINS))

    def has_object_permission(self, request, view, obj):
        checker = getattr(view, "check_object_access", None)
        if checker is None:
            return True
        return bool(checker(request, obj))


class IsAuthenticatedActive(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_active)
