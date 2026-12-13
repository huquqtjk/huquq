from rest_framework import serializers

from .models import AudioBook, AudioMarker, AudioProgress, Book, BookNote, Bookmark, ReadingProgress, Video

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


class BookSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    has_file = serializers.SerializerMethodField()
    can_download = serializers.SerializerMethodField()
    my_progress = serializers.SerializerMethodField()
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Book
        fields = ["id", "title", "authors", "author_teachers", "category", "category_label", "year", "publisher",
                  "city", "language", "department", "department_name", "subjects", "pages", "isbn", "description",
                  "cover", "file", "license", "permission_note", "allow_download", "is_published", "text_extracted",
                  "has_file", "can_download", "my_progress", "created_at"] + SOURCE_FIELDS
        read_only_fields = ["text_extracted", "verified_at"]
        extra_kwargs = {"file": {"write_only": True}, "permission_note": {"write_only": True}}

    def get_has_file(self, obj):
        return obj.can_distribute_file

    def get_can_download(self, obj):
        return obj.can_distribute_file and obj.allow_download and obj.license != "restricted"

    def get_my_progress(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return None
        p = obj.progress.filter(user=req.user).first()
        return {"last_page": p.last_page, "finished": p.finished} if p else None

    def validate(self, attrs):
        lic = attrs.get("license", getattr(self.instance, "license", None))
        f = attrs.get("file", getattr(self.instance, "file", None))
        note = attrs.get("permission_note", getattr(self.instance, "permission_note", ""))
        if f and lic == "permission" and not note:
            raise serializers.ValidationError(
                {"permission_note": "Барои китоби ҳифзшуда рақам ва санаи иҷозатномаи соҳиби ҳуқуқро нишон диҳед."})
        if f and lic == "metadata_only":
            raise serializers.ValidationError(
                {"license": "Барои бор кардани файл навъи иҷозатро интихоб кунед (на «танҳо маълумоти библиографӣ»)."})
        return attrs


class ReadingProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReadingProgress
        fields = ["id", "book", "last_page", "total_seconds", "finished", "updated_at"]
        read_only_fields = ["total_seconds"]


class BookmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bookmark
        fields = ["id", "book", "page", "label", "created_at"]
        validators = []


class BookNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookNote
        fields = ["id", "book", "page", "quote", "note", "created_at", "updated_at"]


class AudioBookSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    subject_name = serializers.CharField(source="subject.name", default=None, read_only=True)
    has_file = serializers.SerializerMethodField()
    my_progress = serializers.SerializerMethodField()

    class Meta:
        model = AudioBook
        fields = ["id", "title", "kind", "kind_label", "status", "subject", "subject_name", "language_course",
                  "legal_article", "speaker", "language", "description", "file", "duration_seconds", "transcript",
                  "license", "allow_download", "has_file", "my_progress", "created_at"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]
        extra_kwargs = {"file": {"write_only": True}}

    def get_has_file(self, obj):
        return bool(obj.file)

    def get_my_progress(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return None
        p = obj.progress.filter(user=req.user).first()
        return {"position_seconds": p.position_seconds, "playback_rate": p.playback_rate,
                "is_favorite": p.is_favorite} if p else None

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", "planned"))
        f = attrs.get("file", getattr(self.instance, "file", None))
        if status == "published" and not f:
            raise serializers.ValidationError({"status": "Аудиои бе файл нашр карда намешавад."})
        return attrs


class AudioProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = AudioProgress
        fields = ["id", "audio", "position_seconds", "playback_rate", "is_favorite", "listened_seconds", "updated_at"]
        validators = []

    def validate_playback_rate(self, v):
        if not 0.5 <= v <= 2.0:
            raise serializers.ValidationError("Суръат бояд аз 0.5x то 2x бошад.")
        return v


class AudioMarkerSerializer(serializers.ModelSerializer):
    class Meta:
        model = AudioMarker
        fields = ["id", "audio", "position_seconds", "label", "created_at"]


class VideoSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", default=None, read_only=True)
    has_file = serializers.SerializerMethodField()

    class Meta:
        model = Video
        fields = ["id", "title", "subject", "subject_name", "description", "file", "subtitles", "duration_seconds",
                  "speaker", "license", "is_published", "has_file", "created_at"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]
        extra_kwargs = {"file": {"write_only": True}, "subtitles": {"write_only": True}}

    def get_has_file(self, obj):
        return bool(obj.file)
