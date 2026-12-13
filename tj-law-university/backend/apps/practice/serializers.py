import random

from rest_framework import serializers

from apps.core import roles as R

from .models import CaseSolution, DocumentTemplate, GeneratedDocument, LegalCase, SimulatorAttempt, SimulatorScenario

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


def _is_staff(context):
    req = context.get("request")
    return bool(req and R.has_role(req.user, R.ACADEMIC_STAFF))


class LegalCaseSerializer(serializers.ModelSerializer):
    """Ҷавоби намунавӣ ва шарҳ ба донишҷӯ танҳо пас аз супоридани ҳалли худ нишон дода мешаванд."""

    branch_label = serializers.CharField(source="get_branch_display", read_only=True)
    difficulty_label = serializers.CharField(source="get_difficulty_display", read_only=True)
    my_solution = serializers.SerializerMethodField()

    class Meta:
        model = LegalCase
        fields = ["id", "title", "branch", "branch_label", "difficulty", "difficulty_label", "subject", "facts",
                  "tasks", "analysis_steps", "model_answer", "legal_commentary", "article_refs_text", "articles",
                  "author", "is_published", "my_solution"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]

    def get_my_solution(self, obj):
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return None
        s = obj.solutions.filter(user=req.user).first()
        return CaseSolutionSerializer(s).data if s else None

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if _is_staff(self.context):
            return data
        sol = data.get("my_solution")
        revealed = bool(sol and sol.get("submitted"))
        if not revealed:
            data["model_answer"] = None
            data["legal_commentary"] = None
            data["analysis_steps"] = [{"key": s.get("key"), "label": s.get("label"), "hint": s.get("hint", "")}
                                      for s in (obj.analysis_steps or [])]
        return data


class CaseSolutionSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseSolution
        fields = ["id", "case", "answers", "conclusion", "submitted", "score", "feedback", "updated_at"]
        read_only_fields = ["score", "feedback"]
        validators = []


class SimulatorScenarioSerializer(serializers.ModelSerializer):
    body_label = serializers.CharField(source="get_body_display", read_only=True)

    class Meta:
        model = SimulatorScenario
        fields = ["id", "body", "body_label", "module", "title", "description", "difficulty", "steps", "order",
                  "is_published"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not _is_staff(self.context):
            steps = []
            for s in obj.steps or []:
                item = {k: v for k, v in s.items() if k not in ("correct", "explanation", "model_answer")}
                if s.get("type") == "order" and item.get("options"):
                    # тартиби дуруст ба донишҷӯ нишон дода намешавад (омехта, вале устувор барои ҳар сенария)
                    opts = list(item["options"])
                    random.Random(f"{obj.pk}:{s.get('id')}").shuffle(opts)
                    if opts == list(item["options"]) and len(opts) > 1:
                        opts = opts[1:] + opts[:1]
                    item["options"] = opts
                steps.append(item)
            data["steps"] = steps
        return data


class SimulatorAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = SimulatorAttempt
        fields = ["id", "scenario", "answers", "score_percent", "completed", "created_at"]
        read_only_fields = ["score_percent", "completed"]


class DocumentTemplateSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = DocumentTemplate
        fields = ["id", "category", "category_label", "title", "description", "body", "fields", "guidance",
                  "is_published"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class GeneratedDocumentSerializer(serializers.ModelSerializer):
    template_title = serializers.CharField(source="template.title", default=None, read_only=True)

    class Meta:
        model = GeneratedDocument
        fields = ["id", "template", "template_title", "title", "data", "rendered_text", "created_at", "updated_at"]
        read_only_fields = ["rendered_text"]
