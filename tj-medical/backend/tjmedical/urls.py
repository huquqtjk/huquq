from django.conf import settings
from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "TJ MEDICAL — Operations"
admin.site.site_title = "TJ MEDICAL"

urlpatterns = [
    path("api/v1/", include("apps.api.urls")),
    path(settings.ADMIN_URL, admin.site.urls),
]
