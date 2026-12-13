from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("conversations", views.ConversationViewSet, basename="ai-conversation")

urlpatterns = [
    path("ask/", views.AskView.as_view(), name="ai-ask"),
    path("status/", views.StatusView.as_view(), name="ai-status"),
] + router.urls
