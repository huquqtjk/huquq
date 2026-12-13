from django.conf import settings
from rest_framework import serializers, viewsets
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core import roles as R
from apps.core.text import fold_for_search

from . import assistant
from .models import AIConversation, AIMessage


def retrieve(question, task="ask", limit=6, subject_id=None):
    """Манбаъҳои мувофиқро аз платформа меҷӯяд."""
    from apps.academics.models import GlossaryTerm, Topic
    from apps.legislation.services import search_articles
    from apps.library.models import BookPage

    q = question.strip()
    sources = []
    if task == "translate_term":
        f = q.lower()
        for t in GlossaryTerm.objects.filter(term__iexact=q) | GlossaryTerm.objects.filter(term_ru__iexact=q) | \
                GlossaryTerm.objects.filter(term_en__iexact=f):
            sources.append({"type": "glossary", "id": t.id, "title": t.term,
                            "text": f"{t.term} — RU: {t.term_ru or '—'}; EN: {t.term_en or '—'}. {t.definition}",
                            "citation": {}, "url": f"/glossary?term={t.id}"})
        return sources[:limit]

    for a in search_articles(q, limit=limit):
        leg = a.legislation
        sources.append({
            "type": "article", "id": a.id, "title": f"{leg.short_title or leg.title}, моддаи {a.number}. {a.title}",
            "text": a.text,
            "citation": {"act": leg.title, "article": a.number,
                         "revision_date": (a.revision_date or leg.text_revision_date).isoformat()
                         if (a.revision_date or leg.text_revision_date) else "санаи таҳрир дар платформа нишон дода нашудааст",
                         "status": leg.get_status_display()},
            "url": f"/legislation/{leg.id}?article={a.number}",
        })
    terms = [t for t in fold_for_search(q).split() if len(t) > 3][:4]
    if terms:
        gq = GlossaryTerm.objects.all()
        for t in terms[:2]:
            gq = gq.filter(term__icontains=t[:6]) | gq.filter(definition__icontains=t[:6])
        for g in gq[:3]:
            sources.append({"type": "glossary", "id": g.id, "title": f"Истилоҳ: {g.term}", "text": g.definition,
                            "citation": {}, "url": "/glossary"})
        tq = Topic.objects.filter(is_published=True)
        if subject_id:
            tq = tq.filter(subject_id=subject_id)
        for t in terms[:2]:
            tq = tq.filter(title__icontains=t[:6]) | tq.filter(content__icontains=t[:6])
        for t in tq.select_related("subject")[:3]:
            sources.append({"type": "topic", "id": t.id, "title": f"{t.subject.name}: {t.title}",
                            "text": "\n".join(x for x in [t.summary, t.content, t.key_concepts] if x),
                            "citation": {}, "url": f"/subjects/{t.subject.slug}?topic={t.id}"})
        bq = BookPage.objects.filter(book__is_published=True).exclude(book__license="metadata_only")
        for t in terms[:3]:
            bq = bq.filter(text_folded__contains=t)
        for p in bq.select_related("book")[:3]:
            sources.append({"type": "book", "id": p.book_id, "title": f"{p.book.title} ({p.book.authors}), саҳ. {p.number}",
                            "text": p.text, "citation": {}, "url": f"/library/{p.book_id}?page={p.number}"})
    return sources[: limit + 4]


class AskSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=4000)
    task = serializers.ChoiceField(choices=list(assistant.TASKS.keys()), default="ask")
    conversation = serializers.IntegerField(required=False)
    subject = serializers.IntegerField(required=False)


class AskView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        ser = AskSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        conv = None
        if d.get("conversation"):
            conv = AIConversation.objects.filter(pk=d["conversation"], user=request.user).first()
        if conv is None:
            conv = AIConversation.objects.create(user=request.user, title=d["question"][:120])
        AIMessage.objects.create(conversation=conv, role="user", task=d["task"], content=d["question"])
        sources = retrieve(d["question"], d["task"], subject_id=d.get("subject"))
        text, grounded, used_llm = assistant.answer(
            d["task"], d["question"], sources, settings.AI_PROVIDER, settings.AI_API_KEY, settings.AI_MODEL,
            settings.AI_BASE_URL, settings.AI_TIMEOUT_SECONDS)
        public_sources = [{k: s[k] for k in ("type", "id", "title", "citation", "url")} for s in sources]
        msg = AIMessage.objects.create(conversation=conv, role="assistant", task=d["task"], content=text,
                                       sources=public_sources, grounded=grounded)
        return Response({"conversation": conv.id, "message_id": msg.id, "answer": text, "sources": public_sources,
                         "grounded": grounded, "used_llm": used_llm, "has_sources": bool(sources),
                         "disclaimer": "Ёрии таълимӣ; машварати ҳуқуқии расмӣ нест."})


class ConversationSerializer(serializers.ModelSerializer):
    messages = serializers.SerializerMethodField()

    class Meta:
        model = AIConversation
        fields = ["id", "title", "created_at", "messages"]

    def get_messages(self, obj):
        return list(obj.messages.values("id", "role", "task", "content", "sources", "grounded", "created_at"))


class ConversationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ConversationSerializer
    read_roles = R.AUTHENTICATED

    def get_queryset(self):
        return AIConversation.objects.filter(user=self.request.user)


class StatusView(APIView):
    read_roles = R.AUTHENTICATED

    def get(self, request):
        return Response({"llm_connected": bool(settings.AI_PROVIDER and settings.AI_API_KEY),
                         "provider": settings.AI_PROVIDER or None, "tasks": assistant.TASKS})
