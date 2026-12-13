from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import Department, Event, Faculty, FacultyPage, LeadershipPosition, News, Partnership, Specialty, Teacher


@admin.register(Faculty)
class FacultyAdmin(RoleAdmin):
    list_display = ["name", "university", "founded_year", "origin"]


@admin.register(FacultyPage)
class FacultyPageAdmin(RoleAdmin):
    list_display = ["title", "section", "is_published", "origin", "order"]
    list_filter = ["section", "is_published", "origin"]
    prepopulated_fields = {"slug": ("title",)}


@admin.register(Department)
class DepartmentAdmin(RoleAdmin):
    list_display = ["name", "head", "founded_year", "origin", "order"]
    list_filter = ["origin"]
    search_fields = ["name", "name_ru"]
    autocomplete_fields = ["head"]


@admin.register(Teacher)
class TeacherAdmin(RoleAdmin):
    list_display = ["short_name", "full_name", "academic_title", "department", "origin", "is_active"]
    list_filter = ["origin", "department", "is_active"]
    search_fields = ["short_name", "full_name"]
    autocomplete_fields = ["user"]


@admin.register(LeadershipPosition)
class LeadershipAdmin(RoleAdmin):
    list_display = ["title", "person_name", "category", "origin", "order"]
    list_filter = ["category"]


@admin.register(Specialty)
class SpecialtyAdmin(RoleAdmin):
    list_display = ["code", "name", "level", "study_form", "origin"]
    list_filter = ["level", "study_form"]


@admin.register(News)
class NewsAdmin(RoleAdmin):
    list_display = ["title", "is_published", "published_at", "department"]
    list_filter = ["is_published", "language"]
    search_fields = ["title"]


@admin.register(Event)
class EventAdmin(RoleAdmin):
    list_display = ["title", "kind", "starts_at", "is_published"]
    list_filter = ["kind", "is_published"]


@admin.register(Partnership)
class PartnershipAdmin(RoleAdmin):
    list_display = ["partner", "country", "signed_on", "origin"]
