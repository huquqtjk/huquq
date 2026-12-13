from rest_framework import serializers

from apps.faculty.serializers import TeacherBriefSerializer

from .models import (AcademicCalendarEvent, Assignment, Certificate, Course, ElectiveCourse, GlossaryTerm, Lesson,
                     QAEntry, Room, ScheduleChange, ScheduleEntry, ScheduleNote, Semester, Student, StudyGroup, Subject,
                     SubjectOffering, Submission, Topic)

SOURCE_FIELDS = ["origin", "source_title", "source_url", "verified_at"]


class CourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = ["id", "number", "title", "description", "learning_outcomes"]


class SemesterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semester
        fields = ["id", "academic_year", "number", "start_date", "end_date", "numerator_week_start", "is_current",
                  "timetable_source", "approved_by"]


class StudyGroupSerializer(serializers.ModelSerializer):
    course_number = serializers.IntegerField(source="course.number", read_only=True)
    student_count = serializers.IntegerField(source="students.count", read_only=True)

    class Meta:
        model = StudyGroup
        fields = ["id", "code", "course", "course_number", "specialty", "specialty_code", "letters", "language",
                  "shift", "student_count"]


class RoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Room
        fields = ["id", "code", "building", "capacity"]


class SubjectListSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    courses = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ["id", "name", "name_ru", "name_en", "slug", "department", "department_name", "courses",
                  "is_catalog_only", "origin"]

    def get_courses(self, obj):
        return sorted({o.course.number for o in obj.offerings.all()})


class TopicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Topic
        fields = ["id", "subject", "kind", "order", "title", "goal", "summary", "content", "key_concepts", "examples",
                  "law_references_text", "law_articles", "control_questions", "practical_task",
                  "recommended_literature", "author", "teacher", "is_published"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class TopicBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Topic
        fields = ["id", "kind", "order", "title", "summary", "is_published"]


class GlossaryTermSerializer(serializers.ModelSerializer):
    class Meta:
        model = GlossaryTerm
        fields = ["id", "subject", "term", "term_ru", "term_en", "definition"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class QAEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = QAEntry
        fields = ["id", "subject", "question", "answer", "order"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]


class SubjectOfferingSerializer(serializers.ModelSerializer):
    teachers = TeacherBriefSerializer(many=True, read_only=True)
    course_number = serializers.IntegerField(source="course.number", read_only=True)
    semester_label = serializers.CharField(source="semester.__str__", read_only=True)

    class Meta:
        model = SubjectOffering
        fields = ["id", "subject", "course", "course_number", "semester", "semester_label", "teachers", "languages",
                  "hours_lecture", "hours_seminar", "hours_independent", "control_form", "source"]


class SubjectDetailSerializer(serializers.ModelSerializer):
    """Саҳифаи мустақили фан — сохтори ҳатмии 18 бахш."""

    department_name = serializers.CharField(source="department.name", default=None, read_only=True)
    offerings = SubjectOfferingSerializer(many=True, read_only=True)
    topics = serializers.SerializerMethodField()
    glossary = GlossaryTermSerializer(many=True, read_only=True)
    qa = QAEntrySerializer(many=True, read_only=True)
    main_book_info = serializers.SerializerMethodField()
    additional_books_info = serializers.SerializerMethodField()
    tests = serializers.SerializerMethodField()
    cases = serializers.SerializerMethodField()
    assignments = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ["id", "name", "name_ru", "name_en", "slug", "department", "department_name", "goals",
                  "expected_outcomes", "syllabus", "syllabus_file", "main_book", "main_book_info", "additional_books",
                  "additional_books_info", "scientific_sources", "final_exam_info", "credits", "hours_total",
                  "is_catalog_only", "offerings", "topics", "glossary", "qa", "tests", "cases",
                  "assignments"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]

    def _staff(self):
        from apps.core import roles as R

        req = self.context.get("request")
        return bool(req and R.has_role(req.user, R.CONTENT_STAFF))

    def get_topics(self, obj):
        qs = obj.topics.all() if self._staff() else obj.topics.filter(is_published=True)
        return TopicBriefSerializer(qs, many=True).data

    def _book(self, b):
        return {"id": b.id, "title": b.title, "authors": b.authors, "year": b.year, "has_file": bool(b.file)}

    def get_main_book_info(self, obj):
        return self._book(obj.main_book) if obj.main_book else None

    def get_additional_books_info(self, obj):
        return [self._book(b) for b in obj.additional_books.all()]

    def get_tests(self, obj):
        qs = obj.tests.all() if self._staff() else obj.tests.filter(is_published=True)
        return list(qs.values("id", "title", "time_limit_minutes"))

    def get_cases(self, obj):
        return list(obj.cases.filter(is_published=True).values("id", "title", "difficulty"))

    def get_assignments(self, obj):
        return list(obj.assignments.filter(is_published=True).values("id", "title", "kind", "due_at")[:30])


class SubjectWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ["id", "name", "name_ru", "name_en", "slug", "department", "goals", "expected_outcomes", "syllabus",
                  "syllabus_file", "main_book", "additional_books", "scientific_sources", "final_exam_info", "credits",
                  "hours_total", "is_catalog_only"] + SOURCE_FIELDS
        read_only_fields = ["verified_at"]
        extra_kwargs = {"slug": {"required": False}}


class ScheduleEntrySerializer(serializers.ModelSerializer):
    group_code = serializers.CharField(source="group.code", read_only=True)
    course_number = serializers.IntegerField(source="group.course.number", read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    subject_slug = serializers.CharField(source="subject.slug", read_only=True)
    room_code = serializers.CharField(source="room.code", default=None, read_only=True)
    teachers_info = TeacherBriefSerializer(source="teachers", many=True, read_only=True)
    weekday_label = serializers.CharField(source="get_weekday_display", read_only=True)

    class Meta:
        model = ScheduleEntry
        fields = ["id", "semester", "group", "group_code", "course_number", "weekday", "weekday_label", "start_time",
                  "end_time", "room", "room_code", "subject", "subject_name", "subject_slug", "subject_label",
                  "teachers", "teachers_info", "teacher_text", "week_parity", "lesson_type"]


class ElectiveCourseSerializer(serializers.ModelSerializer):
    room_code = serializers.CharField(source="room.code", default=None, read_only=True)
    course_number = serializers.IntegerField(source="course.number", read_only=True)
    teachers_info = TeacherBriefSerializer(source="teachers", many=True, read_only=True)
    enrolled = serializers.SerializerMethodField()

    class Meta:
        model = ElectiveCourse
        fields = ["id", "semester", "course", "course_number", "title", "weekday", "start_time", "end_time", "room",
                  "room_code", "teachers", "teachers_info", "teacher_text", "enrolled"]

    def get_enrolled(self, obj):
        req = self.context.get("request")
        st = getattr(getattr(req, "user", None), "student_profile", None) if req else None
        return bool(st and obj.enrolled_students.filter(pk=st.pk).exists())


class ScheduleNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ScheduleNote
        fields = ["id", "semester", "courses", "weekday", "text"]


class ScheduleChangeSerializer(serializers.ModelSerializer):
    group_code = serializers.CharField(source="group.code", read_only=True)
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = ScheduleChange
        fields = ["id", "entry", "group", "group_code", "date", "kind", "kind_label", "new_room", "new_start_time",
                  "new_end_time", "substitute_teacher", "subject", "reason", "created_at"]


class CalendarEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = AcademicCalendarEvent
        fields = ["id", "semester", "title", "kind", "start_date", "end_date", "courses", "description"]


class LessonSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    teacher_name = serializers.CharField(source="teacher.display_name", default=None, read_only=True)
    book_title = serializers.CharField(source="book.title", default=None, read_only=True)
    test_title = serializers.CharField(source="test.title", default=None, read_only=True)
    completed = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = ["id", "date", "group", "course", "subject", "subject_name", "topic", "schedule_entry", "teacher",
                  "teacher_name", "title", "goal", "body", "book", "book_title", "book_pages", "homework", "test",
                  "test_title", "due_at", "is_published", "completed"]

    def get_completed(self, obj):
        req = self.context.get("request")
        st = getattr(getattr(req, "user", None), "student_profile", None) if req else None
        return bool(st and obj.completions.filter(student=st).exists())


class AssignmentSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    my_submission = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = ["id", "subject", "subject_name", "topic", "group", "course", "kind", "title", "description",
                  "attachment", "due_at", "max_score", "is_published", "created_at", "my_submission"]

    def get_my_submission(self, obj):
        req = self.context.get("request")
        st = getattr(getattr(req, "user", None), "student_profile", None) if req else None
        if not st:
            return None
        sub = obj.submissions.filter(student=st).first()
        return {"id": sub.id, "status": sub.status, "score": sub.score, "feedback": sub.feedback} if sub else None


class SubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.user.full_name", read_only=True)
    assignment_title = serializers.CharField(source="assignment.title", read_only=True)

    class Meta:
        model = Submission
        fields = ["id", "assignment", "assignment_title", "student", "student_name", "text", "file", "status", "score",
                  "feedback", "graded_at", "created_at", "updated_at"]
        read_only_fields = ["student", "status", "score", "feedback", "graded_at"]
        validators = []  # такрор дар perform_create санҷида мешавад (ҷавоби такрорӣ навсозӣ мешавад)


class GradeSubmissionSerializer(serializers.Serializer):
    score = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0)
    feedback = serializers.CharField(required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=Submission.Status.choices, default=Submission.Status.GRADED)


class StudentSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    group_code = serializers.CharField(source="group.code", default=None, read_only=True)

    class Meta:
        model = Student
        fields = ["id", "user", "full_name", "email", "student_number", "group", "group_code", "specialty",
                  "enrollment_year", "is_verified", "achievements"]


class CertificateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certificate
        fields = ["id", "user", "title", "kind", "issued_on", "issuer", "code", "file"]
        read_only_fields = ["code"]
