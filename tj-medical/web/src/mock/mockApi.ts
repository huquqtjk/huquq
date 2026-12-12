// In-browser implementation of the TJ MEDICAL API for the offline demo / prototype review.
// It applies the same rules as the Django backend (access policy, append-only versioning,
// hash-chained audit log, OTP second factor, offline sync with conflict detection) on
// fictional data from shared/demo-data.json, stored in this browser's localStorage.
import type { Api } from "../lib/api";
import { cardBundle } from "../lib/fhir";
import { canonical, sha256Hex } from "../lib/sha256";
import {
  ApiError, Appointment, Card, Device, EMERGENCY_SECTIONS, Emergency, Grant, Lang, MedRecord, Notice, Patient, PatientBrief, Reminder, Role,
  Section, SECTIONS, SyncOp, SyncResult, User,
} from "../lib/types";
import demo from "./demo-data.json";

const KEY = "tjm.demo.db.v3";
const SESSION = "tjm.demo.session";
const PW = (demo as any).password as string;
const EMERGENCY_HOURS = 4;
const SHARE_MINUTES = 15;

type Row = Record<string, any>;
interface DB {
  seq: number; institutions: Row[]; icd10: string[][]; users: Row[]; doctors: Row[]; patients: Row[]; records: Row[];
  grants: Row[]; requests: Row[]; tokens: Row[]; reminders: Row[]; appointments: Row[]; notices: Row[]; audit: Row[];
  alerts: Row[]; devices: Row[]; challenges: Row[]; consents: Row[]; syncops: Row[]; syncerrors: Row[]; attempts: Row[];
}

const nowIso = () => new Date().toISOString();
const addH = (h: number) => new Date(Date.now() + h * 3600e3).toISOString();
const today = () => new Date().toISOString().slice(0, 10);
function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const pwHash = (p: string) => sha256Hex("tjm-demo:" + p);
const fail = (status: number, code: string, body: Row = {}): never => { throw new ApiError(status, code, { error: code, ...body }); };
const normPhone = (v: string) => {
  let d = (v || "").replace(/[^\d+]/g, "");
  if (d.startsWith("992") && d.length === 12) d = "+" + d;
  if (/^\d{9}$/.test(d)) d = "+992" + d;
  return d;
};
function luhn(payload: string) {
  let t = 0;
  [...payload].reverse().forEach((ch, i) => { let d = +ch; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } t += d; });
  return String((10 - (t % 10)) % 10);
}
function newCard() {
  let body = String(1 + Math.floor(Math.random() * 9));
  for (let i = 0; i < 10; i++) body += Math.floor(Math.random() * 10);
  return "TJM" + body + luhn(body);
}
const maskCard = (c: string) => `TJM •••• •••• ${c.slice(-4)}`;
function labFlag(v: any, lo: any, hi: any) {
  const x = parseFloat(v);
  if (isNaN(x)) return "";
  if (lo !== "" && lo != null && x < +lo) return "L";
  if (hi !== "" && hi != null && x > +hi) return "H";
  return "N";
}
function display(d: Row) {
  for (const k of ["name", "substance", "vaccine", "procedure", "title", "diagnosis", "reason", "conclusion"]) if (d[k]) return String(d[k]).slice(0, 300);
  return "";
}
function effective(d: Row) { for (const k of ["date", "start", "onset", "admitted"]) if (d[k]) return String(d[k]).slice(0, 10); return null; }

const REQUIRED: Record<Section, string[]> = {
  condition: ["name", "status"], surgery: ["procedure", "date"], hospitalization: ["reason", "admitted"],
  allergy: ["substance", "category", "severity"], medication: ["name", "dose", "instructions", "start"],
  lab_result: ["group", "lab_name", "date"], vaccination: ["vaccine", "date", "dose"], diagnostic: ["modality", "conclusion", "date"],
  visit: ["reason", "date"], document: ["title"],
};
function validate(section: Section, data: Row, code?: string | null): Row {
  const d: Row = {};
  for (const [k, v] of Object.entries(data || {})) d[k] = typeof v === "string" ? v.trim() : v;
  const fields: Row = {};
  for (const f of REQUIRED[section] || []) if (d[f] === undefined || d[f] === null || d[f] === "") fields[f] = "required";
  if (section === "lab_result") {
    if (!Array.isArray(d.items) || !d.items.length) fields.items = "at least one result item";
    else d.items = d.items.map((it: Row) => ({ ...it, flag: labFlag(it.value, it.ref_low, it.ref_high) }));
  }
  if (code && !/^[A-TV-Z][0-9][0-9AB](\.[0-9A-TV-Z]{1,4})?$/.test(code.toUpperCase())) fields.code = "invalid ICD-10 code";
  if (Object.keys(fields).length) fail(400, "validation_failed", { fields });
  return d;
}

export class MockApi implements Api {
  mode = "mock" as const;
  onAuthLost?: () => void;
  simulatedOffline = false;
  private db: DB;

  constructor() {
    let db: DB | null = null;
    try { const raw = localStorage.getItem(KEY); if (raw) db = JSON.parse(raw); } catch { db = null; }
    this.db = db || this.seed();
    if (db) this.addMissingStaff();
    this.save();
  }

  /** Older saved demo databases get the staff accounts added to the demo data later (e.g. a registrar per institution). */
  private addMissingStaff() {
    for (const s of (demo as any).staff) {
      if (this.db.users.some((u) => u.username === s.username)) continue;
      const inst = s.institution ? this.db.institutions.find((i) => i.key === s.institution) : null;
      this.db.users.push({ id: this.id(), email: "", patronymic: s.patronymic || "", language: "tj", is_active: true,
        phone_verified: true, identity_status: "none", pw: pwHash(PW), failed: 0, locked_until: null, last_login: null,
        date_joined: nowIso(), mfa_method: "sms", username: s.username, role: s.role, phone: s.phone,
        first_name: s.first_name, last_name: s.last_name, institution_id: inst ? inst.id : null });
    }
  }

  setSimulatedOffline(on: boolean) {
    this.simulatedOffline = on;
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tjm-net", { detail: !on }));
  }

  resetDemo() { try { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); } catch { /* ignore */ } this.db = this.seed(); this.save(); }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch { /* quota */ } }
  private id() { return ++this.db.seq; }
  private async net() {
    await new Promise((r) => setTimeout(r, 60));
    if (this.simulatedOffline) throw new TypeError("Failed to fetch (simulated offline)");
  }

  // ------------------------------------------------------------------ seed
  private seed(): DB {
    const D: any = demo;
    const db: DB = { seq: 0, institutions: [], icd10: D.icd10, users: [], doctors: [], patients: [], records: [], grants: [],
      requests: [], tokens: [], reminders: [], appointments: [], notices: [], audit: [], alerts: [], devices: [],
      challenges: [], consents: [], syncops: [], syncerrors: [], attempts: [] };
    this.db = db;
    const inst: Record<string, number> = {};
    for (const i of D.institutions) {
      const id = this.id();
      inst[i.key] = id;
      db.institutions.push({ id, ...i, is_active: true, accepts_online_appointments: true });
    }
    const users: Record<string, Row> = {};
    const mkUser = (u: Row) => { const row = { id: this.id(), email: "", patronymic: "", language: "tj", is_active: true,
      phone_verified: true, identity_status: "none", pw: pwHash(PW), failed: 0, locked_until: null, last_login: null,
      date_joined: nowIso(), mfa_method: "sms", ...u }; db.users.push(row); return row; };
    for (const s of D.staff) {
      const u = mkUser({ username: s.username, role: s.role, phone: s.phone, first_name: s.first_name, last_name: s.last_name,
        patronymic: s.patronymic || "", institution_id: s.institution ? inst[s.institution] : null });
      users[s.username] = u;
      if (s.doctor) db.doctors.push({ id: this.id(), user_id: u.id, institution_id: inst[s.institution], specialty: s.doctor.specialty,
        license_number: s.doctor.license_number, license_verified: true, license_expires: s.doctor.license_expires, is_active: true });
    }
    for (const c of D.citizens) {
      const u = mkUser({ username: c.phone, role: "citizen", phone: c.phone, first_name: c.first_name, last_name: c.last_name,
        patronymic: c.patronymic || "", birth_date: c.birth_date, sex: c.sex, institution_id: inst[c.institution],
        identity_status: c.identity });
      db.consents.push({ id: this.id(), user_id: u.id, kind: "data_processing", version: "2026-01", accepted_at: nowIso(), withdrawn_at: null });
      if (c.identity !== "verified") continue;
      const p = { id: this.id(), user_id: u.id, card_number: newCard(), first_name: c.first_name, last_name: c.last_name,
        patronymic: c.patronymic || "", birth_date: c.birth_date, sex: c.sex, phone: c.phone, email: "", address: "",
        blood_type: "", emergency_contact_name: "", emergency_contact_phone: "", primary_institution_id: inst[c.institution],
        identity_verified_at: nowIso(), public_emergency_enabled: false, ...c.patient };
      db.patients.push(p);
      db.grants.push(this.grantRow({ patient_id: p.id, grantee_institution_id: inst[c.institution], reason: "treating", expires_at: null }));
      for (const r of c.records || []) {
        const author = users[r.author];
        const doc = db.doctors.find((d) => d.user_id === author.id)!;
        const data = validate(r.section, r.data, r.code);
        const rec = this.recordRow({ patient_id: p.id, section: r.section, data, code: r.code || null, author_id: author.id,
          institution_id: doc.institution_id, created_at: `${r.created}T10:00:00+05:00` });
        db.records.push(rec);
        if (r.section === "medication" && data.times && (!data.end || data.end >= "2026-12-01"))
          db.reminders.push({ id: uuid(), patient_id: p.id, kind: "medication", title: `${data.name} ${data.dose}`, times: data.times,
            start_date: data.start, end_date: data.end || null, active: true, version: 1, deleted: false, updated_at: nowIso() });
      }
      for (const g of c.grants || []) {
        const start = new Date(Date.now() - (g.days_ago || 0) * 864e5);
        db.grants.push(this.grantRow({ patient_id: p.id, grantee_user_id: users[g.doctor].id, reason: "consent",
          starts_at: start.toISOString(), expires_at: new Date(start.getTime() + g.hours * 3600e3).toISOString() }));
      }
      for (const r of c.reminders || []) db.reminders.push({ id: uuid(), patient_id: p.id, active: true, end_date: null, version: 1, deleted: false, updated_at: nowIso(), ...r });
      for (const a of c.appointments || []) db.appointments.push({ id: uuid(), patient_id: p.id, institution_id: inst[a.institution],
        doctor_id: a.doctor ? users[a.doctor].id : null, preferred_date: a.preferred_date, preferred_time: a.preferred_time || "",
        reason: a.reason, specialty: a.specialty || "", status: a.status || "requested", created_at: nowIso(), updated_at: nowIso(), version: 1 });
    }
    db.alerts.push({ id: this.id(), kind: "demo", severity: "info", message: "Demo database created with fictional data", ip: null, created_at: nowIso(), resolved_at: null });
    this.log(null, "system.seed", {});
    return db;
  }

  private grantRow(g: Row): Row {
    return { id: this.id(), grantee_user_id: null, grantee_institution_id: null, sections: null, can_write: true,
      starts_at: nowIso(), expires_at: null, revoked_at: null, justification: "", reviewed_at: null, review_outcome: "",
      created_at: nowIso(), ...g };
  }

  private recordRow(r: Row): Row {
    const row: Row = { row_id: uuid(), group_id: r.group_id || uuid(), version: 1, is_current: true, status: "final",
      code_system: r.code ? "ICD-10" : null, change_reason: "", ...r };
    row.code = r.code ? String(r.code).toUpperCase() : null;
    row.display = display(row.data);
    row.effective_date = effective(row.data);
    const payload = { group_id: row.group_id, version: row.version, patient: row.patient_id, section: row.section, status: row.status,
      code: row.code, data: row.data, author: row.author_id, institution: row.institution_id, created_at: row.created_at };
    // demo signature: content hash only (the server uses Ed25519; production: national qualified e-signature)
    row.signature = { alg: "DEMO-SHA256", key_id: "demo", content_hash: sha256Hex(canonical(payload)), signed_at: row.created_at };
    return row;
  }

  // ------------------------------------------------------------------ audit (hash chain)
  private log(actor: Row | null, action: string, o: { object_type?: string; object_id?: any; patient_id?: number | null; details?: Row }) {
    const prev = this.db.audit.length ? this.db.audit[this.db.audit.length - 1].hash : "0".repeat(64);
    const e: Row = { seq: this.db.audit.length + 1, timestamp: nowIso(), actor_id: actor?.id ?? null, actor_role: actor?.role ?? "system",
      action, object_type: o.object_type || "", object_id: String(o.object_id ?? ""), patient_id: o.patient_id ?? null,
      ip: "demo-browser", details: o.details || {} };
    e.prev_hash = prev;
    e.hash = sha256Hex(prev + canonical(e));
    e.actor_name = actor ? this.fullName(actor) : "system";
    this.db.audit.push(e);
  }
  private verifyChain() {
    let prev = "0".repeat(64);
    for (const e of this.db.audit) {
      const { hash, prev_hash, actor_name, ...rest } = e;
      if (prev_hash !== prev || sha256Hex(prev + canonical({ ...rest, prev_hash })) !== hash) return { ok: false, checked: e.seq - 1, broken_at_seq: e.seq, reason: "entry changed" };
      prev = hash;
    }
    return { ok: true, checked: this.db.audit.length, broken_at_seq: null, reason: "" };
  }

  // ------------------------------------------------------------------ helpers
  private fullName(u: Row) { return [u.last_name, u.first_name, u.patronymic].filter(Boolean).join(" ") || u.username; }
  private inst(id: number | null) { return this.db.institutions.find((i) => i.id === id) || null; }
  private instName(id: number | null, lang: Lang = "tj") { const i = this.inst(id); return i ? (i[`name_${lang}`] || i.name_tj) : ""; }
  private doctorOf(uid: number) { return this.db.doctors.find((d) => d.user_id === uid) || null; }
  private licenseValid(d: Row | null) {
    if (!d || !d.is_active || !d.license_verified) return false;
    const i = this.inst(d.institution_id);
    if (!i || !i.is_active) return false;
    return !d.license_expires || d.license_expires >= today();
  }
  private patientOfUser(uid: number) { return this.db.patients.find((p) => p.user_id === uid) || null; }
  private sessionUser(): Row {
    let s: Row | null = null;
    try { s = JSON.parse(localStorage.getItem(SESSION) || "null"); } catch { s = null; }
    const dev = s && this.db.devices.find((d) => d.id === s!.device_id);
    const u = s && this.db.users.find((x) => x.id === s!.user_id);
    if (!u || !dev || dev.revoked_at || !u.is_active) { this.onAuthLost?.(); return fail(401, "not_authenticated"); }
    dev.last_seen_at = nowIso();
    return u;
  }
  private need(...roles: Role[]): Row {
    const u = this.sessionUser();
    if (!roles.includes(u.role)) fail(403, "permission_denied");
    return u;
  }
  private myPatient(u: Row): Row {
    const p = this.patientOfUser(u.id);
    if (!p || u.identity_status !== "verified") fail(403, "identity_not_verified", { identity_status: u.identity_status });
    return p!;
  }
  private notify(user_id: number | null, kind: string, title: string, body = "", data: Row = {}) {
    if (user_id) this.db.notices.unshift({ id: this.id(), user_id, kind, title, body, data, created_at: nowIso(), read_at: null });
  }
  private live(g: Row, now = nowIso()) { return !g.revoked_at && g.starts_at <= now && (!g.expires_at || g.expires_at > now); }

  /** Same rules as backend/core/policy.py */
  private decide(u: Row, patientId: number) {
    const all = new Set<Section>(SECTIONS);
    if (!u.is_active) return { allowed: false, reason: "account_inactive", sections: new Set<Section>(), writable: new Set<Section>() };
    if (u.role === "citizen") {
      const p = this.patientOfUser(u.id);
      if (!p || p.id !== patientId) return { allowed: false, reason: "not_own_card", sections: new Set<Section>(), writable: new Set<Section>() };
      if (u.identity_status !== "verified") return { allowed: false, reason: "identity_not_verified", sections: new Set<Section>(), writable: new Set<Section>() };
      return { allowed: true, reason: "own_card", sections: all, writable: new Set<Section>() };
    }
    if (u.role === "doctor") {
      const doc = this.doctorOf(u.id);
      if (!this.licenseValid(doc)) return { allowed: false, reason: "license_not_valid", sections: new Set<Section>(), writable: new Set<Section>() };
      const read = new Set<Section>(), write = new Set<Section>(), reasons = new Set<string>();
      for (const g of this.db.grants) {
        if (g.patient_id !== patientId || !this.live(g)) continue;
        const applies = g.grantee_user_id === u.id || (g.grantee_user_id == null && g.grantee_institution_id === doc!.institution_id);
        if (!applies) continue;
        let secs = new Set<Section>(g.sections || SECTIONS);
        if (g.reason === "emergency") secs = new Set([...secs].filter((s) => (EMERGENCY_SECTIONS as string[]).includes(s) || s === "visit"));
        secs.forEach((s) => read.add(s));
        if (g.can_write) { secs.forEach((s) => write.add(s)); write.add("visit"); }
        reasons.add(g.reason);
      }
      if (!read.size) return { allowed: false, reason: "no_active_grant", sections: read, writable: write };
      return { allowed: true, reason: "grant:" + [...reasons].sort().join("+"), sections: read, writable: write };
    }
    return { allowed: false, reason: "role_has_no_medical_access", sections: new Set<Section>(), writable: new Set<Section>() };
  }

  private userOut(u: Row): User {
    const p = u.role === "citizen" ? this.patientOfUser(u.id) : null;
    const d = u.role === "doctor" ? this.doctorOf(u.id) : null;
    const lang = (u.language || "tj") as Lang;
    return { id: u.id, username: u.username, role: u.role, first_name: u.first_name, last_name: u.last_name, patronymic: u.patronymic,
      full_name: this.fullName(u), phone: u.phone, email: u.email, language: lang, identity_status: u.identity_status,
      mfa_method: u.mfa_method, patient_id: p ? p.id : null,
      institution: u.institution_id ? { id: u.institution_id, name: this.instName(u.institution_id, lang) } : null,
      doctor: d ? { specialty: d.specialty, license_valid: this.licenseValid(d), institution: { id: d.institution_id, name: this.instName(d.institution_id, lang) } } : null };
  }
  private patientOut(p: Row, lang: Lang = "tj"): Patient {
    const { user_id, primary_institution_id, ...rest } = p;
    return { ...(rest as any), primary_institution: primary_institution_id ? { id: primary_institution_id, name: this.instName(primary_institution_id, lang) } : null, photo_url: null };
  }
  private recordOut(r: Row, lang: Lang = "tj"): MedRecord {
    const a = this.db.users.find((u) => u.id === r.author_id)!;
    return { id: r.group_id, row_id: r.row_id, version: r.version, is_current: r.is_current, section: r.section, status: r.status,
      code: r.code, code_system: r.code_system, display: r.display, effective_date: r.effective_date, data: r.data,
      author: { id: a.id, name: this.fullName(a), role: a.role }, institution: r.institution_id ? { id: r.institution_id, name: this.instName(r.institution_id, lang) } : null,
      created_at: r.created_at, change_reason: r.change_reason, signature: r.signature };
  }
  private current(pid: number, secs?: Set<Section>) {
    return this.db.records.filter((r) => r.patient_id === pid && r.is_current && (!secs || secs.has(r.section)))
      .sort((a, b) => (b.effective_date || b.created_at).localeCompare(a.effective_date || a.created_at));
  }
  private cardOut(p: Row, dec: ReturnType<MockApi["decide"]>, lang: Lang): Card {
    return { patient: this.patientOut(p, lang), records: this.current(p.id, dec.sections).map((r) => this.recordOut(r, lang)),
      access: { reason: dec.reason, sections: [...dec.sections], writable: [...dec.writable] } };
  }
  private emergencyOut(p: Row, lang: Lang): Emergency {
    const recs = this.current(p.id).filter((r) => r.status === "final");
    return { card_number: p.card_number, name: this.fullName(p), birth_date: p.birth_date, sex: p.sex, blood_type: p.blood_type,
      allergies: recs.filter((r) => r.section === "allergy").map((r) => this.recordOut(r, lang)),
      conditions: recs.filter((r) => r.section === "condition" && (r.data.chronic || r.data.status === "active")).map((r) => this.recordOut(r, lang)),
      medications: recs.filter((r) => r.section === "medication" && (!r.data.end || r.data.end >= today())).map((r) => this.recordOut(r, lang)),
      emergency_contact: { name: p.emergency_contact_name, phone: p.emergency_contact_phone }, generated_at: nowIso() };
  }
  private grantOut(g: Row): Grant {
    let grantee: Grant["grantee"] = null;
    if (g.grantee_user_id) {
      const u = this.db.users.find((x) => x.id === g.grantee_user_id)!; const d = this.doctorOf(u.id);
      grantee = { type: "doctor", id: u.id, name: this.fullName(u), specialty: d?.specialty || "", institution: d ? this.instName(d.institution_id) : "" };
    } else if (g.grantee_institution_id) grantee = { type: "institution", id: g.grantee_institution_id, name: this.instName(g.grantee_institution_id) };
    return { id: g.id, reason: g.reason, grantee, sections: g.sections, can_write: g.can_write, starts_at: g.starts_at, expires_at: g.expires_at,
      revoked_at: g.revoked_at, live: this.live(g), justification: g.reason === "emergency" ? g.justification : "", created_at: g.created_at };
  }
  private apptOut(a: Row, lang: Lang = "tj"): Appointment {
    const p = this.db.patients.find((x) => x.id === a.patient_id)!; const d = a.doctor_id ? this.db.users.find((u) => u.id === a.doctor_id) : null;
    return { id: a.id, status: a.status, preferred_date: a.preferred_date, preferred_time: a.preferred_time, reason: a.reason, specialty: a.specialty,
      institution: { id: a.institution_id, name: this.instName(a.institution_id, lang) }, doctor: d ? { id: d.id, name: this.fullName(d) } : null,
      patient: { id: p.id, name: this.fullName(p), card_number: p.card_number }, created_at: a.created_at, version: a.version };
  }
  private brief(p: Row): PatientBrief { return { id: p.id, name: this.fullName(p), birth_date: p.birth_date, sex: p.sex, card_number: p.card_number, card_masked: maskCard(p.card_number) }; }
  private reminderOut(r: Row): Reminder { const { patient_id, ...rest } = r; return rest as Reminder; }
  private done<T>(v: T): T { this.save(); return v; }

  // ------------------------------------------------------------------ auth
  private challenge(user: Row, purpose: string, extra: Row = {}) {
    const code = String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
    const ch = { id: uuid(), user_id: user.id, purpose, code, expires_at: addH(5 / 60), attempts: 0, used: false, ...extra };
    this.db.challenges.push(ch);
    return { ch, code };
  }
  private check(id: string, code: string, purpose: string) {
    const ch = this.db.challenges.find((c) => c.id === id && c.purpose === purpose);
    if (!ch || ch.used || ch.expires_at < nowIso() || ch.attempts >= 5) { this.save(); fail(400, "challenge_expired"); }
    ch!.attempts++;
    if (ch!.code !== String(code).trim()) { this.save(); fail(401, "code_wrong"); }
    ch!.used = true;
    return ch!;
  }
  private hint(p: string) { return p.length >= 8 ? `${p.slice(0, 4)} •• ••• ${p.slice(-4, -2)} ${p.slice(-2)}` : "••••"; }

  async registerStart(b: Row) {
    await this.net();
    const phone = normPhone(b.phone);
    if (!/^\+992\d{9}$/.test(phone)) fail(400, "phone_invalid");
    if (b.consent_accepted !== true) fail(400, "consent_required");
    const missing = ["first_name", "last_name", "birth_date", "sex", "password"].filter((f) => !String(b[f] || "").trim());
    if (missing.length) fail(400, "fields_required", { fields: missing });
    if (String(b.password).length < 10 || /^\d+$/.test(b.password)) fail(400, "password_weak");
    const existing = this.db.users.find((u) => u.username === phone);
    if (existing && existing.phone_verified) fail(409, "already_registered");
    const u = existing || { id: this.id(), username: phone, role: "citizen", is_active: true, failed: 0, locked_until: null, last_login: null, date_joined: nowIso(), mfa_method: "sms", email: "" };
    Object.assign(u, { phone, first_name: b.first_name.trim(), last_name: b.last_name.trim(), patronymic: (b.patronymic || "").trim(),
      birth_date: b.birth_date, sex: b.sex, institution_id: b.institution_id || null, language: b.language || "tj", pw: pwHash(b.password),
      phone_verified: false, identity_status: "none" });
    if (!existing) this.db.users.push(u);
    this.db.consents.push({ id: this.id(), user_id: u.id, kind: "data_processing", version: "2026-01", accepted_at: nowIso(), withdrawn_at: null });
    const { ch, code } = this.challenge(u, "register");
    this.log(u, "account.register_start", { object_type: "user", object_id: u.id });
    return this.done({ challenge_id: ch.id, phone_hint: this.hint(phone), dev_code: code });
  }
  async registerVerify(challenge_id: string, code: string) {
    await this.net();
    const ch = this.check(challenge_id, code, "register");
    const u = this.db.users.find((x) => x.id === ch.user_id)!;
    u.phone_verified = true; u.identity_status = "pending";
    this.log(u, "account.phone_verified", { object_type: "user", object_id: u.id });
    return this.done({ status: "identity_pending" });
  }
  async login(b: { username: string; password: string; portal: "citizen" | "staff"; device_name: string; platform: string }) {
    await this.net();
    const username = b.portal === "citizen" ? normPhone(b.username) : b.username.trim();
    const u = this.db.users.find((x) => x.username === username);
    if (u && u.locked_until && u.locked_until > nowIso()) fail(423, "account_locked", { until: u.locked_until });
    const roleOk = u && (b.portal === "citizen" ? u.role === "citizen" : u.role !== "citizen");
    if (!u || !u.is_active || u.pw !== pwHash(b.password) || !roleOk) {
      this.db.attempts.push({ username, ok: false, at: nowIso() });
      if (u && u.is_active && roleOk) {
        u.failed = (u.failed || 0) + 1;
        if (u.failed >= 5) {
          u.failed = 0; u.locked_until = addH(0.25);
          this.db.alerts.unshift({ id: this.id(), kind: "account_locked", severity: "warning", message: `Account ${u.username} locked after repeated failed logins`, ip: "demo-browser", created_at: nowIso(), resolved_at: null });
        }
      }
      this.save();
      fail(401, "credentials_invalid");
    }
    if (u!.role === "citizen" && !u!.phone_verified) {
      const { ch, code } = this.challenge(u!, "register");
      this.save();
      return { phone_unverified: true, challenge_id: ch.id, dev_code: code };
    }
    const { ch, code } = this.challenge(u!, "login", { device_name: b.device_name, platform: b.platform });
    return this.done({ mfa_required: true, challenge_id: ch.id, method: "sms", phone_hint: this.hint(u!.phone), dev_code: code });
  }
  async loginVerify(challenge_id: string, code: string) {
    await this.net();
    const ch = this.check(challenge_id, code, "login");
    const u = this.db.users.find((x) => x.id === ch.user_id)!;
    const known = this.db.devices.some((d) => d.user_id === u.id && d.name === ch.device_name);
    const dev = { id: uuid(), user_id: u.id, name: ch.device_name || "Browser", platform: ch.platform || "web", created_at: nowIso(), last_seen_at: nowIso(), revoked_at: null };
    this.db.devices.push(dev);
    if (!known && this.db.devices.filter((d) => d.user_id === u.id).length > 1) this.notify(u.id, "security.new_device", "new_device", `${dev.name} · ${dev.platform}`);
    u.failed = 0; u.last_login = nowIso();
    this.db.attempts.push({ username: u.username, ok: true, at: nowIso() });
    try { localStorage.setItem(SESSION, JSON.stringify({ user_id: u.id, device_id: dev.id })); } catch { /* ignore */ }
    this.log(u, "auth.login", { object_type: "device", object_id: dev.id, details: { platform: dev.platform } });
    return this.done({ access: "demo-session", user: this.userOut(u), device_id: dev.id });
  }
  async restore() {
    await new Promise((r) => setTimeout(r, 30));
    if (this.simulatedOffline) throw new TypeError("offline");
    try { return this.userOut(this.sessionUser()); } catch { return null; }
  }
  async logout() {
    try {
      const u = this.sessionUser();
      const s = JSON.parse(localStorage.getItem(SESSION) || "{}");
      const d = this.db.devices.find((x) => x.id === s.device_id);
      if (d) d.revoked_at = nowIso();
      this.log(u, "auth.logout", { object_type: "device", object_id: s.device_id });
    } catch { /* not signed in */ }
    try { localStorage.removeItem(SESSION); } catch { /* ignore */ }
    this.save();
  }
  async resetStart(username: string) {
    await this.net();
    const u = this.db.users.find((x) => x.username === username.trim() || x.username === normPhone(username));
    if (!u) return { challenge_id: uuid() };
    const { ch, code } = this.challenge(u, "reset");
    return this.done({ challenge_id: ch.id, dev_code: code });
  }
  async resetConfirm(challenge_id: string, code: string, new_password: string) {
    await this.net();
    const ch = this.check(challenge_id, code, "reset");
    if (String(new_password).length < 10) fail(400, "password_weak");
    const u = this.db.users.find((x) => x.id === ch.user_id)!;
    u.pw = pwHash(new_password); u.locked_until = null; u.failed = 0;
    this.db.devices.filter((d) => d.user_id === u.id && !d.revoked_at).forEach((d) => { d.revoked_at = nowIso(); });
    this.log(u, "auth.password_reset", { object_type: "user", object_id: u.id });
    this.done(null);
  }
  async changePassword(old_password: string, new_password: string) {
    await this.net();
    const u = this.sessionUser();
    if (u.pw !== pwHash(old_password)) fail(400, "credentials_invalid");
    if (String(new_password).length < 10) fail(400, "password_weak");
    u.pw = pwHash(new_password);
    this.log(u, "auth.password_change", { object_type: "user", object_id: u.id });
    this.done(null);
  }
  async updateMe(patch: { language?: Lang; email?: string }) {
    await this.net();
    const u = this.sessionUser();
    if (patch.language) u.language = patch.language;
    if (patch.email !== undefined) u.email = patch.email;
    return this.done(this.userOut(u));
  }
  async devices() {
    await this.net();
    const u = this.sessionUser();
    const s = JSON.parse(localStorage.getItem(SESSION) || "{}");
    return this.db.devices.filter((d) => d.user_id === u.id).reverse().map((d) => ({ ...d, active: !d.revoked_at, current: d.id === s.device_id }) as Device);
  }
  async revokeDevice(id: string) {
    await this.net();
    const u = this.sessionUser();
    const d = this.db.devices.find((x) => x.id === id && x.user_id === u.id);
    if (!d) fail(404, "not_found");
    d!.revoked_at = nowIso();
    this.log(u, "auth.device_revoke", { object_type: "device", object_id: id });
    this.done(null);
  }

  // ------------------------------------------------------------------ citizen
  async myCard(lang: Lang) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    this.log(u, "card.view_own", { object_type: "patient", object_id: p.id, patient_id: p.id });
    return this.done(this.cardOut(p, this.decide(u, p.id), lang));
  }
  async myEmergency(lang: Lang) { await this.net(); const u = this.need("citizen"); return this.emergencyOut(this.myPatient(u), lang); }
  async updateProfile(patch: Row) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    for (const f of ["address", "email", "emergency_contact_name", "emergency_contact_phone"]) if (f in patch) p[f] = String(patch[f]).slice(0, 300);
    if ("public_emergency_enabled" in patch) p.public_emergency_enabled = patch.public_emergency_enabled === true;
    this.log(u, "patient.profile_update", { object_type: "patient", object_id: p.id, patient_id: p.id, details: { fields: Object.keys(patch) } });
    this.done(null);
  }
  async myAccess() { await this.net(); const u = this.need("citizen"); const p = this.myPatient(u); return this.db.grants.filter((g) => g.patient_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((g) => this.grantOut(g)); }
  async grantAccess(b: { doctor_user_id: number; hours: number; sections?: Section[] | null; can_write?: boolean }) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const d = this.doctorOf(Number(b.doctor_user_id));
    if (!this.licenseValid(d)) fail(404, "doctor_not_found");
    if (!(b.hours > 0)) fail(400, "grant_invalid");
    const g = this.grantRow({ patient_id: p.id, grantee_user_id: d!.user_id, reason: "consent", sections: b.sections && b.sections.length ? b.sections : null,
      can_write: b.can_write !== false, expires_at: addH(Math.min(b.hours, 24 * 365)) });
    this.db.grants.push(g);
    this.notify(d!.user_id, "access.granted", "access_granted", this.fullName(p), { patient_id: p.id });
    this.log(u, "access.grant", { object_type: "grant", object_id: g.id, patient_id: p.id, details: { doctor: d!.user_id, hours: b.hours } });
    return this.done(this.grantOut(g));
  }
  async revokeAccess(id: number) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const g = this.db.grants.find((x) => x.id === id && x.patient_id === p.id);
    if (!g) fail(404, "not_found");
    if (!g!.revoked_at) { g!.revoked_at = nowIso(); this.log(u, "access.revoke", { object_type: "grant", object_id: id, patient_id: p.id }); }
    this.done(null);
  }
  async accessRequests() {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    return this.db.requests.filter((r) => r.patient_id === p.id).reverse().map((r) => {
      const du = this.db.users.find((x) => x.id === r.doctor_id)!; const d = this.doctorOf(du.id);
      return { id: r.id, status: r.status, reason: r.reason, hours: r.hours, created_at: r.created_at,
        doctor: { id: du.id, name: this.fullName(du), specialty: d?.specialty || "", institution: d ? this.instName(d.institution_id) : "" } };
    });
  }
  async decideAccessRequest(id: number, approve: boolean) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const r = this.db.requests.find((x) => x.id === id && x.patient_id === p.id && x.status === "pending");
    if (!r) fail(404, "not_found");
    r!.status = approve ? "approved" : "denied";
    if (approve) this.db.grants.push(this.grantRow({ patient_id: p.id, grantee_user_id: r!.doctor_id, reason: "consent", expires_at: addH(r!.hours) }));
    this.notify(r!.doctor_id, "access.request_decided", approve ? "access_approved" : "access_denied", this.fullName(p), { patient_id: p.id });
    this.log(u, "access.request_" + r!.status, { object_type: "access_request", object_id: id, patient_id: p.id });
    this.done(null);
  }
  async createShareToken(purpose: "doctor_access" | "emergency_view", hours: number) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b % 64]).join("");
    const t = { id: this.id(), patient_id: p.id, token: raw, purpose, hours: Math.max(1, Math.min(hours, 720)), expires_at: addH(SHARE_MINUTES / 60), used_at: null };
    this.db.tokens.push(t);
    this.log(u, "share_token.create", { object_type: "share_token", object_id: t.id, patient_id: p.id, details: { purpose } });
    // demo uses hash routing, so the link works from any sub-path (e.g. GitHub Pages)
    const base = typeof location !== "undefined" && location.protocol.startsWith("http") ? `${location.origin}${location.pathname}#` : "https://tjmedical.example.tj";
    return this.done({ token: raw, url: `${base}/qr/${raw}`, expires_at: t.expires_at, purpose });
  }
  async accessLog() {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    return this.db.audit.filter((e) => e.patient_id === p.id && e.actor_id !== u.id).reverse().slice(0, 100)
      .map((e) => ({ at: e.timestamp, actor: e.actor_name, role: e.actor_role, action: e.action, reason: e.details?.reason || "" }));
  }
  async reminders() { await this.net(); const u = this.need("citizen"); const p = this.myPatient(u); return this.db.reminders.filter((r) => r.patient_id === p.id && !r.deleted).map((r) => this.reminderOut(r)); }
  async createReminder(b: Partial<Reminder>) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    if (!String(b.title || "").trim()) fail(400, "fields_required", { fields: ["title"] });
    const r = { id: uuid(), patient_id: p.id, kind: b.kind || "other", title: String(b.title).trim(), times: (b.times || []).slice(0, 6),
      start_date: b.start_date || today(), end_date: b.end_date || null, active: true, version: 1, deleted: false, updated_at: nowIso() };
    this.db.reminders.push(r);
    return this.done(this.reminderOut(r));
  }
  async updateReminder(id: string, patch: Partial<Reminder>) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const r = this.db.reminders.find((x) => x.id === id && x.patient_id === p.id && !x.deleted);
    if (!r) fail(404, "not_found");
    for (const k of ["title", "times", "active", "end_date"] as const) if (k in patch) (r as Row)[k] = (patch as Row)[k];
    r!.version++; r!.updated_at = nowIso();
    return this.done(this.reminderOut(r!));
  }
  async deleteReminder(id: string) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const r = this.db.reminders.find((x) => x.id === id && x.patient_id === p.id);
    if (r) { r.deleted = true; r.version++; r.updated_at = nowIso(); }
    this.done(null);
  }
  async appointments(lang: Lang) { await this.net(); const u = this.need("citizen"); const p = this.myPatient(u); return this.db.appointments.filter((a) => a.patient_id === p.id).sort((a, b) => b.preferred_date.localeCompare(a.preferred_date)).map((a) => this.apptOut(a, lang)); }
  async createAppointment(b: { institution_id: number; preferred_date: string; preferred_time?: string; reason: string; specialty?: string }) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    if (!this.inst(Number(b.institution_id)) || !b.preferred_date || !String(b.reason || "").trim()) fail(400, "fields_required", { fields: ["institution_id", "preferred_date", "reason"] });
    const a = { id: uuid(), patient_id: p.id, institution_id: Number(b.institution_id), doctor_id: null, preferred_date: b.preferred_date,
      preferred_time: b.preferred_time || "", reason: b.reason.trim(), specialty: b.specialty || "", status: "requested", created_at: nowIso(), updated_at: nowIso(), version: 1 };
    this.db.appointments.push(a);
    this.log(u, "appointment.request", { object_type: "appointment", object_id: a.id, patient_id: p.id });
    return this.done(this.apptOut(a));
  }
  async cancelAppointment(id: string) {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const a = this.db.appointments.find((x) => x.id === id && x.patient_id === p.id);
    if (!a) fail(404, "not_found");
    a!.status = "cancelled"; a!.version++; a!.updated_at = nowIso();
    this.done(null);
  }
  async downloadPdf(): Promise<Blob> { return fail(501, "pdf_server_only"); }
  async downloadFhir() {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    this.log(u, "card.export_fhir", { object_type: "patient", object_id: p.id, patient_id: p.id });
    this.save();
    return new Blob([JSON.stringify(cardBundle(this.patientOut(p), this.current(p.id).map((r) => this.recordOut(r))), null, 1)], { type: "application/fhir+json" });
  }
  async downloadBackup() {
    await this.net();
    const u = this.need("citizen"); const p = this.myPatient(u);
    const data = { format: "tjmedical-backup/1", exported_at: nowIso(), patient: this.patientOut(p),
      records_all_versions: this.db.records.filter((r) => r.patient_id === p.id).map((r) => this.recordOut(r)),
      grants: this.db.grants.filter((g) => g.patient_id === p.id).map((g) => this.grantOut(g)),
      reminders: this.db.reminders.filter((r) => r.patient_id === p.id && !r.deleted).map((r) => this.reminderOut(r)) };
    this.log(u, "card.export_backup", { object_type: "patient", object_id: p.id, patient_id: p.id });
    this.save();
    return new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  }
  async recordHistory(groupId: string) {
    await this.net();
    const u = this.sessionUser();
    const versions = this.db.records.filter((r) => r.group_id === groupId).sort((a, b) => a.version - b.version);
    if (!versions.length) fail(404, "not_found");
    const dec = this.decide(u, versions[0].patient_id);
    if (!dec.allowed || !dec.sections.has(versions[0].section)) fail(403, "forbidden");
    this.log(u, "record.history", { object_type: "record", object_id: groupId, patient_id: versions[0].patient_id });
    return this.done(versions.map((v) => this.recordOut(v)));
  }
  async institutions(q = "", region = "") {
    await this.net();
    const lang = (this.currentLang() || "tj") as Lang;
    const s = q.trim().toLowerCase();
    return this.db.institutions.filter((i) => i.is_active && (!region || i.region === region) &&
      (!s || [i.name_tj, i.name_ru, i.name_en, i.district].some((x: string) => (x || "").toLowerCase().includes(s))))
      .map((i) => ({ id: i.id, name: i[`name_${lang}`] || i.name_tj, kind: i.kind, region: i.region, district: i.district, address: i.address, phone: i.phone, accepts_online_appointments: i.accepts_online_appointments }));
  }
  private currentLang() { try { return localStorage.getItem("tjm.lang"); } catch { return "tj"; } }
  async doctorsDirectory(q = "") {
    await this.net();
    this.sessionUser();
    const s = q.trim().toLowerCase();
    return this.db.doctors.filter((d) => this.licenseValid(d)).map((d) => ({ d, u: this.db.users.find((x) => x.id === d.user_id)! }))
      .filter(({ d, u }) => !s || [u.last_name, u.first_name, d.specialty, this.instName(d.institution_id)].some((x) => (x || "").toLowerCase().includes(s)))
      .map(({ d, u }) => ({ user_id: u.id, name: this.fullName(u), specialty: d.specialty, institution: { id: d.institution_id, name: this.instName(d.institution_id) } }));
  }
  async notifications() { await this.net(); const u = this.sessionUser(); return this.db.notices.filter((n) => n.user_id === u.id).slice(0, 50).map((n) => ({ ...n, read: !!n.read_at }) as Notice); }
  async readNotification(id: number) { await this.net(); const u = this.sessionUser(); const n = this.db.notices.find((x) => x.id === id && x.user_id === u.id); if (n && !n.read_at) n.read_at = nowIso(); this.done(null); }

  // ------------------------------------------------------------------ doctor
  async doctorPatients() {
    await this.net();
    const u = this.need("doctor"); const d = this.doctorOf(u.id);
    const seen = new Set<number>(); const out: PatientBrief[] = [];
    for (const g of [...this.db.grants].reverse()) {
      if (!this.live(g) || seen.has(g.patient_id)) continue;
      if (!(g.grantee_user_id === u.id || (g.grantee_user_id == null && g.grantee_institution_id === d?.institution_id))) continue;
      seen.add(g.patient_id);
      out.push({ ...this.brief(this.db.patients.find((p) => p.id === g.patient_id)!), grant: { reason: g.reason, expires_at: g.expires_at } });
    }
    return out;
  }
  async doctorSearch(q: string, birth_date = "") {
    await this.net();
    const u = this.need("doctor");
    if (!this.licenseValid(this.doctorOf(u.id))) fail(403, "license_not_valid");
    const v = q.replace(/[\s-]/g, "").toUpperCase();
    let rows: Row[] = [];
    if (/^TJM\d{12}$/.test(v)) rows = this.db.patients.filter((p) => p.card_number === v);
    else if (q.trim().length >= 2 && birth_date) rows = this.db.patients.filter((p) => p.last_name.toLowerCase() === q.trim().toLowerCase() && p.birth_date === birth_date);
    else fail(400, "search_needs_card_or_name_and_birth_date");
    this.log(u, "patient.search", { object_type: "patient_search", details: { results: rows.length } });
    return this.done(rows.slice(0, 10).map((p) => this.brief(p)));
  }
  async patientCard(id: number, lang: Lang) {
    await this.net();
    const u = this.need("doctor");
    const p = this.db.patients.find((x) => x.id === id);
    if (!p) fail(404, "not_found");
    const dec = this.decide(u, id);
    if (!dec.allowed) {
      this.log(u, "card.view_denied", { object_type: "patient", object_id: id, patient_id: id, details: { reason: dec.reason } });
      this.save();
      fail(403, "no_access", { reason: dec.reason, patient: this.brief(p!) });
    }
    this.log(u, "card.view", { object_type: "patient", object_id: id, patient_id: id, details: { reason: dec.reason } });
    return this.done(this.cardOut(p!, dec, lang));
  }
  async emergencyAccess(id: number, justification: string) {
    await this.net();
    const u = this.need("doctor");
    const p = this.db.patients.find((x) => x.id === id);
    if (!p) fail(404, "not_found");
    if (!this.licenseValid(this.doctorOf(u.id))) fail(403, "license_not_valid");
    if (String(justification || "").trim().length < 15) fail(400, "justification_required", { min_length: 15 });
    const g = this.grantRow({ patient_id: id, grantee_user_id: u.id, reason: "emergency", sections: EMERGENCY_SECTIONS, expires_at: addH(EMERGENCY_HOURS), justification: justification.trim() });
    this.db.grants.push(g);
    this.db.alerts.unshift({ id: this.id(), kind: "emergency_access", severity: "info", message: `Emergency access by ${this.fullName(u)} to card ${p!.card_number}`, ip: "demo-browser", created_at: nowIso(), resolved_at: null });
    this.notify(p!.user_id, "access.emergency", "emergency_access", this.fullName(u), { grant_id: g.id });
    this.log(u, "access.emergency", { object_type: "grant", object_id: g.id, patient_id: id, details: { reason: "break_glass" } });
    return this.done({ grant_id: g.id, expires_at: g.expires_at });
  }
  async requestAccess(id: number, reason: string, hours: number) {
    await this.net();
    const u = this.need("doctor");
    const p = this.db.patients.find((x) => x.id === id);
    if (!p) fail(404, "not_found");
    if (String(reason || "").trim().length < 5) fail(400, "reason_required");
    const r = { id: this.id(), doctor_id: u.id, patient_id: id, reason: reason.trim(), hours: hours || 72, status: "pending", created_at: nowIso() };
    this.db.requests.push(r);
    this.notify(p!.user_id, "access.request", "access_request", `${this.fullName(u)}: ${r.reason}`, { request_id: r.id });
    this.log(u, "access.request", { object_type: "access_request", object_id: r.id, patient_id: id });
    this.done(null);
  }
  async redeem(token: string) {
    await this.net();
    const u = this.need("doctor");
    if (!this.licenseValid(this.doctorOf(u.id))) fail(403, "license_not_valid");
    const raw = token.trim().split("/").pop() || "";
    const t = this.db.tokens.find((x) => x.token === raw);
    if (!t || t.expires_at <= nowIso() || (t.used_at && t.purpose === "doctor_access")) { this.log(u, "share_token.invalid", {}); this.save(); fail(410, "token_invalid_or_expired"); }
    const p = this.db.patients.find((x) => x.id === t!.patient_id)!;
    t!.used_at = nowIso();
    if (t!.purpose === "emergency_view") {
      this.log(u, "card.view_emergency_qr", { object_type: "patient", object_id: p.id, patient_id: p.id, details: { reason: "qr_emergency" } });
      return this.done({ purpose: t!.purpose, emergency: this.emergencyOut(p, "tj") });
    }
    const g = this.grantRow({ patient_id: p.id, grantee_user_id: u.id, reason: "qr", expires_at: addH(t!.hours) });
    this.db.grants.push(g);
    this.notify(p.user_id, "access.granted_qr", "access_granted_qr", this.fullName(u), { grant_id: g.id });
    this.log(u, "access.qr_redeem", { object_type: "grant", object_id: g.id, patient_id: p.id });
    return this.done({ purpose: t!.purpose, patient: this.brief(p) });
  }
  private writeCheck(u: Row, pid: number, section: Section) {
    const dec = this.decide(u, pid);
    if (!dec.allowed || !dec.writable.has(section)) {
      this.log(u, "record.write_denied", { object_type: "patient", object_id: pid, patient_id: pid, details: { reason: dec.reason, section } });
      this.save();
      fail(403, "no_write_access", { reason: dec.reason });
    }
  }
  private createRecord(u: Row, pid: number, section: Section, data: Row, code?: string | null, clientOp = "") {
    const clean = validate(section, data, code);
    const d = this.doctorOf(u.id)!;
    const rec = this.recordRow({ patient_id: pid, section, data: clean, code: code || null, author_id: u.id, institution_id: d.institution_id, created_at: nowIso(), client_op_id: clientOp });
    this.db.records.push(rec);
    this.log(u, "record.create", { object_type: "record", object_id: rec.group_id, patient_id: pid, details: { section, version: 1 } });
    const p = this.db.patients.find((x) => x.id === pid)!;
    const kinds: Partial<Record<Section, string>> = { medication: "prescription", lab_result: "lab_result", vaccination: "vaccination", diagnostic: "diagnostic", visit: "visit" };
    if (kinds[section]) this.notify(p.user_id, `record.${kinds[section]}`, kinds[section]!, rec.display || "", { record_id: rec.group_id, section });
    if (section === "medication" && Array.isArray(clean.times) && clean.times.length)
      this.db.reminders.push({ id: uuid(), patient_id: pid, kind: "medication", title: `${clean.name} ${clean.dose}`, times: clean.times, start_date: clean.start, end_date: clean.end || null, active: true, version: 1, deleted: false, updated_at: nowIso() });
    if (section === "vaccination" && clean.next_due)
      this.db.reminders.push({ id: uuid(), patient_id: pid, kind: "vaccination", title: clean.vaccine, times: ["09:00"], start_date: clean.next_due, end_date: clean.next_due, active: true, version: 1, deleted: false, updated_at: nowIso() });
    return rec;
  }
  async addRecord(patientId: number, b: { section: Section; data: Row; code?: string | null }) {
    await this.net();
    const u = this.need("doctor");
    if (!this.db.patients.some((p) => p.id === patientId)) fail(404, "not_found");
    if (!SECTIONS.includes(b.section)) fail(400, "section_invalid");
    this.writeCheck(u, patientId, b.section);
    return this.done(this.recordOut(this.createRecord(u, patientId, b.section, b.data, b.code)));
  }
  private correct(u: Row, groupId: string, data: Row | null, reason: string, withdraw: boolean, baseVersion?: number, code?: string | null) {
    const cur = this.db.records.find((r) => r.group_id === groupId && r.is_current);
    if (!cur) fail(404, "not_found");
    this.writeCheck(u, cur!.patient_id, cur!.section);
    if (baseVersion !== undefined && baseVersion !== cur!.version) fail(409, "version_conflict", { current: this.recordOut(cur!) });
    if (cur!.status === "entered_in_error") fail(409, "versioning", { detail: "record was withdrawn as entered-in-error" });
    if (String(reason || "").trim().length < 5) fail(409, "versioning", { detail: "a reason of at least 5 characters is required" });
    const clean = withdraw ? cur!.data : validate(cur!.section, data || {}, code ?? cur!.code);
    if (!withdraw && canonical(clean) === canonical(cur!.data) && (code ?? cur!.code) === cur!.code) fail(409, "versioning", { detail: "no changes" });
    cur!.is_current = false;
    const d = this.doctorOf(u.id)!;
    const rec = this.recordRow({ group_id: cur!.group_id, version: cur!.version + 1, patient_id: cur!.patient_id, section: cur!.section,
      status: withdraw ? "entered_in_error" : "final", data: clean, code: code ?? cur!.code, author_id: u.id, institution_id: d.institution_id,
      created_at: nowIso(), change_reason: reason.trim() });
    this.db.records.push(rec);
    this.log(u, withdraw ? "record.withdraw" : "record.correct", { object_type: "record", object_id: rec.group_id, patient_id: rec.patient_id, details: { version: rec.version, reason: reason.slice(0, 200) } });
    return rec;
  }
  async correctRecord(groupId: string, b: { data?: Row; reason: string; base_version?: number; code?: string | null }) {
    await this.net();
    const u = this.need("doctor");
    return this.done(this.recordOut(this.correct(u, groupId, b.data || {}, b.reason, false, b.base_version, b.code)));
  }
  async withdrawRecord(groupId: string, reason: string) {
    await this.net();
    const u = this.need("doctor");
    return this.done(this.recordOut(this.correct(u, groupId, null, reason, true)));
  }
  async uploadAttachment(patientId: number, file: File, title: string) {
    await this.net();
    const u = this.need("doctor");
    this.writeCheck(u, patientId, "document");
    if (file.size > 10 * 1024 * 1024) fail(400, "file_too_large");
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) fail(400, "file_type_not_allowed");
    // the demo keeps only metadata; the server stores the file encrypted (AES-256-GCM) in S3 storage
    return this.done(this.recordOut(this.createRecord(u, patientId, "document", { title: title || file.name, doc_type: "upload", mime: file.type, size: file.size })));
  }
  async icd10(q: string) {
    await this.net();
    const lang = (this.currentLang() || "tj") as Lang;
    const idx = { tj: 1, ru: 2, en: 3 }[lang] || 1;
    const s = q.trim().toLowerCase();
    return this.db.icd10.filter((c) => !s || c[0].toLowerCase().startsWith(s) || c[1].toLowerCase().includes(s) || c[2].toLowerCase().includes(s) || c[3].toLowerCase().includes(s))
      .slice(0, 30).map((c) => ({ code: c[0], title: c[idx], icd11: c[4] }));
  }
  async doctorAppointments(lang: Lang) {
    await this.net();
    const u = this.need("doctor"); const d = this.doctorOf(u.id);
    return this.db.appointments.filter((a) => ["requested", "confirmed"].includes(a.status) && (a.doctor_id === u.id || (a.doctor_id == null && a.institution_id === d?.institution_id)))
      .sort((a, b) => a.preferred_date.localeCompare(b.preferred_date)).map((a) => this.apptOut(a, lang));
  }

  // ------------------------------------------------------------------ institution
  private myInst(u: Row) { const i = this.inst(u.institution_id); if (!i) fail(403, "permission_denied"); return i!; }
  private instDoctorOut(d: Row) {
    const u = this.db.users.find((x) => x.id === d.user_id)!;
    return { id: d.id, user_id: u.id, name: this.fullName(u), username: u.username, phone: u.phone, specialty: d.specialty, license_number: d.license_number,
      license_verified: d.license_verified, license_expires: d.license_expires, is_active: d.is_active && u.is_active, license_valid: this.licenseValid(d) };
  }
  async instOverview() {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const docs = this.db.doctors.filter((d) => d.institution_id === i.id);
    const week = new Date(Date.now() - 7 * 864e5).toISOString();
    return { institution: { id: i.id, name: i[`name_${(this.currentLang() || "tj")}`] || i.name_tj, region: i.region, kind: i.kind },
      doctors_total: docs.length, doctors_active: docs.filter((d) => this.licenseValid(d)).length,
      patients_registered: this.db.patients.filter((p) => p.primary_institution_id === i.id).length,
      identity_queue: this.db.users.filter((x) => x.role === "citizen" && x.identity_status === "pending" && x.institution_id === i.id).length,
      appointments_open: this.db.appointments.filter((a) => a.institution_id === i.id && ["requested", "confirmed"].includes(a.status)).length,
      records_last_7_days: this.db.records.filter((r) => r.institution_id === i.id && r.created_at >= week).length,
      emergency_to_review: this.db.grants.filter((g) => g.reason === "emergency" && !g.reviewed_at && this.doctorOf(g.grantee_user_id)?.institution_id === i.id).length };
  }
  async instDoctors() { await this.net(); const u = this.need("institution_admin"); const i = this.myInst(u); return this.db.doctors.filter((d) => d.institution_id === i.id).map((d) => this.instDoctorOut(d)); }
  async instCreateDoctor(b: Row) {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const missing = ["username", "phone", "first_name", "last_name", "specialty", "license_number", "password"].filter((f) => !String(b[f] || "").trim());
    if (missing.length) fail(400, "fields_required", { fields: missing });
    if (this.db.users.some((x) => x.username === b.username.trim())) fail(409, "username_taken");
    if (this.db.doctors.some((d) => d.license_number === b.license_number.trim())) fail(409, "license_taken");
    if (String(b.password).length < 10) fail(400, "password_weak");
    const nu = { id: this.id(), username: b.username.trim(), role: "doctor", phone: normPhone(b.phone), email: "", first_name: b.first_name.trim(), last_name: b.last_name.trim(),
      patronymic: (b.patronymic || "").trim(), language: "tj", institution_id: i.id, is_active: true, phone_verified: true, identity_status: "none",
      pw: pwHash(b.password), failed: 0, locked_until: null, last_login: null, date_joined: nowIso(), mfa_method: "sms" };
    this.db.users.push(nu);
    const d = { id: this.id(), user_id: nu.id, institution_id: i.id, specialty: b.specialty.trim(), license_number: b.license_number.trim(), license_verified: !!b.license_verified, license_expires: b.license_expires || null, is_active: true };
    this.db.doctors.push(d);
    this.log(u, "staff.doctor_create", { object_type: "doctor", object_id: d.id });
    return this.done(this.instDoctorOut(d));
  }
  async instUpdateDoctor(id: number, patch: Row) {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const d = this.db.doctors.find((x) => x.id === id && x.institution_id === i.id);
    if (!d) fail(404, "not_found");
    for (const k of ["license_verified", "is_active", "license_expires", "specialty"]) if (k in patch) d![k] = patch[k];
    if (patch.is_active === false) this.db.devices.filter((x) => x.user_id === d!.user_id && !x.revoked_at).forEach((x) => { x.revoked_at = nowIso(); });
    this.log(u, "staff.doctor_update", { object_type: "doctor", object_id: id, details: patch });
    return this.done(this.instDoctorOut(d!));
  }
  async identityQueue() {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    return this.db.users.filter((x) => x.role === "citizen" && x.identity_status === "pending" && (x.institution_id === i.id || !x.institution_id))
      .map((x) => ({ user_id: x.id, name: this.fullName(x), phone: x.phone, birth_date: x.birth_date, sex: x.sex, registered_at: x.date_joined }));
  }
  async verifyIdentity(userId: number, b: Row) {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const c = this.db.users.find((x) => x.id === userId && x.role === "citizen" && x.identity_status === "pending");
    if (!c) fail(404, "not_found");
    if (b.approve === false) { c!.identity_status = "rejected"; this.log(u, "identity.reject", { object_type: "user", object_id: userId }); return this.done({ status: "rejected" }); }
    if (!String(b.document_number || "").trim()) fail(400, "fields_required", { fields: ["document_number"] });
    const p = { id: this.id(), user_id: c!.id, card_number: newCard(), first_name: c!.first_name, last_name: c!.last_name, patronymic: c!.patronymic,
      birth_date: c!.birth_date, sex: c!.sex || "male", phone: c!.phone, email: c!.email || "", address: b.address || "", blood_type: b.blood_type || "",
      emergency_contact_name: "", emergency_contact_phone: "", primary_institution_id: i.id, identity_verified_at: nowIso(), public_emergency_enabled: false };
    this.db.patients.push(p);
    c!.identity_status = "verified";
    this.db.grants.push(this.grantRow({ patient_id: p.id, grantee_institution_id: i.id, reason: "treating" }));
    this.notify(c!.id, "identity.verified", "identity_verified", p.card_number);
    this.log(u, "identity.verify", { object_type: "patient", object_id: p.id, patient_id: p.id, details: { method: `in_person:${b.document_type || "passport"}` } });
    return this.done({ status: "verified", card_number: p.card_number });
  }
  async instAppointments(lang: Lang) { await this.net(); const u = this.need("institution_admin"); const i = this.myInst(u); return this.db.appointments.filter((a) => a.institution_id === i.id).sort((a, b) => b.preferred_date.localeCompare(a.preferred_date)).map((a) => this.apptOut(a, lang)); }
  async instUpdateAppointment(id: string, b: Row) {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const a = this.db.appointments.find((x) => x.id === id && x.institution_id === i.id);
    if (!a) fail(404, "not_found");
    if (!["confirmed", "cancelled", "completed"].includes(b.status)) fail(400, "status_invalid");
    if (b.doctor_user_id) a!.doctor_id = Number(b.doctor_user_id);
    if (b.preferred_date) a!.preferred_date = b.preferred_date;
    if (b.preferred_time) a!.preferred_time = b.preferred_time;
    a!.status = b.status; a!.version++; a!.updated_at = nowIso();
    const p = this.db.patients.find((x) => x.id === a!.patient_id)!;
    this.notify(p.user_id, `appointment.${b.status}`, `appointment_${b.status}`, `${a!.preferred_date} ${a!.preferred_time}`, { appointment_id: id });
    return this.done(this.apptOut(a!));
  }
  async emergencyReviews() {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    return this.db.grants.filter((g) => g.reason === "emergency" && this.doctorOf(g.grantee_user_id)?.institution_id === i.id).reverse().map((g) => ({
      id: g.id, doctor: this.fullName(this.db.users.find((x) => x.id === g.grantee_user_id)!), patient_card: this.db.patients.find((p) => p.id === g.patient_id)!.card_number,
      justification: g.justification, created_at: g.created_at, expires_at: g.expires_at, reviewed_at: g.reviewed_at, review_outcome: g.review_outcome }));
  }
  async emergencyReview(id: number, outcome: "justified" | "unjustified") {
    await this.net();
    const u = this.need("institution_admin"); const i = this.myInst(u);
    const g = this.db.grants.find((x) => x.id === id && x.reason === "emergency" && this.doctorOf(x.grantee_user_id)?.institution_id === i.id);
    if (!g) fail(404, "not_found");
    g!.reviewed_at = nowIso(); g!.review_outcome = outcome;
    if (outcome === "unjustified") this.db.alerts.unshift({ id: this.id(), kind: "emergency_unjustified", severity: "critical", message: `Emergency access #${id} judged unjustified`, ip: null, created_at: nowIso(), resolved_at: null });
    this.log(u, "access.emergency_review", { object_type: "grant", object_id: id, patient_id: g!.patient_id, details: { outcome } });
    this.done(null);
  }

  // ------------------------------------------------------------------ national
  async nationalStats() {
    await this.net();
    this.need("national_admin", "super_admin");
    const now = Date.now(), d30 = new Date(now - 30 * 864e5).toISOString(), d1 = new Date(now - 864e5).toISOString();
    const byRegion: Record<string, number> = {};
    for (const p of this.db.patients) { const r = this.inst(p.primary_institution_id)?.region || "unknown"; byRegion[r] = (byRegion[r] || 0) + 1; }
    const bySection: Record<string, number> = {};
    for (const r of this.db.records) if (r.is_current) bySection[r.section] = (bySection[r.section] || 0) + 1;
    const act: Record<string, number> = {};
    for (const e of this.db.audit) if (e.timestamp >= d30 && ["auth.login", "card.view", "card.view_own", "record.create"].includes(e.action)) { const k = e.timestamp.slice(0, 10) + "|" + e.action; act[k] = (act[k] || 0) + 1; }
    return {
      citizens_registered: this.db.users.filter((u) => u.role === "citizen" && u.phone_verified).length,
      citizens_verified: this.db.users.filter((u) => u.role === "citizen" && u.identity_status === "verified").length,
      patients_total: this.db.patients.length, institutions_total: this.db.institutions.length,
      institutions_active: this.db.institutions.filter((i) => i.is_active).length, doctors_total: this.db.doctors.length,
      doctors_active: this.db.doctors.filter((d) => this.licenseValid(d)).length,
      records_total: this.db.records.filter((r) => r.is_current).length, records_last_30_days: this.db.records.filter((r) => r.created_at >= d30).length,
      appointments_open: this.db.appointments.filter((a) => ["requested", "confirmed"].includes(a.status)).length,
      active_sessions: this.db.devices.filter((d) => !d.revoked_at && d.last_seen_at >= d1).length,
      emergency_access_30_days: this.db.grants.filter((g) => g.reason === "emergency" && g.created_at >= d30).length,
      // the server suppresses groups smaller than 5; the demo has tiny numbers, so counts are shown as-is
      patients_by_region: Object.entries(byRegion).map(([region, count]) => ({ region, count })),
      records_by_section: bySection,
      activity_30_days: Object.entries(act).map(([k, count]) => ({ day: k.split("|")[0], action: k.split("|")[1], count })).sort((a, b) => a.day.localeCompare(b.day)),
      sync: { ops_24h: this.db.syncops.filter((o) => o.at >= d1).length, conflicts_24h: this.db.syncerrors.filter((o) => o.at >= d1 && o.status === "conflict").length, rejected_24h: this.db.syncerrors.filter((o) => o.at >= d1 && o.status === "rejected").length },
      security_open_alerts: this.db.alerts.filter((a) => !a.resolved_at).length, generated_at: nowIso(),
    };
  }
  async systemHealth() {
    await this.net();
    this.need("national_admin", "super_admin");
    const used = JSON.stringify(this.db).length;
    return { database: true, cache: true, db_vendor: "browser-demo", disk_free_gb: 0, disk_used_pct: Math.round(used / 50000), version: "1.0.0-prototype (demo)", python: "—", time: nowIso(), debug: true };
  }
  async nationalInstitutions(lang: Lang) {
    await this.net();
    this.need("national_admin", "super_admin");
    return this.db.institutions.map((i) => ({ id: i.id, name: i[`name_${lang}`] || i.name_tj, name_tj: i.name_tj, name_ru: i.name_ru, name_en: i.name_en, kind: i.kind, region: i.region, district: i.district,
      address: i.address, phone: i.phone, license_number: i.license_number, is_active: i.is_active, accepts_online_appointments: i.accepts_online_appointments,
      doctors: this.db.doctors.filter((d) => d.institution_id === i.id).length }));
  }
  async createInstitution(b: Row) {
    await this.net();
    const u = this.need("national_admin", "super_admin");
    const missing = ["name_tj", "kind", "region", "license_number"].filter((f) => !String(b[f] || "").trim());
    if (missing.length) fail(400, "fields_required", { fields: missing });
    if (this.db.institutions.some((i) => i.license_number === b.license_number)) fail(409, "license_taken");
    const i = { id: this.id(), key: "", name_tj: b.name_tj, name_ru: b.name_ru || "", name_en: b.name_en || "", kind: b.kind, region: b.region, district: b.district || "", address: b.address || "", phone: b.phone || "", license_number: b.license_number, is_active: true, accepts_online_appointments: true };
    this.db.institutions.push(i);
    this.log(u, "registry.institution_create", { object_type: "institution", object_id: i.id });
    return this.done({ ...i, name: i.name_tj, doctors: 0 });
  }
  async updateInstitution(id: number, patch: Row) {
    await this.net();
    const u = this.need("national_admin", "super_admin");
    const i = this.inst(id);
    if (!i) fail(404, "not_found");
    for (const k of ["name_tj", "name_ru", "name_en", "district", "address", "phone", "is_active", "accepts_online_appointments"]) if (k in patch) i![k] = patch[k];
    this.log(u, "registry.institution_update", { object_type: "institution", object_id: id, details: patch });
    return this.done({ ...i!, name: i!.name_tj } as any);
  }
  async nationalDoctors() {
    await this.net();
    this.need("national_admin", "super_admin");
    return this.db.doctors.map((d) => { const u = this.db.users.find((x) => x.id === d.user_id)!; return { id: d.id, name: this.fullName(u), specialty: d.specialty, institution: this.instName(d.institution_id), license_number: d.license_number, license_valid: this.licenseValid(d), is_active: d.is_active }; });
  }
  async setDoctorActive(id: number, active: boolean) {
    await this.net();
    const u = this.need("national_admin", "super_admin");
    const d = this.db.doctors.find((x) => x.id === id);
    if (!d) fail(404, "not_found");
    d!.is_active = active;
    if (!active) this.db.devices.filter((x) => x.user_id === d!.user_id && !x.revoked_at).forEach((x) => { x.revoked_at = nowIso(); });
    this.log(u, "staff.doctor_set_active", { object_type: "doctor", object_id: id, details: { is_active: active } });
    this.done(null);
  }
  async securityAlerts(openOnly = false) { await this.net(); this.need("national_admin", "super_admin"); return this.db.alerts.filter((a) => !openOnly || !a.resolved_at).slice(0, 100) as any; }
  async resolveAlert(id: number) { await this.net(); const u = this.need("national_admin", "super_admin"); const a = this.db.alerts.find((x) => x.id === id); if (a && !a.resolved_at) a.resolved_at = nowIso(); this.log(u, "security.alert_resolve", { object_type: "alert", object_id: id }); this.done(null); }

  // ------------------------------------------------------------------ super admin
  private staffOut(u: Row) { return { id: u.id, username: u.username, role: u.role, name: this.fullName(u), phone: u.phone, institution: u.institution_id ? this.instName(u.institution_id) : null, is_active: u.is_active, locked_until: u.locked_until && u.locked_until > nowIso() ? u.locked_until : null, last_login: u.last_login, mfa_method: u.mfa_method }; }
  async staffUsers() { await this.net(); this.need("super_admin"); return this.db.users.filter((u) => u.role !== "citizen").map((u) => this.staffOut(u)); }
  async createStaffUser(b: Row) {
    await this.net();
    const me = this.need("super_admin");
    if (!["institution_admin", "national_admin", "super_admin"].includes(b.role)) fail(400, "role_invalid");
    const missing = ["username", "password", "phone", "first_name", "last_name"].filter((f) => !String(b[f] || "").trim());
    if (b.role === "institution_admin" && !b.institution_id) missing.push("institution_id");
    if (missing.length) fail(400, "fields_required", { fields: missing });
    if (this.db.users.some((x) => x.username === b.username.trim())) fail(409, "username_taken");
    if (String(b.password).length < 10) fail(400, "password_weak");
    const u = { id: this.id(), username: b.username.trim(), role: b.role, phone: normPhone(b.phone), email: "", first_name: b.first_name, last_name: b.last_name, patronymic: "",
      language: "tj", institution_id: b.institution_id ? Number(b.institution_id) : null, is_active: true, phone_verified: true, identity_status: "none", pw: pwHash(b.password),
      failed: 0, locked_until: null, last_login: null, date_joined: nowIso(), mfa_method: "sms" };
    this.db.users.push(u);
    this.log(me, "staff.user_create", { object_type: "user", object_id: u.id, details: { role: b.role } });
    return this.done(this.staffOut(u));
  }
  async updateStaffUser(id: number, patch: Row) {
    await this.net();
    const me = this.need("super_admin");
    const u = this.db.users.find((x) => x.id === id && x.role !== "citizen");
    if (!u) fail(404, "not_found");
    if (u!.id === me.id && patch.is_active === false) fail(400, "cannot_deactivate_self");
    if ("is_active" in patch) { u!.is_active = !!patch.is_active; if (!u!.is_active) this.db.devices.filter((d) => d.user_id === id && !d.revoked_at).forEach((d) => { d.revoked_at = nowIso(); }); }
    if (patch.unlock) { u!.locked_until = null; u!.failed = 0; }
    this.log(me, "staff.user_update", { object_type: "user", object_id: id, details: patch });
    return this.done(this.staffOut(u!));
  }
  async auditList(params: { action?: string } = {}) {
    await this.net();
    this.need("super_admin");
    return this.db.audit.filter((e) => !params.action || e.action.startsWith(params.action)).slice(-200).reverse()
      .map((e) => ({ seq: e.seq, at: e.timestamp, actor: e.actor_name, role: e.actor_role, action: e.action, object: e.object_type ? `${e.object_type}:${e.object_id}` : "", patient_ref: e.patient_id, ip: e.ip, hash: e.hash.slice(0, 16) }));
  }
  async auditVerify() { await this.net(); const u = this.need("super_admin"); const r = this.verifyChain(); this.log(u, "audit.verify", { details: { ok: r.ok, checked: r.checked } }); return this.done(r); }
  /** Demo only: corrupt one audit entry to show that verification detects tampering. */
  tamperAuditForDemo() { const e = this.db.audit[Math.floor(this.db.audit.length / 2)]; if (e) { e.action = e.action + ".edited"; this.save(); } }
  async securityOverview() {
    await this.net();
    this.need("super_admin");
    const d1 = new Date(Date.now() - 864e5).toISOString();
    return { failed_logins_24h: this.db.attempts.filter((a) => !a.ok && a.at >= d1).length, successful_logins_24h: this.db.attempts.filter((a) => a.ok && a.at >= d1).length,
      locked_accounts: this.db.users.filter((u) => u.locked_until && u.locked_until > nowIso()).length, active_devices: this.db.devices.filter((d) => !d.revoked_at).length,
      open_alerts: this.db.alerts.filter((a) => !a.resolved_at).length,
      settings: { mode: "browser demo", password_hasher: "Argon2id (server)", access_token_minutes: 15, otp_exposed_for_testing: true, sms_backend: "demo", storage: "localStorage (demo)" } };
  }

  // ------------------------------------------------------------------ sync
  async syncPull(cursor?: string) {
    await this.net();
    const u = this.sessionUser();
    const out: any = { cursor: nowIso(), full: !cursor, records: [], reminders: [], appointments: [], notifications: [], patient: null };
    const p = u.role === "citizen" ? this.patientOfUser(u.id) : null;
    if (p && u.identity_status === "verified") {
      out.records = this.db.records.filter((r) => r.patient_id === p.id && (cursor ? r.created_at > cursor : r.is_current)).map((r) => this.recordOut(r));
      out.reminders = this.db.reminders.filter((r) => r.patient_id === p.id && (cursor ? r.updated_at > cursor : !r.deleted)).map((r) => this.reminderOut(r));
      out.appointments = this.db.appointments.filter((a) => a.patient_id === p.id && (!cursor || a.updated_at > cursor)).map((a) => this.apptOut(a));
      out.patient = this.patientOut(p);
      out.emergency = this.emergencyOut(p, "tj");
    }
    out.notifications = this.db.notices.filter((n) => n.user_id === u.id && (!cursor || n.created_at > cursor)).map((n) => ({ ...n, read: !!n.read_at }));
    return out;
  }
  async syncPush(ops: SyncOp[]): Promise<SyncResult[]> {
    await this.net();
    const u = this.sessionUser();
    const results: SyncResult[] = [];
    for (const op of ops) {
      const prior = this.db.syncops.find((o) => o.user_id === u.id && o.client_op_id === op.client_op_id);
      if (prior) { results.push({ client_op_id: op.client_op_id, status: "duplicate", ...prior.result }); continue; }
      let res: SyncResult;
      try { res = this.applyOp(u, op); } catch (e: any) { res = { client_op_id: op.client_op_id, status: "rejected", reason: e?.code || String(e) }; }
      if (res.status === "applied") this.db.syncops.push({ user_id: u.id, client_op_id: op.client_op_id, result: { data: res.data, version: res.version }, at: nowIso() });
      else this.db.syncerrors.push({ user_id: u.id, client_op_id: op.client_op_id, status: res.status, reason: res.reason, at: nowIso() });
      results.push(res);
    }
    return this.done(results);
  }
  private applyOp(u: Row, op: SyncOp): SyncResult {
    const id = op.client_op_id;
    if (op.entity === "reminder" && u.role === "citizen") {
      const p = this.myPatient(u);
      const row = this.db.reminders.find((r) => r.id === op.entity_id && r.patient_id === p.id);
      if (op.kind === "create") {
        if (row) return { client_op_id: id, status: "rejected", reason: "entity already exists" };
        const r = { id: op.entity_id || uuid(), patient_id: p.id, kind: op.payload?.kind || "other", title: op.payload?.title || "—", times: op.payload?.times || [],
          start_date: today(), end_date: null, active: op.payload?.active !== false, version: 1, deleted: false, updated_at: nowIso() };
        this.db.reminders.push(r);
        return { client_op_id: id, status: "applied", data: this.reminderOut(r), version: 1 };
      }
      if (!row || row.deleted) return { client_op_id: id, status: "rejected", reason: "entity not found or deleted" };
      if (op.base_version === row.version) {
        if (op.kind === "delete") row.deleted = true; else Object.assign(row, op.payload);
        row.version++; row.updated_at = nowIso();
        return { client_op_id: id, status: "applied", data: this.reminderOut(row), version: row.version };
      }
      if (op.kind === "update" && op.base_snapshot) {
        const base = op.base_snapshot, local = { ...base, ...op.payload }, remote: Row = { title: row.title, times: row.times, active: row.active };
        const conflicts: string[] = []; const merged = { ...remote };
        for (const k of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
          const b = canonical(base[k]), l = canonical((local as Row)[k]), r = canonical(remote[k]);
          if (l === r) continue;
          if (l !== b && r === b) (merged as Row)[k] = (local as Row)[k];
          else if (l !== b && r !== b) conflicts.push(k);
        }
        if (!conflicts.length) { Object.assign(row, merged); row.version++; row.updated_at = nowIso(); return { client_op_id: id, status: "applied", reason: "auto-merged", data: this.reminderOut(row), version: row.version }; }
        return { client_op_id: id, status: "conflict", reason: "concurrent edits", data: this.reminderOut(row), version: row.version, conflicting_fields: conflicts.sort() };
      }
      return { client_op_id: id, status: "conflict", reason: "server version changed", data: this.reminderOut(row), version: row.version };
    }
    if (op.entity === "appointment" && op.kind === "create" && u.role === "citizen") {
      const p = this.myPatient(u); const b = op.payload || {};
      if (!this.inst(Number(b.institution_id)) || !b.preferred_date || !b.reason) return { client_op_id: id, status: "rejected", reason: "invalid appointment" };
      const a = { id: uuid(), patient_id: p.id, institution_id: Number(b.institution_id), doctor_id: null, preferred_date: b.preferred_date, preferred_time: b.preferred_time || "",
        reason: b.reason, specialty: b.specialty || "", status: "requested", created_at: nowIso(), updated_at: nowIso(), version: 1 };
      this.db.appointments.push(a);
      return { client_op_id: id, status: "applied", data: { id: a.id }, version: 1 };
    }
    if (op.entity === "notification_read") {
      const n = this.db.notices.find((x) => x.id === Number(op.entity_id) && x.user_id === u.id);
      if (n && !n.read_at) n.read_at = nowIso();
      return { client_op_id: id, status: "applied" };
    }
    if (op.entity === "record" && u.role === "doctor") {
      if (op.kind === "create") {
        const pid = Number(op.payload?.patient_id), section = op.payload?.section as Section;
        const dec = this.decide(u, pid);
        if (!dec.allowed || !dec.writable.has(section)) return { client_op_id: id, status: "rejected", reason: "permission denied" };
        const rec = this.createRecord(u, pid, section, op.payload?.data || {}, op.payload?.code, id);
        return { client_op_id: id, status: "applied", data: this.recordOut(rec), version: 1 };
      }
      if (op.kind === "update") {
        const cur = this.db.records.find((r) => r.group_id === op.entity_id && r.is_current);
        if (!cur) return { client_op_id: id, status: "rejected", reason: "record not found" };
        if (cur.version !== op.base_version) return { client_op_id: id, status: "conflict", reason: "record changed on server", data: this.recordOut(cur), version: cur.version };
        const rec = this.correct(u, cur.group_id, { ...cur.data, ...(op.payload?.data || {}) }, op.payload?.reason || "", false, op.base_version);
        return { client_op_id: id, status: "applied", data: this.recordOut(rec), version: rec.version };
      }
    }
    return { client_op_id: id, status: "rejected", reason: "unsupported operation" };
  }

  async qrInfo(token: string) {
    await this.net();
    const t = this.db.tokens.find((x) => x.token === token);
    if (!t || t.expires_at <= nowIso() || (t.used_at && t.purpose === "doctor_access")) fail(410, "token_invalid_or_expired");
    const out: any = { valid: true, purpose: t!.purpose, expires_at: t!.expires_at };
    const p = this.db.patients.find((x) => x.id === t!.patient_id)!;
    if (t!.purpose === "emergency_view" && p.public_emergency_enabled) {
      out.public_emergency = { blood_type: p.blood_type, critical_allergies: this.current(p.id).filter((r) => r.section === "allergy" && ["high", "critical"].includes(r.data.severity)).map((r) => r.data.substance), emergency_contact: p.emergency_contact_phone };
      this.log(null, "card.public_emergency_view", { object_type: "share_token", object_id: t!.id, patient_id: p.id });
      this.save();
    }
    return out;
  }

  /** Demo helper for the login page. */
  demoAccounts() {
    return { password: PW, citizens: this.db.users.filter((u) => u.role === "citizen").map((u) => ({ username: u.username, name: this.fullName(u), status: u.identity_status })),
      staff: this.db.users.filter((u) => u.role !== "citizen").map((u) => ({ username: u.username, name: this.fullName(u), role: u.role, institution_id: u.institution_id || null })) };
  }
}
