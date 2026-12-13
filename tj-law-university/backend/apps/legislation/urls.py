from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("acts", views.LegislationViewSet, basename="legislation")
router.register("articles", views.LegalArticleViewSet, basename="legal-article")
router.register("amendments", views.AmendmentViewSet, basename="amendment")
router.register("revisions", views.ArticleRevisionViewSet, basename="article-revision")

urlpatterns = router.urls
