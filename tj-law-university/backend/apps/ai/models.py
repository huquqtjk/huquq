from django.conf import settings
from django.db import models


class AIConversation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ai_conversations")
    title = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "ai_conversations"
        ordering = ["-created_at"]


class AIMessage(models.Model):
    class Role(models.TextChoices):
        USER = "user", "Корбар"
        ASSISTANT = "assistant", "TJ LAW AI"

    conversation = models.ForeignKey(AIConversation, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=10, choices=Role.choices)
    task = models.CharField(max_length=32, default="ask")
    content = models.TextField()
    sources = models.JSONField(default=list, blank=True)
    grounded = models.BooleanField(default=False, help_text="Ҷавоб ба манбаъҳои платформа такя дорад")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "ai_messages"
        ordering = ["created_at"]
