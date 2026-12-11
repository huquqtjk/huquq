from django.contrib import admin

from .models import DoctorProfile, Icd10Code, Institution


@admin.register(Institution)
class InstitutionAdmin(admin.ModelAdmin):
    list_display = ("name_tj", "kind", "region", "license_number", "is_active")
    list_filter = ("kind", "region", "is_active")
    search_fields = ("name_tj", "name_ru", "license_number")


@admin.register(DoctorProfile)
class DoctorProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "institution", "specialty", "license_number", "license_verified", "is_active")
    list_filter = ("license_verified", "is_active")


@admin.register(Icd10Code)
class Icd10Admin(admin.ModelAdmin):
    list_display = ("code", "title_tj", "icd11_code")
    search_fields = ("code", "title_tj", "title_ru", "title_en")
