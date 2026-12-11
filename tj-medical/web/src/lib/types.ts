// Shared data types - mirror the JSON returned by the Django API (backend/apps/api).

export type Role = "citizen" | "doctor" | "institution_admin" | "national_admin" | "super_admin";
export type Lang = "tj" | "ru" | "en";
export type Section =
  | "condition" | "surgery" | "hospitalization" | "allergy" | "medication"
  | "lab_result" | "vaccination" | "diagnostic" | "visit" | "document";

export const SECTIONS: Section[] = [
  "allergy", "condition", "medication", "lab_result", "vaccination", "diagnostic",
  "visit", "surgery", "hospitalization", "document",
];
export const EMERGENCY_SECTIONS: Section[] = ["allergy", "medication", "condition", "vaccination"];

export interface Ref { id: number; name: string }

export interface User {
  id: number; username: string; role: Role; first_name: string; last_name: string; patronymic: string;
  full_name: string; phone: string; email: string; language: Lang;
  identity_status: "none" | "pending" | "verified" | "rejected"; mfa_method: string;
  patient_id: number | null; institution: Ref | null;
  doctor: { specialty: string; license_valid: boolean; institution: Ref } | null;
}

export interface Patient {
  id: number; card_number: string; first_name: string; last_name: string; patronymic: string;
  birth_date: string; sex: "male" | "female"; address: string; phone: string; email: string; blood_type: string;
  emergency_contact_name: string; emergency_contact_phone: string; primary_institution: Ref | null;
  identity_verified_at: string | null; photo_url: string | null; public_emergency_enabled: boolean;
}

export interface LabItem { name: string; value: string; unit?: string; ref_low?: number | string; ref_high?: number | string; flag?: string }

export interface MedRecord {
  id: string; row_id: string; version: number; is_current: boolean; section: Section;
  status: "final" | "entered_in_error"; code: string | null; code_system: string | null; display: string | null;
  effective_date: string | null; data: Record<string, any>;
  author: { id: number; name: string; role: Role }; institution: Ref | null; created_at: string;
  change_reason: string; signature: { alg?: string; key_id?: string; content_hash?: string; value?: string; signed_at?: string };
}

export interface Card {
  patient: Patient; records: MedRecord[];
  access: { reason: string; sections: Section[]; writable: Section[] };
}

export interface Emergency {
  card_number: string; name: string; birth_date: string; sex: string; blood_type: string;
  allergies: MedRecord[]; conditions: MedRecord[]; medications: MedRecord[];
  emergency_contact: { name: string; phone: string }; generated_at: string;
}

export interface Grant {
  id: number; reason: "consent" | "treating" | "qr" | "emergency";
  grantee: { type: "doctor" | "institution"; id: number; name: string; specialty?: string; institution?: string } | null;
  sections: Section[] | null; can_write: boolean; starts_at: string; expires_at: string | null;
  revoked_at: string | null; live: boolean; justification: string; created_at: string;
}

export interface AccessRequest {
  id: number; status: "pending" | "approved" | "denied"; reason: string; hours: number; created_at: string;
  doctor: { id: number; name: string; specialty: string; institution: string };
}

export interface Reminder {
  id: string; version: number; kind: "medication" | "vaccination" | "appointment" | "other"; title: string;
  times: string[]; start_date: string; end_date: string | null; active: boolean; updated_at?: string; deleted?: boolean;
}

export interface Appointment {
  id: string; status: "requested" | "confirmed" | "cancelled" | "completed"; preferred_date: string;
  preferred_time: string; reason: string; specialty: string; institution: Ref; doctor: Ref | null;
  patient: { id: number; name: string; card_number: string }; created_at: string; version: number;
}

export interface Notice { id: number; kind: string; title: string; body: string; data: Record<string, any>; created_at: string; read: boolean }
export interface Device { id: string; name: string; platform: string; created_at: string; last_seen_at: string; active: boolean; current: boolean; revoked_at: string | null }
export interface Institution { id: number; name: string; kind: string; region: string; district: string; address: string; phone: string; accepts_online_appointments: boolean; license_number?: string; is_active?: boolean; doctors?: number | null; name_tj?: string; name_ru?: string; name_en?: string }
export interface DoctorBrief { user_id: number; name: string; specialty: string; institution: Ref }
export interface PatientBrief { id: number; name: string; birth_date: string; sex: string; card_number: string; card_masked: string; grant?: { reason: string; expires_at: string | null } }
export interface AccessLogEntry { at: string; actor: string; role: Role | "system"; action: string; reason: string }

export interface LoginStep { mfa_required?: boolean; phone_unverified?: boolean; challenge_id: string; method?: string; phone_hint?: string; dev_code?: string }
export interface SessionInfo { access: string; user: User; device_id?: string }

export interface InstDoctor { id: number; user_id: number; name: string; username: string; phone: string; specialty: string; license_number: string; license_verified: boolean; license_expires: string | null; is_active: boolean; license_valid: boolean }
export interface IdentityItem { user_id: number; name: string; phone: string; birth_date: string; sex: string; registered_at: string }
export interface EmergencyReview { id: number; doctor: string; patient_card: string; justification: string; created_at: string; expires_at: string | null; reviewed_at: string | null; review_outcome: string }
export interface InstOverview { institution: { id: number; name: string; region: string; kind: string }; doctors_total: number; doctors_active: number; patients_registered: number; identity_queue: number; appointments_open: number; records_last_7_days: number; emergency_to_review: number }

export interface NationalStats {
  citizens_registered: number; citizens_verified: number; patients_total: number; institutions_total: number;
  institutions_active: number; doctors_total: number; doctors_active: number; records_total: number;
  records_last_30_days: number; appointments_open: number; active_sessions: number; emergency_access_30_days: number;
  patients_by_region: { region: string; count: number | null }[]; records_by_section: Record<string, number>;
  activity_30_days: { day: string; action: string; count: number }[];
  sync: { ops_24h: number; conflicts_24h: number; rejected_24h: number }; security_open_alerts: number; generated_at: string;
}
export interface SystemHealth { database: boolean; cache: boolean; db_vendor: string; disk_free_gb: number; disk_used_pct: number; version: string; python: string; time: string; debug: boolean }
export interface SecurityAlert { id: number; kind: string; severity: "info" | "warning" | "critical"; message: string; ip: string | null; created_at: string; resolved_at: string | null }
export interface NatDoctor { id: number; name: string; specialty: string; institution: string; license_number: string; license_valid: boolean; is_active: boolean }
export interface StaffUser { id: number; username: string; role: Role; name: string; phone: string; institution: string | null; is_active: boolean; locked_until: string | null; last_login: string | null; mfa_method: string }
export interface AuditRow { seq: number; at: string; actor: string; role: string; action: string; object: string; patient_ref: number | null; ip: string | null; hash: string }
export interface SecurityOverview { failed_logins_24h: number; successful_logins_24h: number; locked_accounts: number; active_devices: number; open_alerts: number; settings: Record<string, string | number | boolean> }

export interface SyncOp { client_op_id: string; kind: "create" | "update" | "delete"; entity: string; entity_id?: string; base_version?: number; payload?: Record<string, any>; base_snapshot?: Record<string, any> }
export interface SyncResult { client_op_id: string; status: "applied" | "duplicate" | "conflict" | "rejected"; reason?: string; data?: any; version?: number; conflicting_fields?: string[] }
export interface PullResult { cursor: string; full: boolean; records: MedRecord[]; reminders: Reminder[]; appointments: Appointment[]; notifications: Notice[]; patient: Patient | null; emergency?: Emergency }

export class ApiError extends Error {
  constructor(public status: number, public code: string, public body: any = {}) { super(code); }
}
