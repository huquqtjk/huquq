from django.http import Http404
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action

from . import roles as R
from .files import serve_protected


class ProtectedFileMixin:
    """Файлҳои хусусӣ (замимаҳо, ҷавобҳо, PDF) танҳо тавассути API бо санҷиши ҳуқуқ дода мешаванд:
    GET .../{id}/files/{field}/"""

    file_fields = ()

    @action(detail=True, methods=["get"], url_path=r"files/(?P<field>[a-z_]+)")
    def files(self, request, field=None, **kwargs):
        if field not in self.file_fields:
            raise Http404
        obj = self.get_object()
        f = getattr(obj, field, None)
        if not f:
            raise Http404
        return serve_protected(request, f, as_attachment=True)


class BaseViewSet(viewsets.ModelViewSet):
    """ModelViewSet бо RBAC, филтри нашр ва сабти тасдиқкунанда.

    published_field — агар муайян бошад, корбарони оддӣ танҳо сабтҳои нашршударо мебинанд.
    staff_roles     — нақшҳое, ки сабтҳои нанашршударо низ мебинанд.
    """

    read_roles = R.AUTHENTICATED
    write_roles = R.ADMINS
    published_field = None
    staff_roles = R.CONTENT_STAFF

    def is_staff_user(self):
        return R.has_role(self.request.user, self.staff_roles)

    def filter_published(self, qs):
        if self.published_field and not self.is_staff_user():
            field = self.published_field
            if field == "status":
                return qs.filter(status="published")
            return qs.filter(**{field: True})
        return qs

    def get_queryset(self):
        qs = super().get_queryset()
        qs = self.filter_published(qs)
        origin = self.request.query_params.get("origin")
        if origin and hasattr(qs.model, "origin"):
            qs = qs.filter(origin=origin)
        return qs

    def _stamp_verification(self, serializer):
        model = serializer.Meta.model if hasattr(serializer, "Meta") else None
        data = serializer.validated_data
        if model is not None and hasattr(model, "verified_by") and data.get("origin") == "verified":
            return {"verified_by": self.request.user, "verified_at": timezone.now()}
        return {}

    def perform_create(self, serializer):
        serializer.save(**self._stamp_verification(serializer))

    def perform_update(self, serializer):
        serializer.save(**self._stamp_verification(serializer))
