from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.views import HealthView

admin.site.site_header = "TJ LAW UNIVERSITY — идоракунӣ"
admin.site.site_title = "TJ LAW UNIVERSITY"
admin.site.index_title = "Факултети электронии ҳуқуқшиносӣ"

api_v1 = [
    path("auth/", include("apps.accounts.urls")),
    path("core/", include("apps.core.urls")),
    path("faculty/", include("apps.faculty.urls")),
    path("academics/", include("apps.academics.urls")),
    path("library/", include("apps.library.urls")),
    path("legislation/", include("apps.legislation.urls")),
    path("practice/", include("apps.practice.urls")),
    path("languages/", include("apps.languages.urls")),
    path("assessments/", include("apps.assessments.urls")),
    path("research-career/", include("apps.research_career.urls")),
    path("ai/", include("apps.ai.urls")),
]

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/health/", HealthView.as_view(), name="health"),
    path("api/v1/", include(api_v1)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger"),
]
