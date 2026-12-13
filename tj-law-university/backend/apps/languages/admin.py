from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import GrammarRule, LanguageCourse, LanguageLesson, LanguageLevel, Vocabulary


class VocabularyInline(admin.TabularInline):
    model = Vocabulary
    extra = 0


@admin.register(LanguageLesson)
class LanguageLessonAdmin(RoleAdmin):
    list_display = ["title", "level", "order", "status"]
    list_filter = ["level__course", "level", "status"]
    search_fields = ["title"]
    inlines = [VocabularyInline]


admin.site.register(LanguageCourse, RoleAdmin)
admin.site.register(LanguageLevel, RoleAdmin)
admin.site.register(GrammarRule, RoleAdmin)
