from rest_framework import serializers

from .models import Department, Event, Faculty, FacultyPage, LeadershipPosition, News, Partnership, Specialty, Teacher

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


class FacultySerializer(serializers.ModelSerializer):
    class Meta:
        model = Faculty
        fields = ["id", "name", "name_ru", "name_en", "university", "founded_year", "address", "phone", "email",
                  "website", "logo"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class FacultyPageSerializer(serializers.ModelSerializer):
    class Meta:
        model = FacultyPage
        fields = ["id", "faculty", "section", "slug", "title", "title_ru", "title_en", "body", "body_ru", "body_en",
                  "order", "is_published"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class TeacherBriefSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)

    class Meta:
        model = Teacher
        fields = ["id", "display_name", "short_name", "academic_degree", "academic_title", "position", "title_hint",
                  "photo", "department", "department_name", "origin"]


class TeacherSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    subjects = serializers.SerializerMethodField()

    class Meta:
        model = Teacher
        fields = ["id", "user", "full_name", "short_name", "display_name", "aliases", "photo", "academic_degree",
                  "academic_title", "position", "title_hint", "department", "department_name", "biography",
                  "research_areas", "email", "phone", "is_active", "subjects"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]

    def get_subjects(self, obj):
        from apps.academics.models import Subject

        qs = Subject.objects.filter(schedule__teachers=obj).distinct().values("id", "name", "slug")
        return list(qs)


class DepartmentSerializer(serializers.ModelSerializer):
    head_name = serializers.CharField(source="head.display_name", default=None, read_only=True)
    teacher_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Department
        fields = ["id", "faculty", "name", "name_ru", "name_en", "slug", "head", "head_name", "founded_year",
                  "research_area", "description", "programs", "room", "phone", "email", "order",
                  "teacher_count"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class DepartmentDetailSerializer(DepartmentSerializer):
    teachers = TeacherBriefSerializer(many=True, read_only=True)
    subjects = serializers.SerializerMethodField()
    books = serializers.SerializerMethodField()
    publications = serializers.SerializerMethodField()
    events = serializers.SerializerMethodField()
    news = serializers.SerializerMethodField()

    class Meta(DepartmentSerializer.Meta):
        fields = DepartmentSerializer.Meta.fields + ["teachers", "subjects", "books", "publications", "events", "news"]

    def get_subjects(self, obj):
        return list(obj.subjects.values("id", "name", "slug"))

    def get_books(self, obj):
        return list(obj.books.filter(is_published=True).values("id", "title", "authors", "year")[:50])

    def get_publications(self, obj):
        return list(obj.publications.filter(is_published=True).values("id", "title", "authors", "year", "kind")[:50])

    def get_events(self, obj):
        return list(obj.events.filter(is_published=True).values("id", "title", "kind", "starts_at")[:20])

    def get_news(self, obj):
        return list(obj.news.filter(is_published=True).values("id", "title", "published_at")[:20])


class LeadershipPositionSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeadershipPosition
        fields = ["id", "faculty", "category", "title", "person_name", "teacher", "reception_hours", "room", "phone",
                  "email", "order"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class SpecialtySerializer(serializers.ModelSerializer):
    class Meta:
        model = Specialty
        fields = ["id", "faculty", "code", "name", "name_ru", "name_en", "level", "study_form", "duration_years",
                  "description", "curriculum_file"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class NewsSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", default=None, read_only=True)

    class Meta:
        model = News
        fields = ["id", "faculty", "department", "title", "summary", "body", "language", "image", "is_published",
                  "published_at", "author_name", "created_at"]


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ["id", "faculty", "department", "kind", "title", "description", "starts_at", "ends_at", "location",
                  "registration_url", "materials_url", "is_published"]


class PartnershipSerializer(serializers.ModelSerializer):
    class Meta:
        model = Partnership
        fields = ["id", "faculty", "partner", "country", "agreement", "signed_on", "description",
                  "website"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]
