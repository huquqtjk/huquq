/* Сервери дохилии версияи мустақил (бе интернет).
 *
 * Ҳамон суроғаҳо ва ҳамон шакли ҷавобҳоеро медиҳад, ки API-и Django (backend/apps/*) медиҳад, то экранҳои
 * frontend/src бе тағйир кор кунанд. Маълумоти умумӣ (факултет, кафедраҳо, ҷадвали расмӣ, феҳристи қонунҳо,
 * маводи таълимӣ) аз build/data.json меояд — ҳамон манбаъҳое, ки seed_initial_data истифода мебарад.
 * Маълумоти шахсӣ (профил, пешрафт, ҳалли масъалаҳо, ҳуҷҷатҳо) танҳо дар localStorage-и ҳамин дастгоҳ аст.
 */
import RAW from "../build/data.json";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;
const D: Json = RAW;

// ---------------------------------------------------------------- нигоҳдорӣ
const KEY = "tjlaw.local.v1";
type LocalUser = {
  id: number; username: string; email: string; first_name: string; last_name: string; middle_name: string; phone: string;
  preferred_language: "tg" | "ru" | "en"; date_joined: string; last_login: string | null;
  pw: { salt: string; hash: string; iter: number }; failed: number; locked_until: number;
  student: { id: number; student_number: string; group: number | null; is_verified: boolean };
};
type Store = {
  seq: number;
  users: LocalUser[];
  sessions: Record<string, { user: number; exp: number }>;
  notifications: { id: number; user: number; kind: string; title: string; body: string; link: string; is_read: boolean; created_at: string }[];
  caseSolutions: { id: number; case: number; user: number; answers: Record<string, string>; conclusion: string; submitted: boolean; updated_at: string }[];
  simAttempts: { id: number; scenario: number; user: number; answers: Json; score_percent: string | null; created_at: string }[];
  documents: { id: number; user: number; template: number; title: string; data: Record<string, string>; rendered_text: string; created_at: string; updated_at: string }[];
  langProgress: { id: number; user: number; lesson: number; best_score: number; attempts: number; completed: boolean; updated_at: string }[];
  electives: { user: number; elective: number }[];
  studySessions: { user: number; date: string; seconds: number }[];
  conversations: { id: number; user: number; title: string; created_at: string }[];
};
const EMPTY: Store = { seq: 1, users: [], sessions: {}, notifications: [], caseSolutions: [], simAttempts: [], documents: [],
  langProgress: [], electives: [], studySessions: [], conversations: [] };

function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s ? { ...EMPTY, ...s } : JSON.parse(JSON.stringify(EMPTY));
  } catch { return JSON.parse(JSON.stringify(EMPTY)); }
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ҷой дар дастгоҳ тамом шуд — кор дар хотира идома меёбад */ }
}
const nextId = () => { S.seq += 1; return S.seq; };
const now = () => new Date().toISOString();

// ---------------------------------------------------------------- ёрирасонҳо
class HttpError extends Error {
  constructor(public status: number, public data: Json) { super(typeof data?.detail === "string" ? data.detail : String(status)); }
}
const fail = (status: number, detail: string, errors?: Json): never => {
  throw new HttpError(status, errors ? { detail, errors } : { detail });
};
const invalid = (errors: Json) => fail(400, "Маълумоти воридшуда нодуруст аст.", errors);
const notFound = (): never => fail(404, "Ёфт нашуд.");


type Req = { method: string; path: string; q: URLSearchParams; body: Json; form: FormData | null; user: LocalUser | null };

function page<T>(req: Req, items: T[]) {
  const size = Math.min(Math.max(parseInt(req.q.get("page_size") || "20", 10) || 20, 1), 200);
  const n = Math.max(parseInt(req.q.get("page") || "1", 10) || 1, 1);
  const pages = Math.max(Math.ceil(items.length / size), 1);
  if (n > pages) fail(404, "Саҳифа нодуруст аст.");
  const link = (p: number) => { const q = new URLSearchParams(req.q); q.set("page", String(p)); return `${req.path}?${q}`; };
  return { count: items.length, next: n < pages ? link(n + 1) : null, previous: n > 1 ? link(n - 1) : null,
    results: items.slice((n - 1) * size, n * size) };
}

/** Мисли DRF SearchFilter: ҳар калима бояд дар яке аз майдонҳо бошад. */
function search<T>(items: T[], term: string | null, fields: string[]): T[] {
  const words = (term || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((it: Json) => words.every((w) => fields.some((f) => String(it[f] ?? "").toLowerCase().includes(w))));
}

/** Мисли DjangoFilterBackend: баробарии майдонҳо. */
function filter<T>(items: T[], q: URLSearchParams, fields: string[]): T[] {
  return items.filter((it: Json) => fields.every((f) => {
    const v = q.get(f);
    if (v === null || v === "") return true;
    const x = it[f];
    if (Array.isArray(x)) return x.map(String).includes(v);
    if (typeof x === "boolean") return String(x) === (v === "1" ? "true" : v === "0" ? "false" : v.toLowerCase());
    return String(x ?? "") === v;
  }));
}

const byName = (a: Json, b: Json) => String(a.name).localeCompare(String(b.name), "ru");
const need = (req: Req): LocalUser => req.user ?? fail(401, "Маълумоти воридшавӣ пешниҳод нашудааст.");
const strip = (o: Json, keys: string[]): Json => { const c = { ...o }; for (const k of keys) delete c[k]; return c; };

// ---------------------------------------------------------------- маълумоти умумӣ (индексҳо)
const groupById = new Map<number, Json>(D.groups.map((g: Json) => [g.id, g]));
const groupByCode = new Map<string, Json>(D.groups.map((g: Json) => [g.code, g]));
const roomById = new Map<number, Json>(D.rooms.map((r: Json) => [r.id, r]));
const teacherById = new Map<number, Json>(D.teachers.map((t: Json) => [t.id, t]));
const subjectById = new Map<number, Json>(D.subjects.map((s: Json) => [s.id, s]));
const subjectBySlug = new Map<string, Json>(D.subjects.map((s: Json) => [s.slug, s]));
const deptById = new Map<number, Json>(D.departments.map((d: Json) => [d.id, d]));
const levelById = new Map<number, Json>(D.lang_levels.map((l: Json) => [l.id, l]));
const lcourseById = new Map<number, Json>(D.lang_courses.map((c: Json) => [c.id, c]));
const teacherSubjects = new Map<number, Set<number>>();
for (const e of D.schedule) for (const t of e.teachers) {
  if (!teacherSubjects.has(t)) teacherSubjects.set(t, new Set());
  teacherSubjects.get(t)!.add(e.subject);
}

// ---------------------------------------------------------------- сериализаторҳо (мисли backend/apps/*/serializers.py)
const deptName = (id: number | null) => (id ? deptById.get(id)?.name ?? null : null);
const teacherBrief = (t: Json) => ({ id: t.id, display_name: t.full_name || t.short_name, short_name: t.short_name,
  academic_degree: t.academic_degree, academic_title: t.academic_title, position: t.position, title_hint: t.title_hint,
  photo: t.photo, department: t.department, department_name: deptName(t.department), origin: t.origin });
const teacherFull = (t: Json) => ({ ...t, display_name: t.full_name || t.short_name, department_name: deptName(t.department),
  subjects: [...(teacherSubjects.get(t.id) ?? [])].map((id) => subjectById.get(id)).sort(byName)
    .map((s: Json) => ({ id: s.id, name: s.name, slug: s.slug })) });
const department = (d: Json) => ({ ...d, teacher_count: D.teachers.filter((t: Json) => t.department === d.id).length });

function entry(e: Json) {
  const g = groupById.get(e.group)!;
  const s = subjectById.get(e.subject)!;
  return { ...e, group_code: g.code, course_number: g.course_number, weekday_label: D.meta.weekdays[e.weekday],
    room_code: e.room ? roomById.get(e.room)?.code ?? null : null, subject_name: s.name, subject_slug: s.slug,
    teachers_info: e.teachers.map((id: number) => teacherBrief(teacherById.get(id))) };
}
const sortEntries = (list: Json[]) => [...list].sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time)
  || groupById.get(a.group).code.localeCompare(groupById.get(b.group).code));

const subjectCourses = (s: Json) => [...new Set<number>(s.offerings.map((o: Json) => o.course_number))].sort();
const subjectList = (s: Json) => ({ id: s.id, name: s.name, name_ru: s.name_ru, name_en: s.name_en, slug: s.slug,
  department: s.department, department_name: deptName(s.department), courses: subjectCourses(s),
  is_catalog_only: s.is_catalog_only, origin: s.origin });
const subjectDetail = (s: Json) => ({
  ...strip(s, []), department_name: deptName(s.department),
  offerings: s.offerings.map((o: Json) => ({ ...o, teachers: o.teachers.map((id: number) => teacherBrief(teacherById.get(id))) })),
  topics: [], glossary: [], qa: [], main_book_info: null, additional_books_info: [], tests: [], assignments: [],
  cases: D.cases.filter((c: Json) => c.subject === s.id).map((c: Json) => ({ id: c.id, title: c.title, difficulty: c.difficulty })),
});

function elective(e: Json, user: LocalUser | null) {
  return { ...e, teachers_info: e.teachers.map((id: number) => teacherBrief(teacherById.get(id))),
    enrolled: !!user && S.electives.some((x) => x.user === user.id && x.elective === e.id) };
}

function userOut(u: LocalUser) {
  const g = u.student.group ? groupById.get(u.student.group) : null;
  return { id: u.id, username: u.username, email: u.email, first_name: u.first_name, last_name: u.last_name,
    middle_name: u.middle_name, full_name: [u.last_name, u.first_name, u.middle_name].filter(Boolean).join(" "),
    role: "student", phone: u.phone, preferred_language: u.preferred_language, avatar: null, totp_enabled: false,
    date_joined: u.date_joined, last_login: u.last_login,
    student: { id: u.student.id, student_number: u.student.student_number, group: u.student.group, group_code: g?.code ?? null,
      course: g?.course_number ?? null, is_verified: u.student.is_verified },
    teacher_id: null };
}

const solutionOf = (caseId: number, user: LocalUser | null) => (user ? S.caseSolutions.find((s) => s.case === caseId && s.user === user.id) : undefined);
function legalCase(c: Json, user: LocalUser | null) {
  const sol = solutionOf(c.id, user);
  const out = { ...c, my_solution: sol ? { id: sol.id, case: sol.case, answers: sol.answers, conclusion: sol.conclusion,
    submitted: sol.submitted, score: null, feedback: "", updated_at: sol.updated_at } : null };
  if (!sol?.submitted) {
    out.model_answer = null;
    out.legal_commentary = null;
    out.analysis_steps = (c.analysis_steps || []).map((s: Json) => ({ key: s.key, label: s.label, hint: s.hint || "" }));
  }
  return out;
}

function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
function scenario(sc: Json) {
  return { ...sc, steps: (sc.steps || []).map((s: Json) => {
    const item = strip(s, ["correct", "explanation", "model_answer"]);
    if (s.type === "order" && Array.isArray(item.options)) {
      const opts = [...item.options];
      const rnd = seeded(`${sc.id}:${s.id}`);
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      item.options = opts.every((o, i) => o === s.options[i]) && opts.length > 1 ? [...opts.slice(1), opts[0]] : opts;
    }
    return item;
  }) };
}

const langDone = (user: LocalUser | null) => new Set(user ? S.langProgress.filter((p) => p.user === user.id && p.completed).map((p) => p.lesson) : []);
const lessonsOfLevel = (levelId: number) => D.lang_lessons.filter((l: Json) => l.level === levelId).sort((a: Json, b: Json) => a.order - b.order);
function langCourse(c: Json) {
  const lessons = D.lang_lessons.filter((l: Json) => levelById.get(l.level).course === c.id);
  return { ...c, lesson_count: lessons.length, published_count: lessons.filter((l: Json) => l.status === "published").length };
}
function langLevel(l: Json, done: Set<number>) {
  return { ...l, lessons: lessonsOfLevel(l.id).map((x: Json) => ({ id: x.id, order: x.order, title: x.title, status: x.status,
    is_final_exam: x.is_final_exam, completed: done.has(x.id) })) };
}
function langLesson(l: Json) {
  const level = levelById.get(l.level);
  const course = lcourseById.get(level.course);
  const ids = D.lang_lessons.filter((x: Json) => x.status === "published" && levelById.get(x.level).course === course.id)
    .sort((a: Json, b: Json) => levelById.get(a.level).order - levelById.get(b.level).order || a.order - b.order).map((x: Json) => x.id);
  const i = ids.indexOf(l.id);
  return { ...l, level_code: level.code, course_code: course.code, is_rtl: course.is_rtl,
    quiz: (l.quiz || []).map((q: Json) => ({ q: q.q, options: q.options || [] })), writing_answer: null,
    prev_id: i > 0 ? ids[i - 1] : null, next_id: i >= 0 && i < ids.length - 1 ? ids[i + 1] : null };
}

const render = (body: string, data: Record<string, string>) =>
  (body || "").replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (_, k) => {
    const v = data?.[k];
    return v === undefined || v === null || String(v).trim() === "" ? "[__________]" : String(v).replace(/\{\{/g, "{ {").trim();
  });
const missingRequired = (fields: Json[], data: Record<string, string>) =>
  (fields || []).filter((f) => f.required && !String(data?.[f.name] ?? "").trim()).map((f) => f.name);
const docOut = (d: Store["documents"][number]) => {
  const tpl = D.templates.find((t: Json) => t.id === d.template);
  return { id: d.id, template: d.template, template_title: tpl?.title ?? null, title: d.title, data: d.data,
    rendered_text: d.rendered_text, created_at: d.created_at, updated_at: d.updated_at };
};

// ---------------------------------------------------------------- DOCX (бе китобхона: ZIP-и бефишор)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files: [string, string][]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nb);
    offset += 30 + nb.length + data.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[],
    { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function docx(title: string, text: string): Blob {
  const run = (t: string, rpr = "") => `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${rpr}</w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
  const para = (t: string, ppr = "", rpr = "") => `<w:p><w:pPr>${ppr}<w:spacing w:after="80"/></w:pPr>${run(t, rpr)}</w:p>`;
  const body = [
    para("НАМУНАИ ТАЪЛИМӢ — ҳуҷҷати расмӣ нест", '<w:jc w:val="center"/>', '<w:i/><w:sz w:val="16"/>'),
    para(title, '<w:jc w:val="center"/>', '<w:b/><w:sz w:val="28"/>'),
    ...text.split("\n").map((l) => para(l, '<w:jc w:val="both"/>', '<w:sz w:val="24"/>')),
  ].join("");
  return zip([
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ]);
}

// ---------------------------------------------------------------- паролҳо ва токенҳо
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...Array.from(u)));
const randomToken = (n = 32) => { const u = new Uint8Array(n); crypto.getRandomValues(u); return b64(u).replace(/[+/=]/g, ""); };
async function hashPassword(password: string, salt: string, iter: number): Promise<string> {
  const enc = new TextEncoder();
  if (crypto?.subtle) {
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: iter }, key, 256);
    return b64(new Uint8Array(bits));
  }
  // Контексти ғайрибехатар (http): ҳеши соддаи FNV — танҳо барои маълумоти маҳаллӣ
  let h = 2166136261;
  for (const ch of salt + password) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return `fnv:${(h >>> 0).toString(16)}`;
}
const access = new Map<string, number>();
function issue(u: LocalUser) {
  const a = randomToken(), r = randomToken();
  access.set(a, u.id);
  S.sessions[r] = { user: u.id, exp: Date.now() + 30 * 864e5 };
  save();
  return { access: a, refresh: r };
}
function validatePassword(pw: string, u: { username: string; first_name: string; last_name: string; email: string }) {
  const errs: string[] = [];
  if (pw.length < 10) errs.push("Парол бояд ҳадди ақал 10 аломат бошад.");
  if (/^\d+$/.test(pw)) errs.push("Парол наметавонад танҳо аз рақамҳо иборат бошад.");
  const low = pw.toLowerCase();
  // Мисли UserAttributeSimilarityValidator (quick_ratio ≥ 0.7) дар Django
  const ratio = (x: string, y: string) => {
    const cnt = new Map<string, number>();
    for (const ch of y) cnt.set(ch, (cnt.get(ch) || 0) + 1);
    let m = 0;
    for (const ch of x) { const c = cnt.get(ch) || 0; if (c > 0) { m++; cnt.set(ch, c - 1); } }
    return (2 * m) / (x.length + y.length || 1);
  };
  const similar = [u.username, u.first_name, u.last_name, u.email].filter(Boolean).some((v) => {
    const value = v.toLowerCase();
    return [value, ...value.split(/\W+/)].filter((part) => part.length > 0).some((part) => ratio(low, part) >= 0.7);
  });
  if (similar) errs.push("Парол ба маълумоти шахсии шумо хеле монанд аст.");
  if (["1234567890", "qwertyuiop", "password12", "parol12345"].includes(low)) errs.push("Ин парол хеле маъмул аст.");
  return errs;
}

// ---------------------------------------------------------------- пешрафт
function progress(u: LocalUser) {
  const sinceDate = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const mine = S.studySessions.filter((s) => s.user === u.id);
  const secs = mine.reduce((n, s) => n + s.seconds, 0);
  const secs30 = mine.filter((s) => s.date >= sinceDate).reduce((n, s) => n + s.seconds, 0);
  const subjects = u.student.group ? [...new Set<number>(D.schedule.filter((e: Json) => e.group === u.student.group).map((e: Json) => e.subject))]
    .map((id) => subjectById.get(id)).sort(byName).map((s: Json) => ({ id: s.id, name: s.name, slug: s.slug })) : [];
  return { subjects, tests_taken: 0, tests_passed: 0, average_percent: null, recent_results: [], books_read: 0, books_in_progress: 0,
    study_hours_total: Math.round(secs / 360) / 10, study_hours_30_days: Math.round(secs30 / 360) / 10, lessons_completed: 0,
    certificates: [], achievements: "" };
}

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;

function notify(u: LocalUser, kind: string, title: string, body: string, link: string) {
  S.notifications.push({ id: nextId(), user: u.id, kind, title, body, link, is_read: false, created_at: now() });
}

// ---------------------------------------------------------------- масирҳо
type H = (req: Req, m: RegExpMatchArray) => Json | Promise<Json>;
const routes: [string, RegExp, H][] = [];
const on = (method: string, pattern: string, h: H) => {
  const re = new RegExp(`^/api/v1/${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}/?$`);
  routes.push([method, re, h]);
};
const emptyPage = (auth = false): H => (req) => { if (auth) need(req); return page(req, []); };
const p = (m: RegExpMatchArray, k: string) => decodeURIComponent(m.groups![k]);
const num = (m: RegExpMatchArray, k: string) => parseInt(m.groups![k], 10);

// --- аутентификатсия
on("POST", "auth/register", async (req) => {
  const b = req.body || {};
  const errors: Record<string, string[]> = {};
  const username = String(b.username || "").trim();
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^[A-Za-z0-9_.-]{3,40}$/.test(username)) errors.username = ["Номи корбар: 3–40 ҳарфи лотинӣ, рақам ё _ . -"];
  else if (S.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) errors.username = ["Ин номи корбар аллакай банд аст."];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = ["Суроғаи почтаи электронии дуруст ворид кунед."];
  else if (S.users.some((u) => u.email === email)) errors.email = ["Ин почтаи электронӣ аллакай сабт шудааст."];
  for (const f of ["first_name", "last_name"]) if (!String(b[f] || "").trim()) errors[f] = ["Ин майдон ҳатмист."];
  const pwErr = validatePassword(String(b.password || ""), { username, email, first_name: b.first_name || "", last_name: b.last_name || "" });
  if (pwErr.length) errors.password = pwErr;
  if (Object.keys(errors).length) invalid(errors);
  const salt = randomToken(12), iter = 120000;
  const group = b.group_code ? groupByCode.get(b.group_code) : null;
  const u: LocalUser = { id: nextId(), username, email, first_name: String(b.first_name).trim(), last_name: String(b.last_name).trim(),
    middle_name: String(b.middle_name || "").trim(), phone: "", preferred_language: ["tg", "ru", "en"].includes(b.preferred_language) ? b.preferred_language : "tg",
    date_joined: now(), last_login: now(), pw: { salt, iter, hash: await hashPassword(String(b.password), salt, iter) }, failed: 0, locked_until: 0,
    student: { id: nextId(), student_number: String(b.student_number || "").trim(), group: group?.id ?? null, is_verified: false } };
  S.users.push(u);
  notify(u, "system", "Хуш омадед ба TJ LAW!", group ? `Ҷадвали гурӯҳи ${group.code} дар бахши «Ҷадвали дарсҳо» аст.` : "Гурӯҳи худро дар профил интихоб кунед.", group ? "/schedule" : "/profile");
  save();
  return { status: 201, data: { user: userOut(u), ...issue(u) } };
});

on("POST", "auth/login", async (req) => {
  const login = String(req.body?.username || "").trim().toLowerCase();
  const u = S.users.find((x) => x.username.toLowerCase() === login || x.email === login);
  const bad = () => fail(401, "Номи корбар ё парол нодуруст аст.");
  if (!u) return bad();
  if (u.locked_until > Date.now()) fail(423, `Ҳисоб муваққатан баста шудааст. Пас аз ${Math.ceil((u.locked_until - Date.now()) / 60000)} дақиқа кӯшиш кунед.`);
  if ((await hashPassword(String(req.body?.password || ""), u.pw.salt, u.pw.iter)) !== u.pw.hash) {
    u.failed += 1;
    if (u.failed >= 5) { u.locked_until = Date.now() + 15 * 60000; u.failed = 0; }
    save();
    return bad();
  }
  u.failed = 0; u.locked_until = 0; u.last_login = now();
  return { user: userOut(u), ...issue(u) };
});

on("POST", "auth/token/refresh", (req) => {
  const r = String(req.body?.refresh || "");
  const s = S.sessions[r];
  const u = s && s.exp > Date.now() ? S.users.find((x) => x.id === s.user) : undefined;
  if (!u) { delete S.sessions[r]; save(); fail(401, "Токен нодуруст аст ё мӯҳлаташ гузаштааст."); }
  delete S.sessions[r];
  return issue(u!);
});
on("POST", "auth/logout", (req) => { delete S.sessions[String(req.body?.refresh || "")]; save(); return { detail: "Шумо аз система баромадед." }; });
on("GET", "auth/me", (req) => userOut(need(req)));
on("PATCH", "auth/me", (req) => {
  const u = need(req);
  const b = req.body || {};
  for (const f of ["first_name", "last_name", "middle_name", "phone"] as const) if (typeof b[f] === "string") u[f] = b[f].trim();
  if (typeof b.email === "string" && b.email.trim()) {
    const e = b.email.trim().toLowerCase();
    if (S.users.some((x) => x.id !== u.id && x.email === e)) invalid({ email: ["Ин почтаи электронӣ аллакай сабт шудааст."] });
    u.email = e;
  }
  if (["tg", "ru", "en"].includes(b.preferred_language)) u.preferred_language = b.preferred_language;
  save();
  return userOut(u);
});
on("POST", "auth/password/change", async (req) => {
  const u = need(req);
  const b = req.body || {};
  if ((await hashPassword(String(b.old_password || ""), u.pw.salt, u.pw.iter)) !== u.pw.hash) invalid({ old_password: ["Пароли ҷорӣ нодуруст аст."] });
  const errs = validatePassword(String(b.new_password || ""), u);
  if (errs.length) invalid({ new_password: errs });
  u.pw.salt = randomToken(12);
  u.pw.hash = await hashPassword(String(b.new_password), u.pw.salt, u.pw.iter);
  for (const [k, s] of Object.entries(S.sessions)) if (s.user === u.id) delete S.sessions[k];
  return { detail: "Парол иваз карда шуд.", ...issue(u) };
});
const localOnly = "Дар версияи мустақил почта фиристода намешавад: ҳисоб танҳо дар ҳамин дастгоҳ аст. Агар паролро фаромӯш карда бошед, профили нав сабт кунед.";
on("POST", "auth/password/reset", () => ({ detail: localOnly }));
on("POST", "auth/password/reset/confirm", () => fail(400, localOnly));
for (const a of ["setup", "enable", "disable"]) on("POST", `auth/2fa/${a}`, () => fail(400, "2FA танҳо дар версияи серверӣ дастрас аст."));
on("GET", "auth/users", () => fail(403, "Шумо барои ин амал иҷозат надоред."));

// --- система
const myNotes = (u: LocalUser) => S.notifications.filter((n) => n.user === u.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  .map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, is_read: n.is_read, send_at: null, created_at: n.created_at }));
on("GET", "core/notifications", (req) => page(req, myNotes(need(req))));
on("GET", "core/notifications/unread_count", (req) => ({ count: myNotes(need(req)).filter((n) => !n.is_read).length }));
on("POST", "core/notifications/mark_all_read", (req) => {
  const u = need(req); let n = 0;
  for (const x of S.notifications) if (x.user === u.id && !x.is_read) { x.is_read = true; n++; }
  save(); return { updated: n };
});
on("PATCH", "core/notifications/:id", (req, m) => {
  const u = need(req);
  const n = S.notifications.find((x) => x.id === num(m, "id") && x.user === u.id) ?? notFound();
  if (typeof req.body?.is_read === "boolean") n.is_read = req.body.is_read;
  save(); return myNotes(u).find((x) => x.id === n.id);
});
on("GET", "core/dashboard", () => fail(403, "Шумо барои ин амал иҷозат надоред."));
on("GET", "core/audit-logs", () => fail(403, "Шумо барои ин амал иҷозат надоред."));
on("GET", "core/settings", (req) => page(req, []));

// --- факултет
on("GET", "faculty/faculties", (req) => page(req, [D.faculty]));
on("GET", "faculty/faculties/:id", (_r, m) => (num(m, "id") === 1 ? D.faculty : notFound()));
on("GET", "faculty/faculties/:id/overview", (_r, m) => (num(m, "id") === 1 ? {
  faculty: D.faculty, pages: D.pages.filter((x: Json) => x.is_published), leadership: D.leadership,
  departments: D.departments.map(department), specialties: D.specialties } : notFound()));
on("GET", "faculty/pages", (req) => page(req, filter(D.pages, req.q, ["section", "faculty"])));
on("GET", "faculty/pages/:slug", (_r, m) => D.pages.find((x: Json) => x.slug === p(m, "slug")) ?? notFound());
on("GET", "faculty/departments", (req) => page(req, search(D.departments, req.q.get("search"), ["name", "name_ru", "research_area"]).map(department)));
on("GET", "faculty/departments/:slug", (_r, m) => {
  const d = D.departments.find((x: Json) => x.slug === p(m, "slug")) ?? notFound();
  return { ...department(d), teachers: D.teachers.filter((t: Json) => t.department === d.id).map(teacherBrief),
    subjects: D.subjects.filter((s: Json) => s.department === d.id).map((s: Json) => ({ id: s.id, name: s.name, slug: s.slug })),
    books: [], publications: [], events: [], news: [] };
});
const teacherQs = (req: Req) => search(filter(D.teachers, req.q, ["department", "origin"]), req.q.get("search"), ["full_name", "short_name", "research_areas"])
  .sort((a: Json, b: Json) => (a.full_name || a.short_name).localeCompare(b.full_name || b.short_name, "ru"));
on("GET", "faculty/teachers", (req) => page(req, teacherQs(req).map(teacherFull)));
on("GET", "faculty/teachers/:id", (_r, m) => teacherFull(teacherById.get(num(m, "id")) ?? notFound()));
on("GET", "faculty/teachers/:id/schedule", (_r, m) => {
  const id = num(m, "id"); if (!teacherById.has(id)) notFound();
  return sortEntries(D.schedule.filter((e: Json) => e.teachers.includes(id))).map(entry);
});
on("GET", "faculty/leadership", (req) => page(req, filter(D.leadership, req.q, ["category"])));
on("GET", "faculty/specialties", (req) => page(req, filter(D.specialties, req.q, ["level", "study_form"])));
for (const x of ["news", "events", "partnerships"]) on("GET", `faculty/${x}`, emptyPage());

// --- таълим
const current = D.semester;
on("GET", "academics/courses", (req) => page(req, D.courses));
on("GET", "academics/courses/:id", (_r, m) => D.courses.find((c: Json) => c.id === num(m, "id")) ?? notFound());
on("GET", "academics/courses/:id/overview", (req, m) => {
  const c = D.courses.find((x: Json) => x.id === num(m, "id")) ?? notFound();
  return { course: c, semester: current, groups: D.groups.filter((g: Json) => g.course === c.id),
    subjects: D.subjects.filter((s: Json) => s.offerings.some((o: Json) => o.course === c.number)).sort(byName).map(subjectList),
    electives: D.electives.filter((e: Json) => e.course === c.id).map((e: Json) => elective(e, req.user)) };
});
on("GET", "academics/semesters", (req) => page(req, [current]));
on("GET", "academics/semesters/current", () => current);
on("GET", "academics/groups", (req) => page(req, filter(D.groups, req.q, ["course", "language", "shift"])));
on("GET", "academics/groups/:id", (_r, m) => groupById.get(num(m, "id")) ?? notFound());
on("GET", "academics/rooms", (req) => { need(req); return page(req, D.rooms); });
on("GET", "academics/subjects", (req) => {
  let list = filter(D.subjects, req.q, ["department", "is_catalog_only", "origin"]);
  const course = req.q.get("course");
  if (course) list = list.filter((s: Json) => s.offerings.some((o: Json) => String(o.course_number) === course));
  return page(req, search(list, req.q.get("search"), ["name", "name_ru", "name_en"]).sort(byName).map(subjectList));
});
on("GET", "academics/subjects/:slug", (_r, m) => subjectDetail(subjectBySlug.get(p(m, "slug")) ?? notFound()));
on("GET", "academics/topics", emptyPage(true));
on("GET", "academics/topics/:id", (req) => { need(req); return notFound(); });
on("GET", "academics/glossary", emptyPage());
on("GET", "academics/qa", emptyPage(true));

function scheduleQs(req: Req) {
  let list = filter(D.schedule, req.q, ["group", "weekday", "subject", "week_parity", "room"]);
  const q = req.q;
  if (q.get("course")) list = list.filter((e: Json) => String(groupById.get(e.group).course_number) === q.get("course"));
  if (q.get("group_code")) list = list.filter((e: Json) => groupById.get(e.group).code === q.get("group_code"));
  if (q.get("teacher")) list = list.filter((e: Json) => e.teachers.map(String).includes(q.get("teacher")!));
  return sortEntries(list);
}
on("GET", "academics/schedule", (req) => scheduleQs(req).map(entry));
on("GET", "academics/schedule/my", (req) => {
  const u = need(req);
  return u.student.group ? scheduleQs(req).filter((e: Json) => e.group === u.student.group).map(entry) : [];
});
on("GET", "academics/schedule/month", (req) => {
  const today = new Date();
  const year = parseInt(req.q.get("year") || String(today.getFullYear()), 10);
  const month = parseInt(req.q.get("month") || String(today.getMonth() + 1), 10);
  if (!year || !month || month < 1 || month > 12) invalid(["year/month нодуруст"]);
  let list = scheduleQs(req);
  const gid = req.q.get("group") || (req.user?.student.group ? String(req.user.student.group) : "");
  if (gid) list = list.filter((e: Json) => String(e.group) === gid);
  const ndays = new Date(year, month, 0).getDate();
  const days = [];
  for (let d = 1; d <= ndays; d++) {
    const day = new Date(year, month - 1, d);
    const lessons = list.filter((e: Json) => e.weekday === weekdayOf(day));
    days.push({ date: isoDate(day), weekday: weekdayOf(day), count: lessons.length,
      subjects: [...new Set(lessons.map((e: Json) => subjectById.get(e.subject).name))].sort(), changes: [] });
  }
  return { year, month, days, events: [] };
});
on("GET", "academics/electives", (req) => page(req, filter(D.electives, req.q, ["course", "weekday"]).map((e: Json) => elective(e, req.user))));
on("POST", "academics/electives/:id/enroll", (req, m) => {
  const u = need(req);
  const el = D.electives.find((e: Json) => e.id === num(m, "id")) ?? notFound();
  const g = u.student.group ? groupById.get(u.student.group) : null;
  if (!g || g.course !== el.course) invalid(["Ин курси махсус барои курси шумо нест."]);
  S.electives = S.electives.filter((x) => !(x.user === u.id && D.electives.some((o: Json) => o.id === x.elective && o.id !== el.id
    && o.weekday === el.weekday && o.start_time === el.start_time)));
  if (!S.electives.some((x) => x.user === u.id && x.elective === el.id)) S.electives.push({ user: u.id, elective: el.id });
  save(); return { detail: "Шумо ба курси махсус сабт шудед." };
});
on("GET", "academics/schedule-notes", () => D.notes);
on("GET", "academics/schedule-changes", emptyPage(true));
on("GET", "academics/calendar", () => []);
on("GET", "academics/lessons", emptyPage(true));
on("GET", "academics/lessons/today", (req) => {
  const u = need(req);
  const raw = req.q.get("date");
  const day = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date();
  const date = isoDate(day);
  if (!u.student.group) return { date, group: null, items: [], message: "Гурӯҳи шумо ҳанӯз муайян нашудааст.", upcoming_assignments: [] };
  const items = sortEntries(D.schedule.filter((e: Json) => e.group === u.student.group && e.weekday === weekdayOf(day)))
    .map((e: Json) => ({ entry: entry(e), lesson: null }));
  return { date, group: groupById.get(u.student.group).code, parity: null, message: null, items, upcoming_assignments: [] };
});
on("POST", "academics/lessons/:id/complete", (req) => { need(req); return notFound(); });
on("GET", "academics/assignments", emptyPage(true));
on("GET", "academics/assignments/:id", (req) => { need(req); return notFound(); });
on("GET", "academics/submissions", emptyPage(true));
on("GET", "academics/students", () => fail(403, "Шумо барои ин амал иҷозат надоред."));
on("GET", "academics/students/me", (req) => {
  const u = need(req); const g = u.student.group ? groupById.get(u.student.group) : null;
  return { id: u.student.id, user: u.id, full_name: userOut(u).full_name, email: u.email, student_number: u.student.student_number,
    group: u.student.group, group_code: g?.code ?? null, specialty: null, enrollment_year: null, is_verified: u.student.is_verified, achievements: "" };
});
on("GET", "academics/students/progress", (req) => progress(need(req)));
on("GET", "academics/certificates", emptyPage(true));
on("POST", "academics/study-sessions", (req) => {
  const u = need(req);
  const seconds = Math.min(Math.max(parseInt(req.body?.seconds, 10) || 0, 0), 4 * 3600);
  if (seconds) { S.studySessions.push({ user: u.id, date: isoDate(new Date()), seconds }); save(); }
  return { status: 201, data: null };
});

// --- китобхона (китобҳо, аудио ва видео танҳо бо иҷозатнома дар сервер бор карда мешаванд)
for (const x of ["books", "audio", "videos", "reading-progress"]) on("GET", `library/${x}`, emptyPage(true));
for (const x of ["books", "audio", "videos"]) on("GET", `library/${x}/:id`, (req) => { need(req); return notFound(); });
on("GET", "library/bookmarks", (req) => { need(req); return []; });
on("GET", "library/notes", (req) => { need(req); return []; });
on("GET", "library/audio-markers", (req) => { need(req); return []; });

// --- қонунгузорӣ
const active = (a: Json) => ["in_force", "amended"].includes(a.status);
on("GET", "legislation/acts", (req) => {
  let list = filter(D.legislation, req.q, ["kind", "status", "branch", "is_text_loaded", "language"]);
  const a = req.q.get("active");
  if (a === "1") list = list.filter(active);
  else if (a === "0") list = list.filter((x: Json) => ["repealed", "not_in_force"].includes(x.status));
  return page(req, search(list, req.q.get("search"), ["title", "short_title", "title_ru", "number"])
    .sort((x: Json, y: Json) => x.order - y.order || x.title.localeCompare(y.title, "ru")));
});
on("GET", "legislation/acts/:id", (_r, m) => D.legislation.find((x: Json) => x.id === num(m, "id")) ?? notFound());
on("GET", "legislation/acts/:id/articles", (req, m) => { if (!D.legislation.some((x: Json) => x.id === num(m, "id"))) notFound(); return page(req, []); });
on("GET", "legislation/acts/:id/amendments", (_r, m) => { if (!D.legislation.some((x: Json) => x.id === num(m, "id"))) notFound(); return []; });
on("GET", "legislation/acts/:id/pdf", () => notFound());
on("POST", "legislation/acts/:id/load-text", () => fail(403, "Матни қонунҳо дар сервери факултет аз ҷониби китобдор ё маъмур бор карда мешавад."));
on("GET", "legislation/articles", emptyPage());
on("GET", "legislation/articles/search", () => []);
on("GET", "legislation/articles/:id/revisions", () => notFound());
on("GET", "legislation/amendments", emptyPage());
on("GET", "legislation/revisions", emptyPage());

// --- амалия
on("GET", "practice/cases", (req) => {
  const u = need(req);
  return page(req, search(filter(D.cases, req.q, ["branch", "difficulty", "subject"]), req.q.get("search"), ["title", "facts"]).map((c: Json) => legalCase(c, u)));
});
on("GET", "practice/cases/:id", (req, m) => legalCase(D.cases.find((c: Json) => c.id === num(m, "id")) ?? notFound(), need(req)));
on("POST", "practice/cases/:id/solve", (req, m) => {
  const u = need(req);
  const c = D.cases.find((x: Json) => x.id === num(m, "id")) ?? notFound();
  let sol = solutionOf(c.id, u);
  if (sol?.submitted) fail(400, "Ҳал аллакай супорида шудааст.");
  const answers = req.body?.answers ?? {};
  if (typeof answers !== "object" || Array.isArray(answers)) invalid({ answers: ["Бояд объект бошад."] });
  if (!sol) { sol = { id: nextId(), case: c.id, user: u.id, answers: {}, conclusion: "", submitted: false, updated_at: now() }; S.caseSolutions.push(sol); }
  sol.answers = Object.fromEntries(Object.entries(answers).map(([k, v]) => [String(k), String(v).slice(0, 10000)]));
  sol.conclusion = String(req.body?.conclusion ?? "").slice(0, 20000);
  sol.submitted = ["1", "true"].includes(String(req.body?.submit ?? "false").toLowerCase());
  sol.updated_at = now();
  save();
  return legalCase(c, u);
});
on("GET", "practice/simulator", (req) => { need(req); return page(req, filter(D.simulator, req.q, ["body", "difficulty", "module"]).sort((a: Json, b: Json) => a.order - b.order).map(scenario)); });
on("GET", "practice/simulator/:id", (req, m) => { need(req); return scenario(D.simulator.find((s: Json) => s.id === num(m, "id")) ?? notFound()); });
on("POST", "practice/simulator/:id/attempt", (req, m) => {
  const u = need(req);
  const sc = D.simulator.find((s: Json) => s.id === num(m, "id")) ?? notFound();
  const answers = req.body?.answers ?? {};
  if (typeof answers !== "object" || Array.isArray(answers)) invalid({ answers: ["Бояд объект бошад."] });
  let total = 0, correct = 0;
  const steps = (sc.steps || []).map((s: Json) => {
    const given = answers[s.id];
    const item: Json = { id: s.id, title: s.title, explanation: s.explanation || "", model_answer: s.model_answer || "" };
    if (s.type === "choice") {
      total++; const ok = given !== undefined && given !== null && String(given) === String(s.correct); correct += +ok;
      Object.assign(item, { correct: ok, correct_option: s.correct });
    } else if (s.type === "order") {
      total++; const ok = JSON.stringify((given || []).map(String)) === JSON.stringify((s.correct || []).map(String)); correct += +ok;
      Object.assign(item, { correct: ok, correct_order: s.correct });
    } else item.correct = null;
    return item;
  });
  const pct = total ? Math.round((correct * 10000) / total) / 100 : null;
  const att = { id: nextId(), scenario: sc.id, user: u.id, answers, score_percent: pct === null ? null : pct.toFixed(2), created_at: now() };
  S.simAttempts.push(att); save();
  return { attempt: { id: att.id, scenario: att.scenario, answers, score_percent: att.score_percent, completed: true, created_at: att.created_at },
    steps, score_percent: pct };
});
on("GET", "practice/templates", (req) => { need(req); return page(req, search(filter(D.templates, req.q, ["category"]), req.q.get("search"), ["title", "description"])); });
on("GET", "practice/templates/:id", (req, m) => { need(req); return D.templates.find((t: Json) => t.id === num(m, "id")) ?? notFound(); });
on("POST", "practice/templates/:id/preview", (req, m) => {
  need(req);
  const t = D.templates.find((x: Json) => x.id === num(m, "id")) ?? notFound();
  const data = req.body?.data || {};
  return { text: render(t.body, data), missing: missingRequired(t.fields, data) };
});
function saveDoc(req: Req, existing?: Store["documents"][number]) {
  const u = need(req);
  const b = req.body || {};
  const tpl = D.templates.find((t: Json) => t.id === Number(b.template ?? existing?.template));
  if (!tpl) invalid({ template: ["Шаблонро интихоб кунед."] });
  const data = (b.data ?? existing?.data ?? {}) as Record<string, string>;
  const missing = missingRequired(tpl.fields, data);
  if (missing.length) invalid({ data: [`Майдонҳои ҳатмӣ холӣ: ${missing.join(", ")}`] });
  const title = String(b.title ?? existing?.title ?? "").trim();
  if (!title) invalid({ title: ["Ин майдон ҳатмист."] });
  const d = existing ?? { id: nextId(), user: u.id, template: tpl.id, title, data, rendered_text: "", created_at: now(), updated_at: now() };
  Object.assign(d, { template: tpl.id, title: title.slice(0, 255), data, rendered_text: render(tpl.body, data), updated_at: now() });
  if (!existing) S.documents.push(d);
  save();
  return docOut(d);
}
const myDoc = (req: Req, m: RegExpMatchArray) => { const u = need(req); return S.documents.find((d) => d.id === num(m, "id") && d.user === u.id) ?? notFound(); };
on("GET", "practice/documents", (req) => { const u = need(req); return page(req, S.documents.filter((d) => d.user === u.id).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(docOut)); });
on("POST", "practice/documents", (req) => ({ status: 201, data: saveDoc(req) }));
on("GET", "practice/documents/:id", (req, m) => docOut(myDoc(req, m)));
on("PUT", "practice/documents/:id", (req, m) => saveDoc(req, myDoc(req, m)));
on("PATCH", "practice/documents/:id", (req, m) => saveDoc(req, myDoc(req, m)));
on("DELETE", "practice/documents/:id", (req, m) => { const d = myDoc(req, m); S.documents = S.documents.filter((x) => x !== d); save(); return { status: 204, data: null }; });
on("GET", "practice/documents/:id/export", (req, m) => {
  const d = myDoc(req, m);
  if ((req.q.get("format") || "pdf") !== "docx") fail(400, "Дар версияи мустақил PDF тавассути «Чоп / Сабт ҳамчун PDF» сохта мешавад.");
  return { blob: docx(d.title, d.rendered_text) };
});

// --- забонҳо
on("GET", "languages/courses", (req) => page(req, [...D.lang_courses].sort((a: Json, b: Json) => a.order - b.order).map(langCourse)));
on("GET", "languages/courses/progress", (req) => {
  if (!req.user) return [];
  const done = langDone(req.user);
  return D.lang_courses.map((c: Json) => {
    const pub = D.lang_lessons.filter((l: Json) => l.status === "published" && levelById.get(l.level).course === c.id);
    const all = D.lang_lessons.filter((l: Json) => levelById.get(l.level).course === c.id);
    return { code: c.code, title: c.title, total: pub.length, done: all.filter((l: Json) => done.has(l.id)).length };
  });
});
on("GET", "languages/courses/:code", (_r, m) => langCourse(D.lang_courses.find((c: Json) => c.code === p(m, "code")) ?? notFound()));
on("GET", "languages/courses/:code/curriculum", (req, m) => {
  const c = D.lang_courses.find((x: Json) => x.code === p(m, "code")) ?? notFound();
  const done = langDone(req.user);
  const levels = D.lang_levels.filter((l: Json) => l.course === c.id).sort((a: Json, b: Json) => a.order - b.order);
  const ids = new Set(D.lang_lessons.filter((l: Json) => levelById.get(l.level).course === c.id).map((l: Json) => l.id));
  return { course: langCourse(c), levels: levels.map((l: Json) => langLevel(l, done)), completed: [...done].filter((id) => ids.has(id)).length };
});
on("GET", "languages/levels", (req) => page(req, filter(D.lang_levels, req.q, ["course"]).map((l: Json) => langLevel(l, langDone(req.user)))));
on("GET", "languages/lessons", (req) => {
  need(req);
  let list = D.lang_lessons.filter((l: Json) => l.status === "published");
  if (req.q.get("level")) list = list.filter((l: Json) => String(l.level) === req.q.get("level"));
  return page(req, search(list, req.q.get("search"), ["title", "grammar_rule", "explanation"]).map(langLesson));
});
on("GET", "languages/lessons/:id", (req, m) => {
  need(req);
  const l = D.lang_lessons.find((x: Json) => x.id === num(m, "id") && x.status === "published") ?? notFound();
  return langLesson(l);
});
on("POST", "languages/lessons/:id/check", (req, m) => {
  const u = need(req);
  const l = D.lang_lessons.find((x: Json) => x.id === num(m, "id") && x.status === "published") ?? notFound();
  const answers = req.body?.answers ?? [];
  if (!Array.isArray(answers)) invalid({ answers: ["Бояд рӯйхат бошад."] });
  const quiz = l.quiz || [];
  if (!quiz.length) fail(400, "Ин дарс тест надорад.");
  let correct = 0;
  const results = quiz.map((q: Json, i: number) => {
    const given = answers[i];
    const ok = given !== undefined && given !== null && given !== "" && Number(given) === Number(q.correct ?? -1);
    correct += +ok;
    return { index: i, correct: ok, correct_option: q.correct, explain: q.explain || "" };
  });
  const pct = Math.round((correct * 10000) / quiz.length) / 100;
  let pr = S.langProgress.find((x) => x.user === u.id && x.lesson === l.id);
  if (!pr) { pr = { id: nextId(), user: u.id, lesson: l.id, best_score: 0, attempts: 0, completed: false, updated_at: now() }; S.langProgress.push(pr); }
  pr.attempts += 1; pr.best_score = Math.max(pr.best_score, pct); pr.completed = pr.completed || pct >= 70; pr.updated_at = now();
  save();
  return { percent: pct, passed: pct >= 70, results,
    progress: { id: pr.id, lesson: pr.lesson, best_score: pr.best_score.toFixed(2), attempts: pr.attempts, completed: pr.completed, updated_at: pr.updated_at } };
});
on("GET", "languages/vocabulary", (req) => { need(req); return page(req, D.lang_lessons.flatMap((l: Json) => l.vocabulary)); });
on("GET", "languages/grammar", (req) => { need(req); return page(req, D.lang_lessons.flatMap((l: Json) => l.grammar_rules)); });

// --- имтиҳонҳо (саволҳо ва имтиҳонҳоро омӯзгорон дар сервер ворид мекунанд)
for (const x of ["tests", "exams", "attempts"]) on("GET", `assessments/${x}`, emptyPage(true));
on("GET", "assessments/attempts/stats", (req) => { need(req); return []; });
on("GET", "assessments/attempts/:id", (req) => { need(req); return notFound(); });
on("POST", "assessments/:kind/:id/start", (req) => { need(req); return notFound(); });
on("GET", "assessments/grade-scale", (req) => { need(req); return D.grade_scale; });
on("GET", "assessments/questions", () => fail(403, "Шумо барои ин амал иҷозат надоред."));

// --- илм ва касб
for (const x of ["publications", "projects", "competitions"]) on("GET", `research-career/${x}`, emptyPage());
on("GET", "research-career/opportunities", emptyPage(true));
on("GET", "research-career/career-tracks", (req) => page(req, [...D.career_tracks].sort((a: Json, b: Json) => a.order - b.order)));
on("GET", "research-career/career-tracks/:p", (_r, m) => D.career_tracks.find((t: Json) => t.profession === p(m, "p")) ?? notFound());
on("GET", "research-career/career-guides", (req) => page(req, [...D.career_guides].sort((a: Json, b: Json) => a.order - b.order)));
on("GET", "research-career/career-guides/:t", (_r, m) => D.career_guides.find((g: Json) => g.topic === p(m, "t")) ?? notFound());

// --- TJ LAW AI: ҳамон қоидаҳо — ҷавоб танҳо аз манбаъҳои тасдиқшудаи платформа
const NO_SOURCE_MESSAGE = "Дар манбаъҳои тасдиқшудаи платформа (TJ LEGAL DATABASE, маводи таълимӣ, луғати истилоҳот ва китобхона) "
  + "оид ба ин савол маълумот ёфт нашуд. Ман маълумоти тасдиқшуда надорам ва ҷавоби тахминӣ намедиҳам. "
  + "Лутфан саволро аниқтар кунед ё ба омӯзгор муроҷиат намоед.";
on("GET", "ai/status", (req) => { need(req); return { llm_connected: false, provider: null }; });
on("GET", "ai/conversations", (req) => { const u = need(req); return page(req, S.conversations.filter((c) => c.user === u.id).map((c) => ({ ...c, messages: [] }))); });
on("POST", "ai/ask", (req) => {
  const u = need(req);
  const question = String(req.body?.question || "").trim();
  if (!question) invalid({ question: ["Ин майдон ҳатмист."] });
  // Дар версияи мустақил матни моддаҳо, луғат, мавзӯъҳо ва китобҳо бор нашудаанд — манбаъ нест.
  let conv = S.conversations.find((c) => c.id === Number(req.body?.conversation) && c.user === u.id);
  if (!conv) { conv = { id: nextId(), user: u.id, title: question.slice(0, 120), created_at: now() }; S.conversations.push(conv); save(); }
  return { conversation: conv.id, message_id: nextId(), answer: NO_SOURCE_MESSAGE, sources: [], grounded: true, used_llm: false,
    has_sources: false, disclaimer: "Ёрии таълимӣ; машварати ҳуқуқии расмӣ нест." };
});

// ---------------------------------------------------------------- коркарди дархост
async function handle(method: string, url: URL, headers: Headers, body: BodyInit | null | undefined): Promise<Response> {
  const path = url.pathname.slice(url.pathname.indexOf("/api/v1/"));
  const auth = headers.get("Authorization") || "";
  const uid = auth.startsWith("Bearer ") ? access.get(auth.slice(7)) : undefined;
  let parsed: Json = null, form: FormData | null = null;
  if (body instanceof FormData) form = body;
  else if (typeof body === "string" && body) { try { parsed = JSON.parse(body); } catch { parsed = null; } }
  const req: Req = { method, path, q: url.searchParams, body: parsed, form, user: uid ? S.users.find((u) => u.id === uid) ?? null : null };
  const json = (status: number, data: Json) => new Response(status === 204 ? null : JSON.stringify(data),
    { status, headers: { "Content-Type": "application/json" } });
  let pathMatched = false;
  for (const [m, re, h] of routes) {
    const mm = path.match(re);
    if (!mm) continue;
    pathMatched = true;
    if (m !== method) continue;
    try {
      const out = await h(req, mm);
      if (out && typeof out === "object" && out.blob instanceof Blob) return new Response(out.blob, { status: 200 });
      if (out && typeof out === "object" && "status" in out && "data" in out && Object.keys(out).length === 2) return json(out.status, out.data);
      return json(200, out);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, e.data);
      console.error(e);
      return json(500, { detail: "Хатои дохилии барнома." });
    }
  }
  return pathMatched ? json(405, { detail: `Усули «${method}» иҷозат дода нашудааст.` }) : json(404, { detail: "Ёфт нашуд." });
}

export function installLocalServer() {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string" && input.startsWith("/api/")) {
      const url = new URL(input, "https://local.invalid");
      const method = (init?.method || "GET").toUpperCase();
      return handle(method, url, new Headers(init?.headers), init?.body);
    }
    return original(input, init);
  };
}
