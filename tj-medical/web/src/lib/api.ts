// API contract + HTTP implementation (talks to the Django backend at /api/v1).
// The same interface is implemented in-browser by src/mock/mockApi.ts for the offline demo.
import {
  AccessLogEntry, AccessRequest, ApiError, Appointment, AuditRow, Card, Device, DoctorBrief, Emergency, EmergencyReview,
  Grant, IdentityItem, InstDoctor, InstOverview, Institution, Lang, LoginStep, MedRecord, NatDoctor, NationalStats,
  Notice, PatientBrief, PullResult, Reminder, SecurityAlert, SecurityOverview, Section, SessionInfo, StaffUser, SyncOp,
  SyncResult, SystemHealth, User,
} from "./types";

export interface Api {
  mode: "http" | "mock";
  onAuthLost?: () => void;
  // auth
  registerStart(body: Record<string, any>): Promise<{ challenge_id: string; phone_hint: string; dev_code?: string }>;
  registerVerify(challenge_id: string, code: string): Promise<{ status: string }>;
  login(body: { username: string; password: string; portal: "citizen" | "staff"; device_name: string; platform: string }): Promise<LoginStep>;
  loginVerify(challenge_id: string, code: string): Promise<SessionInfo>;
  restore(): Promise<User | null>;
  logout(): Promise<void>;
  resetStart(username: string): Promise<{ challenge_id: string; dev_code?: string }>;
  resetConfirm(challenge_id: string, code: string, new_password: string): Promise<void>;
  changePassword(old_password: string, new_password: string): Promise<void>;
  updateMe(patch: { language?: Lang; email?: string }): Promise<User>;
  devices(): Promise<Device[]>;
  revokeDevice(id: string): Promise<void>;
  // citizen
  myCard(lang: Lang): Promise<Card>;
  myEmergency(lang: Lang): Promise<Emergency>;
  updateProfile(patch: Record<string, any>): Promise<void>;
  myAccess(): Promise<Grant[]>;
  grantAccess(body: { doctor_user_id: number; hours: number; sections?: Section[] | null; can_write?: boolean }): Promise<Grant>;
  revokeAccess(id: number): Promise<void>;
  accessRequests(): Promise<AccessRequest[]>;
  decideAccessRequest(id: number, approve: boolean): Promise<void>;
  createShareToken(purpose: "doctor_access" | "emergency_view", hours: number): Promise<{ token: string; url: string; expires_at: string; purpose: string }>;
  accessLog(): Promise<AccessLogEntry[]>;
  reminders(): Promise<Reminder[]>;
  createReminder(body: Partial<Reminder>): Promise<Reminder>;
  updateReminder(id: string, patch: Partial<Reminder>): Promise<Reminder>;
  deleteReminder(id: string): Promise<void>;
  appointments(lang: Lang): Promise<Appointment[]>;
  createAppointment(body: { institution_id: number; preferred_date: string; preferred_time?: string; reason: string; specialty?: string }): Promise<Appointment>;
  cancelAppointment(id: string): Promise<void>;
  downloadPdf(lang: Lang): Promise<Blob>;
  downloadFhir(): Promise<Blob>;
  downloadBackup(): Promise<Blob>;
  recordHistory(groupId: string): Promise<MedRecord[]>;
  institutions(q?: string, region?: string): Promise<Institution[]>;
  doctorsDirectory(q?: string): Promise<DoctorBrief[]>;
  notifications(): Promise<Notice[]>;
  readNotification(id: number): Promise<void>;
  // doctor
  doctorPatients(): Promise<PatientBrief[]>;
  doctorSearch(q: string, birth_date?: string): Promise<PatientBrief[]>;
  patientCard(id: number, lang: Lang): Promise<Card>;
  emergencyAccess(id: number, justification: string): Promise<{ grant_id: number; expires_at: string }>;
  requestAccess(id: number, reason: string, hours: number): Promise<void>;
  redeem(token: string): Promise<{ purpose: string; patient?: PatientBrief; emergency?: Emergency }>;
  addRecord(patientId: number, body: { section: Section; data: Record<string, any>; code?: string | null }): Promise<MedRecord>;
  correctRecord(groupId: string, body: { data?: Record<string, any>; reason: string; base_version?: number; code?: string | null }): Promise<MedRecord>;
  withdrawRecord(groupId: string, reason: string): Promise<MedRecord>;
  uploadAttachment(patientId: number, file: File, title: string): Promise<MedRecord>;
  icd10(q: string): Promise<{ code: string; title: string; icd11: string }[]>;
  doctorAppointments(lang: Lang): Promise<Appointment[]>;
  // institution
  instOverview(): Promise<InstOverview>;
  instDoctors(): Promise<InstDoctor[]>;
  instCreateDoctor(body: Record<string, any>): Promise<InstDoctor>;
  instUpdateDoctor(id: number, patch: Record<string, any>): Promise<InstDoctor>;
  identityQueue(): Promise<IdentityItem[]>;
  verifyIdentity(userId: number, body: Record<string, any>): Promise<{ status: string; card_number?: string }>;
  instAppointments(lang: Lang): Promise<Appointment[]>;
  instUpdateAppointment(id: string, body: Record<string, any>): Promise<Appointment>;
  emergencyReviews(): Promise<EmergencyReview[]>;
  emergencyReview(id: number, outcome: "justified" | "unjustified"): Promise<void>;
  // national
  nationalStats(): Promise<NationalStats>;
  systemHealth(): Promise<SystemHealth>;
  nationalInstitutions(lang: Lang): Promise<Institution[]>;
  createInstitution(body: Record<string, any>): Promise<Institution>;
  updateInstitution(id: number, patch: Record<string, any>): Promise<Institution>;
  nationalDoctors(): Promise<NatDoctor[]>;
  setDoctorActive(id: number, active: boolean): Promise<void>;
  securityAlerts(openOnly?: boolean): Promise<SecurityAlert[]>;
  resolveAlert(id: number): Promise<void>;
  // super admin
  staffUsers(): Promise<StaffUser[]>;
  createStaffUser(body: Record<string, any>): Promise<StaffUser>;
  updateStaffUser(id: number, patch: Record<string, any>): Promise<StaffUser>;
  auditList(params?: { action?: string }): Promise<AuditRow[]>;
  auditVerify(): Promise<{ ok: boolean; checked: number; broken_at_seq: number | null; reason: string }>;
  securityOverview(): Promise<SecurityOverview>;
  // sync + public
  syncPull(cursor?: string): Promise<PullResult>;
  syncPush(ops: SyncOp[]): Promise<SyncResult[]>;
  qrInfo(token: string): Promise<{ valid: boolean; purpose: string; expires_at: string; public_emergency?: { blood_type: string; critical_allergies: string[]; emergency_contact: string } }>;
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export class HttpApi implements Api {
  mode = "http" as const;
  onAuthLost?: () => void;
  private access: string | null = null;
  private refreshing: Promise<boolean> | null = null;

  constructor(private base = "/api/v1", private lang: () => Lang = () => "tj") {}

  private async raw(method: Method, path: string, body?: any, retry = true): Promise<Response> {
    const headers: Record<string, string> = { "Accept-Language": this.lang(), "X-TJM-Client": "web" };
    if (this.access) headers.Authorization = `Bearer ${this.access}`;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
    const res = await fetch(this.base + path, { method, headers, body: payload, credentials: "same-origin" });
    if (res.status === 401 && retry && this.access) {
      const err = await res.clone().json().catch(() => ({}));
      if (err.error === "token_expired" && (await this.refresh())) return this.raw(method, path, body, false);
      this.access = null;
      this.onAuthLost?.();
    }
    return res;
  }

  private async req<T>(method: Method, path: string, body?: any): Promise<T> {
    const res = await this.raw(method, path, body);
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, data.error || "error", data);
    return data as T;
  }

  private async blob(path: string): Promise<Blob> {
    const res = await this.raw("GET", path);
    if (!res.ok) throw new ApiError(res.status, "download_failed");
    return res.blob();
  }

  private refresh(): Promise<boolean> {
    if (!this.refreshing) {
      this.refreshing = fetch(this.base + "/auth/refresh", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-TJM-Client": "web" }, body: "{}" })
        .then(async (r) => { if (!r.ok) return false; const d = await r.json(); this.access = d.access; return true; })
        .catch(() => false)
        .finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  }

  // ---- auth
  registerStart(body: Record<string, any>) { return this.req<any>("POST", "/auth/register/start", body); }
  registerVerify(challenge_id: string, code: string) { return this.req<any>("POST", "/auth/register/verify", { challenge_id, code }); }
  async login(body: any): Promise<LoginStep> {
    const res = await this.raw("POST", "/auth/login", { ...body, client: "web" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 403 && data.phone_unverified) return data;
    if (!res.ok) throw new ApiError(res.status, data.error || "error", data);
    return data;
  }
  async loginVerify(challenge_id: string, code: string): Promise<SessionInfo> {
    const d = await this.req<SessionInfo>("POST", "/auth/login/verify", { challenge_id, code });
    this.access = d.access;
    return d;
  }
  async restore(): Promise<User | null> {
    if (!(await this.refresh())) return null;
    try { return await this.req<User>("GET", "/auth/me"); } catch { return null; }
  }
  async logout() { try { await this.req("POST", "/auth/logout"); } finally { this.access = null; } }
  resetStart(username: string) { return this.req<any>("POST", "/auth/password/reset/start", { username }); }
  async resetConfirm(challenge_id: string, code: string, new_password: string) { await this.req("POST", "/auth/password/reset/confirm", { challenge_id, code, new_password }); }
  async changePassword(old_password: string, new_password: string) { await this.req("POST", "/auth/password/change", { old_password, new_password }); }
  updateMe(patch: any) { return this.req<User>("PATCH", "/auth/me", patch); }
  devices() { return this.req<Device[]>("GET", "/auth/devices"); }
  async revokeDevice(id: string) { await this.req("POST", `/auth/devices/${id}/revoke`); }

  // ---- citizen
  myCard(lang: Lang) { return this.req<Card>("GET", `/me/card?lang=${lang}`); }
  myEmergency(lang: Lang) { return this.req<Emergency>("GET", `/me/emergency?lang=${lang}`); }
  async updateProfile(patch: any) { await this.req("PATCH", "/me/profile", patch); }
  myAccess() { return this.req<Grant[]>("GET", "/me/access"); }
  grantAccess(body: any) { return this.req<Grant>("POST", "/me/access", body); }
  async revokeAccess(id: number) { await this.req("POST", `/me/access/${id}/revoke`); }
  accessRequests() { return this.req<AccessRequest[]>("GET", "/me/access-requests"); }
  async decideAccessRequest(id: number, approve: boolean) { await this.req("POST", `/me/access-requests/${id}/decide`, { approve }); }
  createShareToken(purpose: string, hours: number) { return this.req<any>("POST", "/me/share-tokens", { purpose, hours }); }
  accessLog() { return this.req<AccessLogEntry[]>("GET", "/me/access-log"); }
  reminders() { return this.req<Reminder[]>("GET", "/me/reminders"); }
  createReminder(body: any) { return this.req<Reminder>("POST", "/me/reminders", body); }
  updateReminder(id: string, patch: any) { return this.req<Reminder>("PATCH", `/me/reminders/${id}`, patch); }
  async deleteReminder(id: string) { await this.req("DELETE", `/me/reminders/${id}`); }
  appointments(lang: Lang) { return this.req<Appointment[]>("GET", `/me/appointments?lang=${lang}`); }
  createAppointment(body: any) { return this.req<Appointment>("POST", "/me/appointments", body); }
  async cancelAppointment(id: string) { await this.req("POST", `/me/appointments/${id}/cancel`); }
  downloadPdf(lang: Lang) { return this.blob(`/me/card.pdf?lang=${lang}`); }
  downloadFhir() { return this.blob("/me/card.fhir"); }
  downloadBackup() { return this.blob("/me/backup"); }
  recordHistory(groupId: string) { return this.req<MedRecord[]>("GET", `/records/${groupId}/history`); }
  institutions(q = "", region = "") { return this.req<Institution[]>("GET", `/institutions?q=${encodeURIComponent(q)}&region=${region}`); }
  doctorsDirectory(q = "") { return this.req<DoctorBrief[]>("GET", `/doctors?q=${encodeURIComponent(q)}`); }
  notifications() { return this.req<Notice[]>("GET", "/notifications"); }
  async readNotification(id: number) { await this.req("POST", `/notifications/${id}/read`); }

  // ---- doctor
  doctorPatients() { return this.req<PatientBrief[]>("GET", "/doctor/patients"); }
  doctorSearch(q: string, birth_date = "") { return this.req<PatientBrief[]>("GET", `/doctor/search?q=${encodeURIComponent(q)}&birth_date=${birth_date}`); }
  patientCard(id: number, lang: Lang) { return this.req<Card>("GET", `/doctor/patients/${id}/card?lang=${lang}`); }
  emergencyAccess(id: number, justification: string) { return this.req<any>("POST", `/doctor/patients/${id}/emergency-access`, { justification }); }
  async requestAccess(id: number, reason: string, hours: number) { await this.req("POST", `/doctor/patients/${id}/request-access`, { reason, hours }); }
  redeem(token: string) { return this.req<any>("POST", "/doctor/redeem", { token }); }
  addRecord(patientId: number, body: any) { return this.req<MedRecord>("POST", `/doctor/patients/${patientId}/records`, body); }
  correctRecord(groupId: string, body: any) { return this.req<MedRecord>("POST", `/doctor/records/${groupId}/correct`, body); }
  withdrawRecord(groupId: string, reason: string) { return this.req<MedRecord>("POST", `/doctor/records/${groupId}/withdraw`, { reason }); }
  uploadAttachment(patientId: number, file: File, title: string) {
    const fd = new FormData(); fd.append("file", file); fd.append("title", title);
    return this.req<MedRecord>("POST", `/doctor/patients/${patientId}/attachments`, fd);
  }
  icd10(q: string) { return this.req<any[]>("GET", `/icd10?q=${encodeURIComponent(q)}`); }
  doctorAppointments(lang: Lang) { return this.req<Appointment[]>("GET", `/doctor/appointments?lang=${lang}`); }

  // ---- institution
  instOverview() { return this.req<InstOverview>("GET", "/institution/overview"); }
  instDoctors() { return this.req<InstDoctor[]>("GET", "/institution/doctors"); }
  instCreateDoctor(body: any) { return this.req<InstDoctor>("POST", "/institution/doctors", body); }
  instUpdateDoctor(id: number, patch: any) { return this.req<InstDoctor>("PATCH", `/institution/doctors/${id}`, patch); }
  identityQueue() { return this.req<IdentityItem[]>("GET", "/institution/identity-queue"); }
  verifyIdentity(userId: number, body: any) { return this.req<any>("POST", `/institution/identity/${userId}/verify`, body); }
  instAppointments(lang: Lang) { return this.req<Appointment[]>("GET", `/institution/appointments?lang=${lang}`); }
  instUpdateAppointment(id: string, body: any) { return this.req<Appointment>("PATCH", `/institution/appointments/${id}`, body); }
  emergencyReviews() { return this.req<EmergencyReview[]>("GET", "/institution/emergency-reviews"); }
  async emergencyReview(id: number, outcome: string) { await this.req("POST", `/institution/emergency-reviews/${id}`, { outcome }); }

  // ---- national
  nationalStats() { return this.req<NationalStats>("GET", "/national/stats"); }
  systemHealth() { return this.req<SystemHealth>("GET", "/national/health"); }
  nationalInstitutions(lang: Lang) { return this.req<Institution[]>("GET", `/national/institutions?lang=${lang}`); }
  createInstitution(body: any) { return this.req<Institution>("POST", "/national/institutions", body); }
  updateInstitution(id: number, patch: any) { return this.req<Institution>("PATCH", `/national/institutions/${id}`, patch); }
  nationalDoctors() { return this.req<NatDoctor[]>("GET", "/national/doctors"); }
  async setDoctorActive(id: number, active: boolean) { await this.req("PATCH", `/national/doctors/${id}`, { is_active: active }); }
  securityAlerts(openOnly = false) { return this.req<SecurityAlert[]>("GET", `/national/security-alerts${openOnly ? "?open=1" : ""}`); }
  async resolveAlert(id: number) { await this.req("POST", `/national/security-alerts/${id}/resolve`); }

  // ---- super
  staffUsers() { return this.req<StaffUser[]>("GET", "/super/users"); }
  createStaffUser(body: any) { return this.req<StaffUser>("POST", "/super/users", body); }
  updateStaffUser(id: number, patch: any) { return this.req<StaffUser>("PATCH", `/super/users/${id}`, patch); }
  auditList(params: { action?: string } = {}) { return this.req<AuditRow[]>("GET", `/super/audit?action=${encodeURIComponent(params.action || "")}`); }
  auditVerify() { return this.req<any>("GET", "/super/audit/verify"); }
  securityOverview() { return this.req<SecurityOverview>("GET", "/super/security"); }

  // ---- sync + public
  syncPull(cursor?: string) { return this.req<PullResult>("GET", `/sync/pull${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`); }
  async syncPush(ops: SyncOp[]) { return (await this.req<{ results: SyncResult[] }>("POST", "/sync/push", { ops })).results; }
  qrInfo(token: string) { return this.req<any>("GET", `/public/qr/${encodeURIComponent(token)}`); }
}
