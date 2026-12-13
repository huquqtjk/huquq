from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("questions", views.QuestionViewSet, basename="question")
router.register("tests", views.TestViewSet, basename="test")
router.register("exams", views.ExamViewSet, basename="exam")
router.register("attempts", views.AttemptViewSet, basename="attempt")
router.register("ticket-sets", views.TicketSetViewSet, basename="ticket-set")
router.register("grade-scale", views.GradeScaleViewSet, basename="grade-scale")

urlpatterns = router.urls
