# 02. Схемаи пойгоҳи додаҳо (Database Schema)

PostgreSQL 16. Ҷадвалҳо аз моделҳои Django сохта мешаванд (`python manage.py makemigrations && migrate`). Номи ҷадвал: `<app>_<model>` (масалан `health_medicalrecord`).

```mermaid
erDiagram
  accounts_user ||--o| health_patient : "patient (1:1)"
  accounts_user ||--o| registry_doctorprofile : "doctor (1:1)"
  registry_institution ||--o{ registry_doctorprofile : doctors
  registry_institution ||--o{ health_patient : "primary_institution"
  health_patient ||--o{ health_medicalrecord : records
  health_patient ||--o{ health_accessgrant : grants
  health_patient ||--o{ health_sharetoken : "QR tokens"
  health_patient ||--o{ health_reminder : reminders
  health_patient ||--o{ health_appointment : appointments
  health_patient ||--o{ health_attachment : files
  accounts_user ||--o{ accounts_device : sessions
  accounts_user ||--o{ health_notification : notifications
  accounts_user ||--o{ accounts_consent : consents
```

Қоидаҳои муҳим:

- `health_medicalrecord` — **append-only**: ҳар ислоҳ сатри нав (`version+1`, ҳамон `group_id`); танҳо `is_current` аз `true` ба `false` иваз мешавад. Триггери `tjm_records_append_only` (`manage.py harden_db`) дигар тағйир ва `DELETE`-ро рад мекунад.
- `audit_auditlog` — append-only, `hash = SHA-256(prev_hash + JSON)`; `audit_audithead` — як сатр барои пайдарпайии занҷир.
- `health_patient.national_id_enc` — AES-256-GCM (калид `FIELD_ENCRYPTION_KEYS`), `national_id_index` — HMAC барои ҷустуҷӯ.
- Паролҳо — Argon2id (`accounts_user.password`); рамзҳои SMS ва refresh-токенҳо танҳо ҳамчун хеш нигоҳ дошта мешаванд.

## `accounts_user`

One account = one role. A doctor who is also a patient has two separate accounts with separate passwords (citizen account: phone number; staff account: login name).

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| username | Char(64) | unique |
| role | Char(24) | index |
| phone | Char(20) |  |
| email | Email |  |
| first_name | Char(80) |  |
| last_name | Char(80) |  |
| patronymic | Char(80) |  |
| birth_date | Date | null |
| sex | Char(6) |  |
| language | Char(2) |  |
| institution | ForeignKey → registry.Institution | null |
| is_active | Boolean |  |
| is_staff | Boolean |  — Django operations console access |
| phone_verified | Boolean |  |
| identity_status | Char(10) |  |
| mfa_method | Char(5) |  |
| totp_secret_enc | Text |  |
| failed_logins | PositiveInteger |  |
| locked_until | DateTime | null |
| password_changed_at | DateTime | null |
| date_joined | DateTime |  |
| password | Char(128) | Argon2id (аз AbstractBaseUser) |
| last_login | DateTime | null |

## `accounts_otpchallenge`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| user | ForeignKey → User | null |
| purpose | Char(10) |  |
| method | Char(5) |  |
| code_hash | Char(64) |  |
| attempts | PositiveInteger |  |
| expires_at | DateTime |  |
| consumed_at | DateTime | null |
| device_name | Char(120) |  |
| platform | Char(20) |  |
| client | Char(10) |  |
| ip | GenericIPAddress | null |
| created_at | DateTime |  |

## `accounts_device`

A signed-in session on one device. Revoking it signs that device out at once.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| user | ForeignKey → User |  |
| name | Char(120) |  |
| platform | Char(20) |  |
| refresh_hash | Char(64) | index |
| previous_refresh_hash | Char(64) | index |
| refresh_expires_at | DateTime |  |
| created_at | DateTime |  |
| last_seen_at | DateTime |  |
| last_ip | GenericIPAddress | null |
| revoked_at | DateTime | null |
| revoke_reason | Char(60) |  |

## `accounts_loginattempt`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| username | Char(64) | index |
| ip | GenericIPAddress | null, index |
| success | Boolean |  |
| stage | Char(10) |  |
| created_at | DateTime | index |

## `accounts_consent`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | ForeignKey → User |  |
| kind | Char(20) |  |
| version | Char(20) |  |
| accepted_at | DateTime |  |
| withdrawn_at | DateTime | null |
| ip | GenericIPAddress | null |

## `registry_institution`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| name_tj | Char(250) |  |
| name_ru | Char(250) |  |
| name_en | Char(250) |  |
| kind | Char(30) |  |
| region | Char(20) |  |
| district | Char(120) |  |
| address | Char(300) |  |
| phone | Char(30) |  |
| license_number | Char(60) | unique |
| accepts_online_appointments | Boolean |  |
| is_active | Boolean |  |
| created_at | DateTime |  |

## `registry_doctorprofile`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | OneToOne → User |  |
| institution | ForeignKey → Institution |  |
| specialty | Char(120) |  |
| license_number | Char(60) | unique |
| license_verified | Boolean |  |
| license_expires | Date | null |
| is_active | Boolean |  |
| created_at | DateTime |  |

## `registry_icd10code`

ICD-10 reference. The prototype ships a starter subset; production loads the official national edition (see docs/standards.md). Ready for an ICD-11 column alongside.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| code | Char(10) | unique |
| title_tj | Char(300) |  |
| title_ru | Char(300) |  |
| title_en | Char(300) |  |
| icd11_code | Char(20) |  |

## `health_patient`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | OneToOne → User | null |
| card_number | Char(15) | unique |
| first_name | Char(80) |  |
| last_name | Char(80) |  |
| patronymic | Char(80) |  |
| birth_date | Date |  |
| sex | Char(6) |  |
| address | Char(300) |  |
| phone | Char(20) |  |
| email | Email |  |
| national_id_enc | Text |  — AES-256-GCM encrypted; only with a legal basis |
| national_id_index | Char(64) | index |
| photo_key | Char(200) |  |
| photo_wrapped_key | Text |  |
| photo_consent | Boolean |  |
| blood_type | Char(12) |  |
| emergency_contact_name | Char(120) |  |
| emergency_contact_phone | Char(20) |  |
| primary_institution | ForeignKey → registry.Institution | null |
| identity_verified_at | DateTime | null |
| identity_verified_by | ForeignKey → User | null |
| verification_method | Char(40) |  |
| public_emergency_enabled | Boolean |  |
| created_at | DateTime |  |
| updated_at | DateTime |  |

## `health_medicalrecord`

One version of one card entry. Rows are never edited or deleted (append-only); the only permitted change is clearing ``is_current`` when a newer version is written. PostgreSQL triggers (``manage.py harden_db``) enforce the same at database level.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| group_id | UUID | index |
| patient | ForeignKey → Patient |  |
| section | Char(20) |  |
| version | PositiveInteger |  |
| is_current | Boolean | index |
| status | Char(20) |  |
| code | Char(20) |  |
| code_system | Char(20) |  |
| display | Char(300) |  |
| effective_date | Date | null |
| data | JSON |  |
| author | ForeignKey → User |  |
| institution | ForeignKey → registry.Institution | null |
| created_at | DateTime | index |
| change_reason | Text |  |
| signature | JSON |  |
| client_op_id | Char(64) | index |

## `health_attachment`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| patient | ForeignKey → Patient |  |
| record_group_id | UUID | null, index |
| uploaded_by | ForeignKey → User |  |
| filename | Char(200) |  |
| mime | Char(80) |  |
| size | PositiveInteger |  |
| sha256 | Char(64) |  |
| storage_key | Char(200) |  |
| wrapped_key | Text |  |
| created_at | DateTime |  |

## `health_accessgrant`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| patient | ForeignKey → Patient |  |
| grantee_user | ForeignKey → User | null |
| grantee_institution | ForeignKey → registry.Institution | null |
| reason | Char(12) |  |
| sections | JSON | null |
| can_write | Boolean |  |
| starts_at | DateTime |  |
| expires_at | DateTime | null |
| revoked_at | DateTime | null |
| revoked_by | ForeignKey → User | null |
| created_by | ForeignKey → User | null |
| justification | Text |  |
| reviewed_at | DateTime | null |
| reviewed_by | ForeignKey → User | null |
| review_outcome | Char(20) |  |
| created_at | DateTime |  |

## `health_accessrequest`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| doctor | ForeignKey → User |  |
| patient | ForeignKey → Patient |  |
| reason | Char(300) |  |
| hours | PositiveInteger |  |
| status | Char(10) |  |
| created_at | DateTime |  |
| decided_at | DateTime | null |

## `health_sharetoken`

Behind a QR code. The QR holds only a random token in a URL, never medical data.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| patient | ForeignKey → Patient |  |
| token_hash | Char(64) | unique |
| purpose | Char(20) |  |
| grant_hours | PositiveInteger |  |
| sections | JSON | null |
| expires_at | DateTime |  |
| used_at | DateTime | null |
| used_by | ForeignKey → User | null |
| created_at | DateTime |  |

## `health_reminder`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| patient | ForeignKey → Patient |  |
| kind | Char(12) |  |
| title | Char(200) |  |
| times | JSON |  |
| start_date | Date |  |
| end_date | Date | null |
| active | Boolean |  |
| source_record_group | UUID | null |
| version | PositiveInteger |  |
| deleted | Boolean |  |
| updated_at | DateTime | index |

## `health_appointment`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | UUID | PK |
| patient | ForeignKey → Patient |  |
| institution | ForeignKey → registry.Institution |  |
| doctor | ForeignKey → User | null |
| specialty | Char(120) |  |
| preferred_date | Date |  |
| preferred_time | Char(5) |  |
| reason | Char(300) |  |
| status | Char(10) |  |
| confirmed_at | DateTime | null |
| version | PositiveInteger |  |
| created_at | DateTime |  |
| updated_at | DateTime | index |

## `health_notification`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | ForeignKey → User |  |
| kind | Char(30) |  |
| title | Char(200) |  |
| body | Text |  |
| data | JSON |  |
| created_at | DateTime | index |
| read_at | DateTime | null |

## `health_syncop`

Remembers applied offline operations so client retries are idempotent.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | ForeignKey → User |  |
| client_op_id | Char(64) |  |
| entity | Char(30) |  |
| status | Char(10) |  |
| result | JSON |  |
| created_at | DateTime |  |

## `health_syncerror`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| user | ForeignKey → User |  |
| client_op_id | Char(64) |  |
| entity | Char(30) |  |
| status | Char(10) |  |
| reason | Char(300) |  |
| created_at | DateTime | index |

## `audit_auditlog`

Append-only, hash-chained log of every access to medical data and every privileged action.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| seq | BigInteger | unique |
| timestamp | DateTime | index |
| timestamp_iso | Char(40) |  |
| actor_id | BigInteger | null, index |
| actor_role | Char(24) |  |
| actor_name | Char(200) |  |
| action | Char(60) | index |
| object_type | Char(40) |  |
| object_id | Char(64) |  |
| patient_id | BigInteger | null, index |
| ip | Char(45) | null |
| user_agent | Char(300) |  |
| details | JSON |  |
| prev_hash | Char(64) |  |
| hash | Char(64) |  |

## `audit_audithead`

Single row, locked while appending, so the chain stays linear under concurrency.

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| last_seq | BigInteger |  |
| last_hash | Char(64) |  |

## `audit_securityalert`

| Майдон | Навъ | Шарҳ |
|---|---|---|
| id | bigint PK | |
| kind | Char(40) | index |
| severity | Char(10) |  |
| message | Char(300) |  |
| user | ForeignKey → User | null |
| ip | GenericIPAddress | null |
| details | JSON |  |
| created_at | DateTime | index |
| resolved_at | DateTime | null |
| resolved_by | ForeignKey → User | null |
