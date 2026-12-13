from django.contrib import admin

from apps.core.admin_mixins import RoleAdmin

from .models import Answer, Exam, ExamResult, GradeScale, Question, Test, TicketSet


class AnswerInline(admin.TabularInline):
    model = Answer
    extra = 2


@admin.register(Question)
class QuestionAdmin(RoleAdmin):
    list_display = ["text", "kind", "subject", "test", "points"]
    list_filter = ["kind", "subject"]
    search_fields = ["text"]
    inlines = [AnswerInline]


@admin.register(Test)
class TestAdmin(RoleAdmin):
    list_display = ["title", "subject", "is_published", "time_limit_minutes"]
    list_filter = ["is_published", "subject"]


@admin.register(Exam)
class ExamAdmin(RoleAdmin):
    list_display = ["title", "subject", "kind", "starts_at", "is_published"]
    list_filter = ["kind", "is_published"]
    filter_horizontal = ["groups", "questions"]


@admin.register(ExamResult)
class ExamResultAdmin(RoleAdmin):
    list_display = ["user", "exam", "test", "status", "percent", "grade_letter", "submitted_at"]
    list_filter = ["status"]


admin.site.register(GradeScale, RoleAdmin)
admin.site.register(TicketSet, RoleAdmin)
