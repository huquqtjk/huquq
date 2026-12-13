export type Role =
  | "super_admin" | "faculty_admin" | "dean" | "vice_dean" | "head_of_department"
  | "teacher" | "librarian" | "student" | "guest";

export type Origin = "official" | "verified" | "pending" | "demo";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  middle_name: string;
  full_name: string;
  role: Role;
  phone: string;
  preferred_language: "tg" | "ru" | "en";
  totp_enabled: boolean;
  student: { id: number; student_number: string; group: number | null; group_code: string | null; course: number | null; is_verified: boolean } | null;
  teacher_id: number | null;
}

export interface Sourced { origin: Origin; source_title?: string; source_url?: string; verified_at?: string | null }

export interface Department extends Sourced {
  id: number; name: string; name_ru: string; name_en: string; slug: string; head: number | null; head_name: string | null;
  founded_year: number | null; research_area: string; description: string; programs: string; room: string; phone: string;
  email: string; teacher_count?: number;
}

export interface TeacherBrief { id: number; display_name: string; short_name: string; academic_degree: string; academic_title: string; position: string; title_hint: string; photo: string | null; department: number | null; department_name: string | null; origin: Origin }

export interface Teacher extends TeacherBrief, Sourced {
  full_name: string; aliases: string[]; biography: string; research_areas: string; email: string; phone: string; is_active: boolean;
  subjects: { id: number; name: string; slug: string }[];
}

export interface ScheduleEntry {
  id: number; group: number; group_code: string; course_number: number; weekday: number; weekday_label: string;
  start_time: string; end_time: string; room: number | null; room_code: string | null; subject: number; subject_name: string;
  subject_slug: string; subject_label: string; teachers_info: TeacherBrief[]; teacher_text: string;
  week_parity: "all" | "numerator" | "denominator"; lesson_type: string;
}

export interface SubjectListItem { id: number; name: string; name_ru: string; name_en: string; slug: string; department: number | null; department_name: string | null; courses: number[]; is_catalog_only: boolean; origin: Origin }

export interface Book extends Sourced {
  id: number; title: string; authors: string; category: string; category_label: string; year: number | null; publisher: string;
  city: string; language: string; department: number | null; department_name: string | null; subjects: number[]; pages: number | null;
  isbn: string; description: string; cover: string | null; license: string; allow_download: boolean; is_published: boolean;
  text_extracted: boolean; has_file: boolean; can_download: boolean; my_progress: { last_page: number; finished: boolean } | null;
}

export interface Audio extends Sourced {
  id: number; title: string; kind: string; kind_label: string; status: "planned" | "draft" | "published"; subject: number | null;
  subject_name: string | null; speaker: string; language: string; description: string; duration_seconds: number | null;
  transcript: { start: number; end: number; text: string }[]; allow_download: boolean; has_file: boolean;
  my_progress: { position_seconds: number; playback_rate: number; is_favorite: boolean } | null;
}

export interface Legislation extends Sourced {
  id: number; title: string; short_title: string; kind: string; kind_label: string; branch: string; number: string;
  adopted_on: string | null; effective_on: string | null; status: string; status_label: string; repealed_on: string | null;
  issuing_body: string; official_publication: string; text_revision_date: string | null; is_text_loaded: boolean;
  article_count: number; has_pdf: boolean;
}

export interface LegalArticle { id: number; legislation: number; legislation_title: string; legislation_short: string; number: string; title: string; part: string; chapter: string; text: string; is_repealed: boolean; revision_date: string | null; revision_count: number }

export interface Lesson { id: number; date: string; subject: number; subject_name: string; title: string; goal: string; body: string; teacher_name: string | null; book: number | null; book_title: string | null; book_pages: string; homework: string; test: number | null; test_title: string | null; due_at: string | null; completed: boolean }

export interface TodayData {
  date: string; group: string | null; parity: string | null; message?: string;
  items: { entry: ScheduleEntry; lesson: Lesson | null }[];
  upcoming_assignments?: { id: number; title: string; subject_name: string; due_at: string | null; my_submission: { status: string } | null }[];
}

export interface Notification { id: number; kind: string; title: string; body: string; link: string; is_read: boolean; created_at: string }
