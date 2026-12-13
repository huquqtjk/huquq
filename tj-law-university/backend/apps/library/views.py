from django.db.models import Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.audit import audit
from apps.core.files import serve_protected
from apps.core.signed import SignedMediaAuthentication, check_media_scope, make_token
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.core.text import fold_for_search
from apps.core.viewsets import BaseViewSet

from . import services
from .models import AudioBook, AudioMarker, AudioProgress, Book, BookNote, Bookmark, ReadingProgress, Video
from .serializers import (AudioBookSerializer, AudioMarkerSerializer, AudioProgressSerializer, BookNoteSerializer,
                          BookSerializer, BookmarkSerializer, ReadingProgressSerializer, VideoSerializer)

LIBRARY_EDITORS = R.LIBRARY_STAFF | R.MANAGEMENT
MEDIA_EDITORS = R.CONTENT_STAFF


class MediaTokenMixin:
    """Иҷозат медиҳад, ки файлҳо бо истиноди имзошуда (бе сарлавҳаи Authorization) кушода шаванд."""

    authentication_classes = [JWTAuthentication, SignedMediaAuthentication]
    media_kind = ""
    media_actions = ()

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        auth = getattr(request, "auth", None)
        if isinstance(auth, dict) and "media" in auth:
            if self.action not in self.media_actions or not check_media_scope(request, self.media_kind, kwargs.get("pk")):
                raise PermissionDenied("Ин истинод барои ин амал эътибор надорад.")

    @action(detail=True, methods=["get"], url_path="media-url")
    def media_url(self, request, pk=None):
        obj = self.get_object()
        token = make_token(request.user, self.media_kind, obj.pk)
        base = request.build_absolute_uri(request.path.rsplit("media-url/", 1)[0])
        return Response({name: f"{base}{name}/?token={token}" for name in self.media_actions})


class BookViewSet(MediaTokenMixin, BaseViewSet):
    media_kind = "book"
    media_actions = ("read", "download")
    serializer_class = BookSerializer
    read_roles = R.AUTHENTICATED
    write_roles = LIBRARY_EDITORS | {R.HEAD_OF_DEPARTMENT, R.TEACHER}
    published_field = "is_published"
    staff_roles = LIBRARY_EDITORS
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["category", "language", "department", "year", "license", "author_teachers"]
    search_fields = ["title", "authors", "publisher", "description", "isbn"]
    ordering_fields = ["year", "title", "created_at"]

    def get_queryset(self):
        qs = Book.objects.select_related("department").prefetch_related("subjects")
        qs = self.filter_published(qs)
        subject = self.request.query_params.get("subject")
        if subject:
            qs = qs.filter(subjects=subject)
        q = self.request.query_params.get("q")
        if q:
            f = fold_for_search(q)
            qs = qs.filter(Q(title__icontains=q) | Q(authors__icontains=q) | Q(description__icontains=q)
                           | Q(page_texts__text_folded__contains=f)).distinct()
        return qs

    def perform_create(self, serializer):
        if R.role_of(self.request.user) in (R.TEACHER, R.HEAD_OF_DEPARTMENT):
            # Омӯзгор китоб пешниҳод мекунад; нашр — пас аз санҷиши китобдор.
            book = serializer.save(uploaded_by=self.request.user, is_published=False)
        else:
            book = serializer.save(uploaded_by=self.request.user)
        audit(self.request, "library.book_uploaded", book)
        if book.file:
            services.schedule_extraction(book.id)

    def perform_update(self, serializer):
        old_file = serializer.instance.file.name if serializer.instance.file else ""
        if R.role_of(self.request.user) in (R.TEACHER, R.HEAD_OF_DEPARTMENT):
            if serializer.instance.uploaded_by_id != self.request.user.id:
                raise PermissionDenied("Танҳо китобҳои пешниҳодкардаи худро таҳрир карда метавонед.")
            book = serializer.save(is_published=False)
        else:
            book = serializer.save()
        if book.file and book.file.name != old_file:
            services.schedule_extraction(book.id)

    def check_object_access(self, request, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        if R.has_role(request.user, LIBRARY_EDITORS):
            return True
        return obj.uploaded_by_id == request.user.id and request.method != "DELETE"

    @action(detail=True, methods=["get"])
    def read(self, request, pk=None):
        """Файли PDF барои хондан дар PDF Reader (inline)."""
        book = self.get_object()
        if not book.can_distribute_file:
            raise PermissionDenied("Файли ин китоб бо сабаби ҳифзи ҳуқуқи муаллиф дастрас нест.")
        return serve_protected(request, book.file, download_name=f"{book.title}.pdf")

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        book = self.get_object()
        if not (book.can_distribute_file and book.allow_download and book.license != "restricted"):
            raise PermissionDenied("Зеркашии ин китоб иҷозат нест; онро дар платформа хонда метавонед.")
        audit(request, "library.book_downloaded", book)
        return serve_protected(request, book.file, download_name=f"{book.title}.pdf", as_attachment=True)

    @action(detail=True, methods=["get"])
    def search(self, request, pk=None):
        book = self.get_object()
        q = request.query_params.get("q", "")
        if not book.text_extracted:
            return Response({"results": [], "detail": "Матни китоб ҳанӯз индекс нашудааст."})
        return Response({"results": services.search_in_book(book, q)})

    @action(detail=True, methods=["post"], url_path="reindex")
    def reindex(self, request, pk=None):
        if not R.has_role(request.user, LIBRARY_EDITORS):
            raise PermissionDenied()
        book = self.get_object()
        services.schedule_extraction(book.id)
        return Response({"detail": "Индексатсия оғоз шуд."})


class _OwnedViewSet(viewsets.ModelViewSet):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED
    model = None

    def get_queryset(self):
        qs = self.model.objects.filter(user=self.request.user)
        for f in getattr(self, "filter_params", []):
            v = self.request.query_params.get(f)
            if v:
                qs = qs.filter(**{f: v})
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ReadingProgressViewSet(_OwnedViewSet):
    model = ReadingProgress
    serializer_class = ReadingProgressSerializer
    filter_params = ["book"]

    @action(detail=False, methods=["post"])
    def track(self, request):
        """Саҳифаи охиринро нигоҳ медорад (барои «Идома додани хондан»)."""
        try:
            book_id = int(request.data["book"])
            page = max(1, int(request.data.get("page", 1)))
            seconds = max(0, min(int(request.data.get("seconds", 0)), 3600))
        except (KeyError, TypeError, ValueError):
            raise ValidationError("book/page нодуруст")
        book = Book.objects.filter(pk=book_id).first()
        if book is None:
            raise ValidationError("Китоб ёфт нашуд")
        p, _ = ReadingProgress.objects.get_or_create(user=request.user, book=book)
        p.last_page = page
        p.total_seconds += seconds
        if book.pages and page >= book.pages:
            p.finished = True
        if "finished" in request.data:
            p.finished = str(request.data["finished"]).lower() in ("1", "true")
        p.save()
        if seconds:
            from apps.academics.models import StudySession
            from django.utils import timezone

            StudySession.objects.create(user=request.user, date=timezone.localdate(), activity="reading",
                                        object_ref=f"book:{book.id}", seconds=seconds)
        return Response(ReadingProgressSerializer(p).data)


class BookmarkViewSet(_OwnedViewSet):
    model = Bookmark
    serializer_class = BookmarkSerializer
    filter_params = ["book"]
    pagination_class = None

    def perform_create(self, serializer):
        Bookmark.objects.filter(user=self.request.user, book=serializer.validated_data["book"],
                                page=serializer.validated_data["page"]).delete()
        serializer.save(user=self.request.user)


class BookNoteViewSet(_OwnedViewSet):
    model = BookNote
    serializer_class = BookNoteSerializer
    filter_params = ["book"]
    pagination_class = None


class AudioViewSet(MediaTokenMixin, BaseViewSet):
    media_kind = "audio"
    media_actions = ("stream", "download")
    serializer_class = AudioBookSerializer
    read_roles = R.AUTHENTICATED
    write_roles = MEDIA_EDITORS
    staff_roles = MEDIA_EDITORS
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["kind", "status", "subject", "language", "language_course"]
    search_fields = ["title", "speaker", "description"]

    def get_queryset(self):
        qs = AudioBook.objects.select_related("subject")
        if not self.is_staff_user():
            # Маводи сабтнашуда ҳамчун мавод нишон дода намешавад: танҳо нашршуда.
            want = self.request.query_params.get("planned")
            qs = qs.filter(status="planned") if want == "1" else qs.filter(status="published")
        if self.request.query_params.get("favorites") == "1":
            qs = qs.filter(progress__user=self.request.user, progress__is_favorite=True)
        return qs

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user if serializer.validated_data.get("file") else None)

    @action(detail=True, methods=["get"])
    def stream(self, request, pk=None):
        audio = self.get_object()
        if audio.status != "published" and not self.is_staff_user():
            raise PermissionDenied()
        return serve_protected(request, audio.file)

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        audio = self.get_object()
        if not audio.allow_download or audio.status != "published":
            raise PermissionDenied("Зеркашӣ иҷозат нест.")
        return serve_protected(request, audio.file, download_name=f"{audio.title}", as_attachment=True)

    @action(detail=True, methods=["post"], url_path="record", parser_classes=[MultiPartParser])
    def record(self, request, pk=None):
        """Сабти аудио барои маводи «дар нақша» (аз браузер ё файл). Пас аз санҷиш нашр мешавад."""
        audio = self.get_object()
        f = request.FILES.get("file")
        if not f:
            raise ValidationError("Файл лозим аст.")
        ser = AudioBookSerializer(audio, data={"file": f, "status": "draft"}, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        ser.save(recorded_by=request.user)
        audit(request, "audio.recorded", audio)
        return Response(AudioBookSerializer(audio, context={"request": request}).data)


class AudioProgressViewSet(_OwnedViewSet):
    model = AudioProgress
    serializer_class = AudioProgressSerializer
    filter_params = ["audio"]

    @action(detail=False, methods=["post"])
    def track(self, request):
        ser = AudioProgressSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        p, _ = AudioProgress.objects.get_or_create(user=request.user, audio=d["audio"])
        for f in ("position_seconds", "playback_rate", "is_favorite"):
            if f in request.data:
                setattr(p, f, d.get(f, getattr(p, f)))
        added = int(request.data.get("listened_delta", 0) or 0)
        p.listened_seconds += max(0, min(added, 3600))
        p.save()
        if added > 0:
            from apps.academics.models import StudySession
            from django.utils import timezone

            StudySession.objects.create(user=request.user, date=timezone.localdate(), activity="audio",
                                        object_ref=f"audio:{p.audio_id}", seconds=min(added, 3600))
        return Response(AudioProgressSerializer(p).data)


class AudioMarkerViewSet(_OwnedViewSet):
    model = AudioMarker
    serializer_class = AudioMarkerSerializer
    filter_params = ["audio"]
    pagination_class = None


class VideoViewSet(MediaTokenMixin, BaseViewSet):
    media_kind = "video"
    media_actions = ("stream", "subtitles")
    queryset = Video.objects.select_related("subject")
    serializer_class = VideoSerializer
    read_roles = R.AUTHENTICATED
    write_roles = MEDIA_EDITORS
    published_field = "is_published"
    staff_roles = MEDIA_EDITORS
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["subject"]
    search_fields = ["title", "description", "speaker"]

    @action(detail=True, methods=["get"])
    def stream(self, request, pk=None):
        return serve_protected(request, self.get_object().file)

    @action(detail=True, methods=["get"])
    def subtitles(self, request, pk=None):
        return serve_protected(request, self.get_object().subtitles)
