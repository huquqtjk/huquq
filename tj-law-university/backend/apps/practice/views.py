from decimal import Decimal

from django.conf import settings
from django.http import HttpResponse
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.core import roles as R
from apps.core.viewsets import BaseViewSet

from . import rendering
from .models import CaseSolution, DocumentTemplate, GeneratedDocument, LegalCase, SimulatorAttempt, SimulatorScenario
from .serializers import (CaseSolutionSerializer, DocumentTemplateSerializer, GeneratedDocumentSerializer,
                          LegalCaseSerializer, SimulatorAttemptSerializer, SimulatorScenarioSerializer)


class LegalCaseViewSet(BaseViewSet):
    queryset = LegalCase.objects.all()
    serializer_class = LegalCaseSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF
    published_field = "is_published"
    staff_roles = R.ACADEMIC_STAFF
    filterset_fields = ["branch", "difficulty", "subject"]
    search_fields = ["title", "facts"]
    action_roles = {"solve": R.AUTHENTICATED, "solutions": R.ACADEMIC_STAFF}

    @action(detail=True, methods=["post"])
    def solve(self, request, pk=None):
        """Нигоҳ доштан (draft) ё супоридани ҳал. Пас аз супоридан ҷавоби намунавӣ кушода мешавад."""
        case = self.get_object()
        sol, _ = CaseSolution.objects.get_or_create(case=case, user=request.user)
        if sol.submitted:
            raise ValidationError("Ҳал аллакай супорида шудааст.")
        answers = request.data.get("answers", {})
        if not isinstance(answers, dict):
            raise ValidationError({"answers": "Бояд объект бошад."})
        sol.answers = {str(k): str(v)[:10000] for k, v in answers.items()}
        sol.conclusion = str(request.data.get("conclusion", ""))[:20000]
        sol.submitted = str(request.data.get("submit", "false")).lower() in ("1", "true")
        sol.save()
        return Response(LegalCaseSerializer(case, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def solutions(self, request, pk=None):
        case = self.get_object()
        data = [{**CaseSolutionSerializer(s).data, "user": s.user.full_name} for s in case.solutions.filter(submitted=True)]
        return Response(data)


class CaseSolutionReviewViewSet(viewsets.ModelViewSet):
    serializer_class = CaseSolutionSerializer
    read_roles = R.ACADEMIC_STAFF
    write_roles = R.ACADEMIC_STAFF
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        return CaseSolution.objects.filter(submitted=True).select_related("case", "user")

    def perform_update(self, serializer):
        serializer.save(score=self.request.data.get("score"), feedback=self.request.data.get("feedback", ""),
                        reviewed_by=self.request.user)


class SimulatorViewSet(BaseViewSet):
    queryset = SimulatorScenario.objects.all()
    serializer_class = SimulatorScenarioSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF
    published_field = "is_published"
    staff_roles = R.ACADEMIC_STAFF
    filterset_fields = ["body", "difficulty", "module"]
    action_roles = {"attempt": R.AUTHENTICATED}

    @action(detail=True, methods=["post"])
    def attempt(self, request, pk=None):
        """Ҷавобҳоро месанҷад ва барои ҳар қадам шарҳ медиҳад."""
        sc = self.get_object()
        answers = request.data.get("answers", {})
        if not isinstance(answers, dict):
            raise ValidationError({"answers": "Бояд объект бошад."})
        graded, total, correct = [], 0, 0
        for step in sc.steps or []:
            sid, kind = step.get("id"), step.get("type", "text")
            given = answers.get(sid)
            item = {"id": sid, "title": step.get("title"), "explanation": step.get("explanation", ""),
                    "model_answer": step.get("model_answer", "")}
            if kind == "choice":
                total += 1
                ok = given is not None and str(given) == str(step.get("correct"))
                correct += int(ok)
                item.update(correct=ok, correct_option=step.get("correct"))
            elif kind == "order":
                total += 1
                ok = list(map(str, given or [])) == list(map(str, step.get("correct", [])))
                correct += int(ok)
                item.update(correct=ok, correct_order=step.get("correct"))
            else:
                item.update(correct=None)
            graded.append(item)
        pct = (Decimal(correct) * 100 / total).quantize(Decimal("0.01")) if total else None
        att = SimulatorAttempt.objects.create(scenario=sc, user=request.user, answers=answers, score_percent=pct,
                                              completed=True)
        return Response({"attempt": SimulatorAttemptSerializer(att).data, "steps": graded, "score_percent": pct})


class DocumentTemplateViewSet(BaseViewSet):
    queryset = DocumentTemplate.objects.all()
    serializer_class = DocumentTemplateSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.ACADEMIC_STAFF
    published_field = "is_published"
    staff_roles = R.ACADEMIC_STAFF
    filterset_fields = ["category"]
    search_fields = ["title", "description"]
    action_roles = {"preview": R.AUTHENTICATED}

    @action(detail=True, methods=["post"])
    def preview(self, request, pk=None):
        tpl = self.get_object()
        data = request.data.get("data", {}) or {}
        return Response({"text": rendering.render(tpl.body, data),
                         "missing": rendering.missing_required(tpl.fields, data)})


class GeneratedDocumentViewSet(viewsets.ModelViewSet):
    serializer_class = GeneratedDocumentSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def get_queryset(self):
        return GeneratedDocument.objects.filter(user=self.request.user).select_related("template")

    def _render(self, serializer):
        tpl = serializer.validated_data.get("template") or getattr(serializer.instance, "template", None)
        data = serializer.validated_data.get("data", getattr(serializer.instance, "data", {})) or {}
        if tpl is None:
            raise ValidationError({"template": "Шаблонро интихоб кунед."})
        missing = rendering.missing_required(tpl.fields, data)
        if missing:
            raise ValidationError({"data": f"Майдонҳои ҳатмӣ холӣ: {', '.join(missing)}"})
        return rendering.render(tpl.body, data)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, rendered_text=self._render(serializer))

    def perform_update(self, serializer):
        serializer.save(rendered_text=self._render(serializer))

    @action(detail=True, methods=["get"])
    def export(self, request, pk=None):
        doc = self.get_object()
        fmt = request.query_params.get("format", "pdf")
        safe = "".join(c for c in doc.title if c.isalnum() or c in " _-").strip() or "document"
        if fmt == "docx":
            content = rendering.to_docx(doc.title, doc.rendered_text)
            resp = HttpResponse(content, content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            ext = "docx"
        elif fmt == "pdf":
            content = rendering.to_pdf(doc.title, doc.rendered_text, settings.PDF_FONT_PATH, settings.PDF_FONT_BOLD_PATH)
            resp = HttpResponse(content, content_type="application/pdf")
            ext = "pdf"
        else:
            raise ValidationError("format: pdf ё docx")
        from urllib.parse import quote

        resp["Content-Disposition"] = f"attachment; filename*=UTF-8''{quote(safe)}.{ext}"
        return resp
