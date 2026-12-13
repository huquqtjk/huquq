from rest_framework import serializers
from rest_framework.routers import DefaultRouter

from apps.core import roles as R
from apps.core.viewsets import BaseViewSet, ProtectedFileMixin

from .models import CareerGuide, CareerTrack, Competition, Opportunity, ResearchProject, ResearchPublication

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


class PublicationSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)

    class Meta:
        model = ResearchPublication
        fields = ["id", "title", "kind", "kind_label", "authors", "author_teachers", "author_users", "department",
                  "department_name", "year", "venue", "url", "doi", "abstract", "keywords", "language", "file",
                  "is_published"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResearchProject
        fields = ["id", "title", "department", "lead", "members", "status", "start_year", "end_year", "description",
                  "funding"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class CompetitionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Competition
        fields = ["id", "kind", "title", "organizer", "deadline", "description", "url", "is_published"]


class CareerTrackSerializer(serializers.ModelSerializer):
    profession_label = serializers.CharField(source="get_profession_display", read_only=True)

    class Meta:
        model = CareerTrack
        fields = ["id", "profession", "profession_label", "title", "overview", "duties", "skills", "path",
                  "legal_basis_note", "related_subjects", "order"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class CareerGuideSerializer(serializers.ModelSerializer):
    class Meta:
        model = CareerGuide
        fields = ["id", "topic", "title", "body", "order"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class OpportunitySerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = Opportunity
        fields = ["id", "kind", "kind_label", "title", "organization", "location", "description", "requirements",
                  "deadline", "contact", "url", "is_published", "created_at"]


class PublicationViewSet(ProtectedFileMixin, BaseViewSet):
    file_fields = ('file',)
    serializer_class = PublicationSerializer
    read_roles = R.PUBLIC
    write_roles = R.ACADEMIC_STAFF | {R.LIBRARIAN}
    published_field = "is_published"
    filterset_fields = ["kind", "department", "year", "language"]
    search_fields = ["title", "authors", "abstract", "keywords"]
    ordering_fields = ["year", "title"]

    def get_queryset(self):
        qs = ResearchPublication.objects.select_related("department")
        qs = self.filter_published(qs)
        author = self.request.query_params.get("author")
        if author:
            qs = qs.filter(authors__icontains=author)
        teacher = self.request.query_params.get("teacher")
        if teacher:
            qs = qs.filter(author_teachers=teacher)
        return qs


class ProjectViewSet(BaseViewSet):
    queryset = ResearchProject.objects.all()
    serializer_class = ProjectSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT | {R.HEAD_OF_DEPARTMENT}
    filterset_fields = ["department", "status"]
    search_fields = ["title", "description"]


class CompetitionViewSet(BaseViewSet):
    queryset = Competition.objects.all()
    serializer_class = CompetitionSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT | {R.HEAD_OF_DEPARTMENT}
    published_field = "is_published"
    filterset_fields = ["kind"]


class CareerTrackViewSet(BaseViewSet):
    queryset = CareerTrack.objects.prefetch_related("related_subjects")
    serializer_class = CareerTrackSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT
    lookup_field = "profession"


class CareerGuideViewSet(BaseViewSet):
    queryset = CareerGuide.objects.all()
    serializer_class = CareerGuideSerializer
    read_roles = R.PUBLIC
    write_roles = R.MANAGEMENT
    lookup_field = "topic"


class OpportunityViewSet(BaseViewSet):
    queryset = Opportunity.objects.all()
    serializer_class = OpportunitySerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.MANAGEMENT | {R.HEAD_OF_DEPARTMENT}
    published_field = "is_published"
    filterset_fields = ["kind"]
    search_fields = ["title", "organization", "description"]

    def perform_create(self, serializer):
        serializer.save(posted_by=self.request.user)


router = DefaultRouter()
router.register("publications", PublicationViewSet, basename="publication")
router.register("projects", ProjectViewSet, basename="project")
router.register("competitions", CompetitionViewSet, basename="competition")
router.register("career-tracks", CareerTrackViewSet, basename="career-track")
router.register("career-guides", CareerGuideViewSet, basename="career-guide")
router.register("opportunities", OpportunityViewSet, basename="opportunity")
