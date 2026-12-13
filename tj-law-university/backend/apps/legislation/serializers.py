from rest_framework import serializers

from .models import Amendment, ArticleRevision, LegalArticle, Legislation

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


class LegislationSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    article_count = serializers.IntegerField(source="articles.count", read_only=True)
    has_pdf = serializers.SerializerMethodField()

    class Meta:
        model = Legislation
        fields = ["id", "title", "short_title", "title_ru", "kind", "kind_label", "branch", "number", "adopted_on",
                  "effective_on", "status", "status_label", "repealed_on", "replaced_by", "issuing_body",
                  "official_publication", "language", "pdf", "text_revision_date", "is_text_loaded", "order",
                  "article_count", "has_pdf"] + SOURCE_FIELDS
        read_only_fields = ["is_text_loaded", "verified_at"]
        extra_kwargs = {"pdf": {"write_only": True}}

    def get_has_pdf(self, obj):
        return bool(obj.pdf)


class AmendmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Amendment
        fields = ["id", "legislation", "amending_act", "act_number", "act_date", "effective_on", "affected_articles",
                  "description"]


class LegalArticleSerializer(serializers.ModelSerializer):
    legislation_title = serializers.CharField(source="legislation.title", read_only=True)
    legislation_short = serializers.CharField(source="legislation.short_title", read_only=True)
    revision_count = serializers.IntegerField(source="revisions.count", read_only=True)

    class Meta:
        model = LegalArticle
        fields = ["id", "legislation", "legislation_title", "legislation_short", "number", "sort_key", "title", "part",
                  "chapter", "text", "is_repealed", "revision_date", "revision_count"]


class ArticleRevisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleRevision
        fields = ["id", "article", "amendment", "text", "valid_from", "valid_to", "created_at"]
