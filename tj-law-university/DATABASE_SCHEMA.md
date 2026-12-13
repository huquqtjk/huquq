# Сохтори пойгоҳи додаҳо (PostgreSQL)

Ҳамаи ҷадвалҳо бо Django ORM сохта мешаванд (`python manage.py makemigrations && migrate`). Ин рӯйхат бевосита аз
`backend/apps/*/models.py` тавлид шудааст. Аломатҳо: `→` — калиди хориҷӣ (ForeignKey), `1:1` — OneToOne, `M2M` — ManyToMany
(ҷадвали пайвасткунандаи худкор).

## Муносибатҳои асосӣ

```
faculties ─┬─< departments ─┬─< teachers >─(M2M)─ schedules >─ subjects
           │                └─< subjects ─┬─< topics ─(M2M)─ legal_articles >─ legislation
           ├─< leadership_positions        ├─< subject_offerings >─ courses, semesters
           ├─< specialties                 ├─< lessons (дарси рӯз) >─ study_groups, books, tests
           ├─< news, events, partnerships  ├─< assignments ─< submissions >─ students
           └─< faculty_pages               └─< tests ─< questions ─< answers
users ─1:1─ students >─ study_groups >─ courses       exams >─(M2M)─ study_groups, questions
users ─1:1─ teachers                                   exam_results ─< exam_answers >─ questions
books ─< book_pages, reading_progress, bookmarks, book_notes;   audio_books ─< audio_progress, audio_markers
language_courses ─< language_levels ─< language_lessons ─< vocabulary, grammar_rules, language_progress
legal_cases ─< case_solutions;  simulator_scenarios ─< simulator_attempts;  document_templates ─< documents
users ─< notifications, audit_logs, certificates, study_sessions, ai_conversations ─< ai_messages
```

## Принсипҳо

- **Манбаи маълумот:** ҷадвалҳои дорои `origin`, `source_title`, `source_url`, `verified_by`, `verified_at` нишон медиҳанд, ки
  маълумот аз куҷост (`official`, `verified`, `pending`, `demo`). Маълумоти DEMO аз маълумоти воқеӣ ҷудо аст ва бо фармони
  `demo_data --remove` пурра нест карда мешавад.
- **Ҷадвали дарсӣ:** `schedules` (рӯз 0–6, вақт, аудитория, `week_parity`: all/numerator/denominator), `elective_courses`
  (курсҳои махсус), `schedule_notes` (тайёрии ҳарбӣ, тарбияи ҷисмонӣ), `schedule_changes` (бо огоҳинома).
- **Қонунгузорӣ:** `legislation` (санад) → `legal_articles` (модда, `sort_key` барои «3(1)»), `legislation_amendments`,
  `legal_article_revisions` (матни пешинаи модда бо `valid_from/valid_to`). `text_folded` — матни мутобиқ барои ҷустуҷӯ (ҳ=х, қ=к, …).
- **Имтиҳон:** `exam_results` — як кӯшиш (тартиби саволҳо ва вариантҳо, мӯҳлат, хол, фоиз, баҳо); `exam_answers` — ҷавоби ҳар савол.
  Калидҳо (`answers.is_correct`, `questions.model_answer`) танҳо ба омӯзгорон дода мешаванд.
- **Файлҳо:** дар ҷадвал танҳо роҳи файл (номи тасодуфии UUID); худи файлҳо дар `MEDIA_ROOT` ва танҳо тавассути API дода мешаванд.
- **Маҳдудиятҳо:** `students.student_number` — ягона (агар холӣ набошад); `submissions (assignment, student)`, `case_solutions (case, user)`,
  `reading_progress (user, book)`, `legal_articles (legislation, number)` — ягона.

## Ҷадвалҳо

| Ҷадвал | Модел | Майдонҳо |
|---|---|---|
| `audit_logs` | core.AuditLog | id, user → users, action, method, path, status_code, object_type, object_id, details, ip_address, user_agent, created_at |
| `notifications` | core.Notification | id, created_at, updated_at, recipient → users, kind, title, body, link, is_read, send_at |
| `site_settings` | core.SiteSetting | id, created_at, updated_at, key, value, is_public |
| `users` | accounts.User | id, username, password, first_name, last_name, is_active, is_staff, is_superuser, last_login, date_joined, email, middle_name, role, phone, preferred_language, avatar, totp_secret, totp_enabled, failed_login_attempts, locked_until, password_changed_at |
| `faculties` | faculty.Faculty | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, name, name_ru, name_en, university, founded_year, address, phone, email, website, logo |
| `faculty_pages` | faculty.FacultyPage | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, faculty → Faculty, section, slug, title, title_ru, title_en, body, body_ru, body_en, order, is_published |
| `departments` | faculty.Department | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, faculty → Faculty, name, name_ru, name_en, slug, head → Teacher, founded_year, research_area, description, programs, room, phone, email, order |
| `teachers` | faculty.Teacher | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, user 1:1 users, full_name, short_name, aliases, photo, academic_degree, academic_title, position, title_hint, department → Department, biography, research_areas, email, phone, is_active |
| `leadership_positions` | faculty.LeadershipPosition | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, faculty → Faculty, category, title, person_name, teacher → Teacher, reception_hours, room, phone, email, order |
| `specialties` | faculty.Specialty | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, faculty → Faculty, code, name, name_ru, name_en, level, study_form, duration_years, description, curriculum_file |
| `news` | faculty.News | id, created_at, updated_at, faculty → Faculty, department → Department, title, summary, body, language, image, is_published, published_at, author → users |
| `events` | faculty.Event | id, created_at, updated_at, faculty → Faculty, department → Department, kind, title, description, starts_at, ends_at, location, registration_url, materials_url, is_published |
| `partnerships` | faculty.Partnership | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, faculty → Faculty, partner, country, agreement, signed_on, description, website |
| `courses` | academics.Course | id, created_at, updated_at, number, title, description, learning_outcomes |
| `semesters` | academics.Semester | id, created_at, updated_at, academic_year, number, start_date, end_date, numerator_week_start, is_current, timetable_source, approved_by |
| `study_groups` | academics.StudyGroup | id, created_at, updated_at, code, course → Course, specialty → faculty.Specialty, specialty_code, letters, language, shift |
| `subjects` | academics.Subject | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, name, name_ru, name_en, slug, department → faculty.Department, goals, expected_outcomes, syllabus, syllabus_file, main_book → library.Book, additional_books M2M library.Book, scientific_sources, final_exam_info, credits, hours_total, is_catalog_only |
| `subject_offerings` | academics.SubjectOffering | id, created_at, updated_at, subject → Subject, course → Course, semester → Semester, teachers M2M faculty.Teacher, languages, hours_lecture, hours_seminar, hours_independent, control_form, source |
| `topics` | academics.Topic | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, subject → Subject, kind, order, title, goal, summary, content, key_concepts, examples, law_references_text, law_articles M2M legislation.LegalArticle, control_questions, practical_task, recommended_literature, author, teacher → faculty.Teacher, is_published |
| `glossary_terms` | academics.GlossaryTerm | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, subject → Subject, term, term_ru, term_en, definition |
| `subject_qa` | academics.QAEntry | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, subject → Subject, question, answer, order |
| `students` | academics.Student | id, created_at, updated_at, user 1:1 users, student_number, group → StudyGroup, specialty → faculty.Specialty, enrollment_year, is_verified, achievements |
| `rooms` | academics.Room | id, created_at, updated_at, code, building, capacity |
| `schedules` | academics.ScheduleEntry | id, created_at, updated_at, semester → Semester, group → StudyGroup, weekday, start_time, end_time, room → Room, subject → Subject, subject_label, teachers M2M faculty.Teacher, teacher_text, week_parity, lesson_type |
| `elective_courses` | academics.ElectiveCourse | id, created_at, updated_at, semester → Semester, course → Course, title, weekday, start_time, end_time, room → Room, teachers M2M faculty.Teacher, teacher_text, enrolled_students M2M Student |
| `schedule_notes` | academics.ScheduleNote | id, created_at, updated_at, semester → Semester, courses, weekday, text |
| `schedule_changes` | academics.ScheduleChange | id, created_at, updated_at, entry → ScheduleEntry, group → StudyGroup, date, kind, new_room → Room, new_start_time, new_end_time, substitute_teacher → faculty.Teacher, subject → Subject, reason, created_by → users |
| `academic_calendar` | academics.AcademicCalendarEvent | id, created_at, updated_at, semester → Semester, title, kind, start_date, end_date, courses, description |
| `lessons` | academics.Lesson | id, created_at, updated_at, date, group → StudyGroup, course → Course, subject → Subject, topic → Topic, schedule_entry → ScheduleEntry, teacher → faculty.Teacher, title, goal, body, book → library.Book, book_pages, homework, test → assessments.Test, due_at, is_published, created_by → users |
| `lesson_completions` | academics.LessonCompletion | id, created_at, updated_at, lesson → Lesson, student → Student, completed_at |
| `assignments` | academics.Assignment | id, created_at, updated_at, subject → Subject, topic → Topic, group → StudyGroup, course → Course, kind, title, description, attachment, due_at, max_score, is_published, created_by → users |
| `submissions` | academics.Submission | id, created_at, updated_at, assignment → Assignment, student → Student, text, file, status, score, feedback, graded_by → users, graded_at |
| `certificates` | academics.Certificate | id, created_at, updated_at, user → users, title, kind, issued_on, issuer, code, file |
| `study_sessions` | academics.StudySession | id, user → users, date, activity, object_ref, seconds |
| `books` | library.Book | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, authors, author_teachers M2M faculty.Teacher, category, year, publisher, city, language, department → faculty.Department, subjects M2M academics.Subject, pages, isbn, description, cover, file, license, permission_note, allow_download, is_published, text_extracted, uploaded_by → users |
| `book_pages` | library.BookPage | id, book → Book, number, text, text_folded |
| `reading_progress` | library.ReadingProgress | id, created_at, updated_at, user → users, book → Book, last_page, total_seconds, finished |
| `bookmarks` | library.Bookmark | id, created_at, updated_at, user → users, book → Book, page, label |
| `book_notes` | library.BookNote | id, created_at, updated_at, user → users, book → Book, page, quote, note |
| `audio_books` | library.AudioBook | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, kind, status, subject → academics.Subject, language_course → languages.LanguageCourse, legal_article → legislation.LegalArticle, speaker, language, description, file, duration_seconds, transcript, license, allow_download, recorded_by → users |
| `audio_progress` | library.AudioProgress | id, created_at, updated_at, user → users, audio → AudioBook, position_seconds, playback_rate, is_favorite, listened_seconds |
| `audio_markers` | library.AudioMarker | id, created_at, updated_at, user → users, audio → AudioBook, position_seconds, label |
| `videos` | library.Video | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, subject → academics.Subject, description, file, subtitles, duration_seconds, speaker, license, is_published |
| `legislation` | legislation.Legislation | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, short_title, title_ru, kind, branch, number, adopted_on, effective_on, status, repealed_on, replaced_by → self, issuing_body, official_publication, language, pdf, full_text, text_revision_date, is_text_loaded, order |
| `legal_articles` | legislation.LegalArticle | id, created_at, updated_at, legislation → Legislation, number, sort_key, title, part, chapter, text, text_folded, is_repealed, revision_date |
| `legislation_amendments` | legislation.Amendment | id, created_at, updated_at, legislation → Legislation, amending_act, act_number, act_date, effective_on, affected_articles, description |
| `legal_article_revisions` | legislation.ArticleRevision | id, created_at, updated_at, article → LegalArticle, amendment → Amendment, text, valid_from, valid_to |
| `legal_cases` | practice.LegalCase | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, branch, difficulty, subject → academics.Subject, facts, tasks, analysis_steps, model_answer, legal_commentary, article_refs_text, articles M2M legislation.LegalArticle, author, is_published |
| `case_solutions` | practice.CaseSolution | id, created_at, updated_at, case → LegalCase, user → users, answers, conclusion, submitted, score, feedback, reviewed_by → users |
| `simulator_scenarios` | practice.SimulatorScenario | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, body, module, title, description, difficulty, steps, order, is_published |
| `simulator_attempts` | practice.SimulatorAttempt | id, created_at, updated_at, scenario → SimulatorScenario, user → users, answers, score_percent, completed |
| `document_templates` | practice.DocumentTemplate | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, category, title, description, body, fields, guidance, is_published |
| `documents` | practice.GeneratedDocument | id, created_at, updated_at, user → users, template → DocumentTemplate, title, data, rendered_text |
| `language_courses` | languages.LanguageCourse | id, created_at, updated_at, code, title, native_title, description, is_rtl, order |
| `language_levels` | languages.LanguageLevel | id, created_at, updated_at, course → LanguageCourse, code, title, description, order |
| `language_lessons` | languages.LanguageLesson | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, level → LanguageLevel, order, title, status, grammar_rule, explanation, examples, pronunciation, reading_text, reading_translation, writing_exercise, writing_answer, speaking_exercise, quiz, audio, is_final_exam |
| `vocabulary` | languages.Vocabulary | id, created_at, updated_at, lesson → LanguageLesson, word, transcription, translation_tg, example, example_tg, audio, order |
| `grammar_rules` | languages.GrammarRule | id, created_at, updated_at, course → LanguageCourse, lesson → LanguageLesson, title, rule, examples |
| `language_progress` | languages.LanguageProgress | id, created_at, updated_at, user → users, lesson → LanguageLesson, best_score, attempts, completed |
| `tests` | assessments.Test | id, created_at, updated_at, title, subject → academics.Subject, topic → academics.Topic, description, time_limit_minutes, shuffle_questions, shuffle_answers, attempts_allowed, pass_percent, show_answers_after, is_published, created_by → users |
| `questions` | assessments.Question | id, created_at, updated_at, test → Test, subject → academics.Subject, topic → academics.Topic, kind, text, explanation, model_answer, points, difficulty, order |
| `answers` | assessments.Answer | id, question → Question, text, is_correct, order |
| `exams` | assessments.Exam | id, created_at, updated_at, title, subject → academics.Subject, kind, groups M2M academics.StudyGroup, semester → academics.Semester, questions M2M Question, question_count, duration_minutes, starts_at, ends_at, max_attempts, pass_percent, show_results_immediately, show_correct_answers, room, is_published, created_by → users |
| `exam_results` | assessments.ExamResult | id, created_at, updated_at, user → users, exam → Exam, test → Test, question_ids, answer_orders, started_at, deadline_at, submitted_at, status, score, max_score, percent, grade_letter, grade_points, passed, feedback, graded_by → users |
| `exam_answers` | assessments.ExamAnswer | id, created_at, updated_at, result → ExamResult, question → Question, selected, text_answer, is_correct, points_awarded, reviewer_comment |
| `exam_ticket_sets` | assessments.TicketSet | id, created_at, updated_at, title, subject → academics.Subject, exam → Exam, tickets_count, questions_per_ticket, include_practical, seed, tickets, created_by → users |
| `grade_scale` | assessments.GradeScale | id, created_at, updated_at, letter, min_percent, points, label |
| `research_publications` | research_career.ResearchPublication | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, kind, authors, author_teachers M2M faculty.Teacher, author_users M2M users, department → faculty.Department, year, venue, url, doi, abstract, keywords, language, file, is_published |
| `research_projects` | research_career.ResearchProject | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, title, department → faculty.Department, lead → faculty.Teacher, members, status, start_year, end_year, description, funding |
| `research_competitions` | research_career.Competition | id, created_at, updated_at, kind, title, organizer, deadline, description, url, is_published |
| `career_tracks` | research_career.CareerTrack | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, profession, title, overview, duties, skills, path, legal_basis_note, related_subjects M2M academics.Subject, order |
| `career_guides` | research_career.CareerGuide | id, created_at, updated_at, origin, source_title, source_url, verified_by → users, verified_at, topic, title, body, order |
| `career_opportunities` | research_career.Opportunity | id, created_at, updated_at, kind, title, organization, location, description, requirements, deadline, contact, url, is_published, posted_by → users |
| `ai_conversations` | ai.AIConversation | id, user → users, title, created_at |
| `ai_messages` | ai.AIMessage | id, conversation → AIConversation, role, task, content, sources, grounded, created_at |
