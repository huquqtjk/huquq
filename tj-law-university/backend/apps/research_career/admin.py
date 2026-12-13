from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import CareerGuide, CareerTrack, Competition, Opportunity, ResearchProject, ResearchPublication


@admin.register(ResearchPublication)
class PublicationAdmin(RoleAdmin):
    list_display = ["title", "kind", "authors", "year", "department", "is_published"]
    list_filter = ["kind", "year", "department"]
    search_fields = ["title", "authors"]


for model in [ResearchProject, Competition, CareerTrack, CareerGuide, Opportunity]:
    admin.site.register(model, RoleAdmin)
