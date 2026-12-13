from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("courses", views.LanguageCourseViewSet, basename="language-course")
router.register("levels", views.LanguageLevelViewSet, basename="language-level")
router.register("lessons", views.LanguageLessonViewSet, basename="language-lesson")
router.register("vocabulary", views.VocabularyViewSet, basename="vocabulary")
router.register("grammar", views.GrammarRuleViewSet, basename="grammar-rule")

urlpatterns = router.urls
