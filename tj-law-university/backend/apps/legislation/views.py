from datetime import date

from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.audit import audit
from apps.core.files import serve_protected
from apps.core.viewsets import BaseViewSet

from . import services
from .models import Amendment, ArticleRevision, LegalArticle, Legislation
from .serializers import (AmendmentSerializer, ArticleRevisionSerializer, LegalArticleSerializer,
                          LegislationSerializer)

LEGAL_EDITORS = R.MANAGEMENT | {R.LIBRARIAN}


class LegislationViewSet(BaseViewSet):
    queryset = Legislation.objects.all()
    serializer_class = LegislationSerializer
    read_roles = R.PUBLIC
    write_roles = LEGAL_EDITORS
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["kind", "status", "branch", "is_text_loaded", "language"]
    search_fields = ["title", "short_title", "title_ru", "number"]
    action_roles = {"load_text": LEGAL_EDITORS}

    def get_queryset(self):
        qs = super().get_queryset()
        active = self.request.query_params.get("active")
        if active == "1":
            qs = qs.filter(status__in=["in_force", "amended"])
        elif active == "0":
            qs = qs.filter(status__in=["repealed", "not_in_force"])
        return qs

    @action(detail=True, methods=["get"])
    def articles(self, request, pk=None):
        leg = self.get_object()
        q = request.query_params.get("q", "").strip()
        number = request.query_params.get("number", "").strip()
        qs = leg.articles.all()
        if number:
            qs = qs.filter(number=number)
        elif q:
            qs = services.search_articles(q, legislation=leg, limit=200)
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(LegalArticleSerializer(page, many=True).data)

    @action(detail=True, methods=["get"])
    def amendments(self, request, pk=None):
        return Response(AmendmentSerializer(self.get_object().amendments.all(), many=True).data)

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        leg = self.get_object()
        return serve_protected(request, leg.pdf, download_name=f"{leg.short_title or leg.title}.pdf")

    @action(detail=True, methods=["post"], url_path="load-text", parser_classes=[MultiPartParser, FormParser, JSONParser])
    def load_text(self, request, pk=None):
        """Матни расмиро (аз mmk.tj ё нашри расмӣ) бор карда, ба моддаҳо ҷудо мекунад."""
        leg = self.get_object()
        rev = request.data.get("revision_date")
        try:
            rev_date = date.fromisoformat(rev) if rev else None
        except ValueError:
            raise ValidationError({"revision_date": "Сана бояд дар шакли YYYY-MM-DD бошад."})
        if "file" in request.FILES:
            try:
                text = services.text_from_upload(request.FILES["file"])
            except ValueError as e:
                raise ValidationError(str(e))
        else:
            text = request.data.get("text", "")
        if len(text.strip()) < 50:
            raise ValidationError("Матн хеле кӯтоҳ аст.")
        try:
            stats = services.load_text(leg, text, revision_date=rev_date)
        except ValueError as e:
            raise ValidationError(str(e))
        audit(request, "legislation.text_loaded", leg, **{k: v for k, v in stats.items() if k != "missing_in_new_text"})
        return Response(stats)


class LegalArticleViewSet(BaseViewSet):
    queryset = LegalArticle.objects.select_related("legislation")
    serializer_class = LegalArticleSerializer
    read_roles = R.PUBLIC
    write_roles = LEGAL_EDITORS
    filterset_fields = ["legislation", "is_repealed"]

    @action(detail=False, methods=["get"])
    def search(self, request):
        """Ҷустуҷӯи калима дар ҳамаи санадҳо (бо тобоварӣ ба ҳ/х, қ/к, ӣ/и ва ғ.)."""
        q = request.query_params.get("q", "")
        only_active = request.query_params.get("active", "1") == "1"
        qs = services.search_articles(q, limit=100)
        if only_active:
            qs = [a for a in qs if a.legislation.is_active]
        return Response(LegalArticleSerializer(qs, many=True).data)

    @action(detail=True, methods=["get"])
    def revisions(self, request, pk=None):
        return Response(ArticleRevisionSerializer(self.get_object().revisions.all(), many=True).data)


class AmendmentViewSet(BaseViewSet):
    queryset = Amendment.objects.all()
    serializer_class = AmendmentSerializer
    read_roles = R.PUBLIC
    write_roles = LEGAL_EDITORS
    filterset_fields = ["legislation"]


class ArticleRevisionViewSet(BaseViewSet):
    queryset = ArticleRevision.objects.all()
    serializer_class = ArticleRevisionSerializer
    read_roles = R.PUBLIC
    write_roles = LEGAL_EDITORS
    filterset_fields = ["article"]
