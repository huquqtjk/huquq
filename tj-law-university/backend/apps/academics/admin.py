from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from . import models as m


@admin.register(m.Course)
class CourseAdmin(RoleAdmin):
    list_display = ["number", "title"]


@admin.register(m.Semester)
class SemesterAdmin(RoleAdmin):
    list_display = ["academic_year", "number", "start_date", "end_date", "is_current"]


@admin.register(m.StudyGroup)
class StudyGroupAdmin(RoleAdmin):
    list_display = ["code", "course", "language", "shift"]
    list_filter = ["course", "language", "shift"]


@admin.register(m.Room)
class RoomAdmin(RoleAdmin):
    list_display = ["code", "building", "capacity"]
    search_fields = ["code"]


class TopicInline(admin.TabularInline):
    model = m.Topic
    fields = ["order", "kind", "title", "is_published"]
    extra = 0


@admin.register(m.Subject)
class SubjectAdmin(RoleAdmin):
    list_display = ["name", "name_ru", "department", "origin", "is_catalog_only"]
    list_filter = ["origin", "department", "is_catalog_only"]
    search_fields = ["name", "name_ru", "name_en"]
    inlines = [TopicInline]
    filter_horizontal = ["additional_books"]


@admin.register(m.SubjectOffering)
class SubjectOfferingAdmin(RoleAdmin):
    list_display = ["subject", "course", "semester"]
    list_filter = ["course", "semester"]
    filter_horizontal = ["teachers"]


@admin.register(m.Topic)
class TopicAdmin(RoleAdmin):
    list_display = ["title", "subject", "kind", "order", "is_published", "origin"]
    list_filter = ["kind", "is_published", "subject"]
    search_fields = ["title"]


@admin.register(m.ScheduleEntry)
class ScheduleEntryAdmin(RoleAdmin):
    list_display = ["group", "weekday", "start_time", "subject", "room", "week_parity", "teacher_text"]
    list_filter = ["semester", "group__course", "weekday", "week_parity"]
    search_fields = ["subject__name", "teacher_text", "group__code"]
    filter_horizontal = ["teachers"]


@admin.register(m.ElectiveCourse)
class ElectiveAdmin(RoleAdmin):
    list_display = ["title", "course", "weekday", "start_time", "room"]


@admin.register(m.Student)
class StudentAdmin(RoleAdmin):
    list_display = ["user", "student_number", "group", "is_verified"]
    list_filter = ["is_verified", "group__course"]
    search_fields = ["student_number", "user__last_name", "user__first_name"]
    autocomplete_fields = ["user"]


for model in [m.ScheduleNote, m.ScheduleChange, m.AcademicCalendarEvent, m.Lesson, m.Assignment, m.Submission,
              m.Certificate, m.GlossaryTerm, m.QAEntry]:
    admin.site.register(model, RoleAdmin)
