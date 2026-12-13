from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("books", views.BookViewSet, basename="book")
router.register("reading-progress", views.ReadingProgressViewSet, basename="reading-progress")
router.register("bookmarks", views.BookmarkViewSet, basename="bookmark")
router.register("notes", views.BookNoteViewSet, basename="book-note")
router.register("audio", views.AudioViewSet, basename="audio")
router.register("audio-progress", views.AudioProgressViewSet, basename="audio-progress")
router.register("audio-markers", views.AudioMarkerViewSet, basename="audio-marker")
router.register("videos", views.VideoViewSet, basename="video")

urlpatterns = router.urls
