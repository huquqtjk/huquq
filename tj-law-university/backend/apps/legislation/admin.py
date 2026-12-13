from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import Amendment, ArticleRevision, LegalArticle, Legislation


class AmendmentInline(admin.TabularInline):
    model = Amendment
    extra = 0


@admin.register(Legislation)
class LegislationAdmin(RoleAdmin):
    list_display = ["title", "kind", "number", "adopted_on", "status", "is_text_loaded", "origin"]
    list_filter = ["kind", "status", "branch", "is_text_loaded", "origin"]
    search_fields = ["title", "short_title", "number"]
    inlines = [AmendmentInline]
    exclude = ["full_text"]


@admin.register(LegalArticle)
class LegalArticleAdmin(RoleAdmin):
    list_display = ["legislation", "number", "title", "is_repealed", "revision_date"]
    list_filter = ["legislation", "is_repealed"]
    search_fields = ["title", "text", "number"]
    exclude = ["text_folded"]


admin.site.register(ArticleRevision, RoleAdmin)
