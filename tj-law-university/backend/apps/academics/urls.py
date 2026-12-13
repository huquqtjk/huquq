from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("courses", views.CourseViewSet, basename="course")
router.register("semesters", views.SemesterViewSet, basename="semester")
router.register("groups", views.StudyGroupViewSet, basename="group")
router.register("rooms", views.RoomViewSet, basename="room")
router.register("subjects", views.SubjectViewSet, basename="subject")
router.register("topics", views.TopicViewSet, basename="topic")
router.register("glossary", views.GlossaryViewSet, basename="glossary")
router.register("qa", views.QAViewSet, basename="qa")
router.register("schedule", views.ScheduleViewSet, basename="schedule")
router.register("electives", views.ElectiveViewSet, basename="elective")
router.register("schedule-notes", views.ScheduleNoteViewSet, basename="schedule-note")
router.register("schedule-changes", views.ScheduleChangeViewSet, basename="schedule-change")
router.register("calendar", views.CalendarViewSet, basename="calendar")
router.register("lessons", views.LessonViewSet, basename="lesson")
router.register("assignments", views.AssignmentViewSet, basename="assignment")
router.register("submissions", views.SubmissionViewSet, basename="submission")
router.register("students", views.StudentViewSet, basename="student")
router.register("certificates", views.CertificateViewSet, basename="certificate")
router.register("study-sessions", views.StudySessionView, basename="study-session")

urlpatterns = [path("timetable/import/", views.TimetableImportView.as_view(), name="timetable-import")] + router.urls
