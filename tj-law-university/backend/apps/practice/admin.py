from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import CaseSolution, DocumentTemplate, GeneratedDocument, LegalCase, SimulatorScenario


@admin.register(LegalCase)
class LegalCaseAdmin(RoleAdmin):
    list_display = ["title", "branch", "difficulty", "is_published", "origin"]
    list_filter = ["branch", "difficulty", "is_published"]
    search_fields = ["title", "facts"]


@admin.register(SimulatorScenario)
class SimulatorScenarioAdmin(RoleAdmin):
    list_display = ["title", "body", "module", "difficulty", "is_published"]
    list_filter = ["body", "difficulty"]


@admin.register(DocumentTemplate)
class DocumentTemplateAdmin(RoleAdmin):
    list_display = ["title", "category", "is_published"]
    list_filter = ["category"]


admin.site.register(CaseSolution, RoleAdmin)
admin.site.register(GeneratedDocument, RoleAdmin)
