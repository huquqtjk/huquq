from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("faculties", views.FacultyViewSet, basename="faculty")
router.register("pages", views.FacultyPageViewSet, basename="faculty-page")
router.register("departments", views.DepartmentViewSet, basename="department")
router.register("teachers", views.TeacherViewSet, basename="teacher")
router.register("leadership", views.LeadershipViewSet, basename="leadership")
router.register("specialties", views.SpecialtyViewSet, basename="specialty")
router.register("news", views.NewsViewSet, basename="news")
router.register("events", views.EventViewSet, basename="event")
router.register("partnerships", views.PartnershipViewSet, basename="partnership")

urlpatterns = router.urls
