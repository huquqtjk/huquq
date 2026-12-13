from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("cases", views.LegalCaseViewSet, basename="legal-case")
router.register("case-solutions", views.CaseSolutionReviewViewSet, basename="case-solution")
router.register("simulator", views.SimulatorViewSet, basename="simulator")
router.register("templates", views.DocumentTemplateViewSet, basename="document-template")
router.register("documents", views.GeneratedDocumentViewSet, basename="document")

urlpatterns = router.urls
