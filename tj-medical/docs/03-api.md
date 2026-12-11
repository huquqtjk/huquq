# 03. API Documentation — REST API v1

**Суроғаи асосӣ:** `https://<server>/api/v1/` · **Формат:** JSON (UTF-8) · **Забон:** `Accept-Language: tj|ru|en` ё `?lang=`

## Аутентификатсия

1. `POST /auth/login` — `{"username", "password", "portal": "citizen"|"staff", "device_name", "platform", "client": "web"|"app"}` → `{"mfa_required": true, "challenge_id", "method": "sms"|"totp", "phone_hint"}`
2. `POST /auth/login/verify` — `{"challenge_id", "code"}` → `{"access", "refresh"?, "user", "device_id", "access_expires_in"}`
3. Ҳар дархост: `Authorization: Bearer <access>` (15 дақиқа). Токен ба дастгоҳ (сессия) баста аст — хориҷ кардани дастгоҳ дастрасиро фавран қатъ мекунад.
4. `POST /auth/refresh` — `{"refresh"}` (барнома) ё cookie `tjm_refresh` + сарлавҳаи `X-TJM-Client: web` (сомона). Ҳар refresh токени нав медиҳад; токени кӯҳна дубора истифода шавад — дастгоҳ хориҷ ва огоҳии амниятӣ сохта мешавад.

Ҳисобҳои шаҳрванд (`portal=citizen`, логин — рақами телефон) ва кормандон (`portal=staff`) ҳеҷ гоҳ якдигарро намекушоянд.

## Хатогиҳо

```json
{"error": "no_access", "reason": "no_active_grant", "patient": {...}}
```

| HTTP | `error` (намунаҳо) |
|---|---|
| 400 | `validation_failed` (`fields`), `fields_required`, `password_weak`, `phone_invalid`, `justification_required` |
| 401 | `credentials_invalid`, `token_expired`, `token_invalid`, `device_revoked`, `code_wrong`, `refresh_invalid` |
| 403 | `forbidden`, `permission_denied`, `no_access`, `no_write_access`, `identity_not_verified`, `license_not_valid` |
| 404 | `not_found` |
| 409 | `versioning`, `version_conflict`, `already_registered`, `append_only` |
| 410 | `token_invalid_or_expired` (QR) |
| 423 | `account_locked` (пас аз 5 кӯшиши нодуруст, 15 дақ.) |
| 429 | `throttled` (маҳдудияти суръат) |

## Нуқтаҳо (endpoints)

| Метод | Нуқта | Кӣ | Тавсиф |
|---|---|---|---|
| GET | `/api/v1/health` | ҳама (бе воридшавӣ) | Санҷиши кори сервер ва пойгоҳи додаҳо |
| GET | `/api/v1/public/qr/<str:token>` | ҳама (бе воридшавӣ) | Маълумоти QR барои шахси воридношуда (бе маълумоти тиббӣ; танҳо агар бемор иҷозат дода бошад: гурӯҳи хун, аллергияи хатарнок) |
| GET | `/api/v1/institutions` | ҳама (бе воридшавӣ) | Рӯйхати муассисаҳои тиббӣ (q, region) |
| POST | `/api/v1/auth/register/start` | ҳама (бе воридшавӣ) | Бақайдгирӣ: маълумот + розигӣ → SMS |
| POST | `/api/v1/auth/register/verify` | ҳама (бе воридшавӣ) | Тасдиқи телефон бо рамз |
| POST | `/api/v1/auth/login` | ҳама (бе воридшавӣ) | Қадами 1: логин + парол (portal: citizen|staff) → SMS/TOTP |
| POST | `/api/v1/auth/login/verify` | ҳама (бе воридшавӣ) | Қадами 2: рамз → access + refresh, дастгоҳи нав |
| POST | `/api/v1/auth/refresh` | ҳама (бе воридшавӣ) | Иваз кардани refresh-токен (ротатсия, ошкор кардани истифодаи такрорӣ) |
| POST | `/api/v1/auth/logout` | ҳар корбари воридшуда | Баромадан аз дастгоҳи ҷорӣ |
| POST | `/api/v1/auth/password/reset/start` | ҳама (бе воридшавӣ) | Барқарории парол: SMS |
| POST | `/api/v1/auth/password/reset/confirm` | ҳама (бе воридшавӣ) | Пароли нав; ҳамаи дастгоҳҳо хориҷ мешаванд |
| POST | `/api/v1/auth/password/change` | ҳар корбари воридшуда | Иваз кардани парол |
| GET PATCH | `/api/v1/auth/me` | ҳар корбари воридшуда | Профили корбар; PATCH: language, email |
| GET | `/api/v1/auth/devices` | ҳар корбари воридшуда | Дастгоҳҳои пайвастшуда |
| POST | `/api/v1/auth/devices/<uuid:device_id>/revoke` | ҳар корбари воридшуда | Хориҷ кардани дастгоҳ (сессия фавран қатъ мешавад) |
| POST | `/api/v1/auth/totp/setup` | ҳар корбари воридшуда | Танзими барномаи аутентификатор |
| POST | `/api/v1/auth/totp/enable` | ҳар корбари воридшуда | Фаъол кардани TOTP |
| GET | `/api/v1/notifications` | ҳар корбари воридшуда | Огоҳиномаҳо |
| POST | `/api/v1/notifications/<int:notification_id>/read` | ҳар корбари воридшуда | Хондашуда |
| GET | `/api/v1/doctors` | ҳар корбари воридшуда | Ҷустуҷӯи духтурони иҷозатномадор |
| GET | `/api/v1/records/<uuid:group_id>/history` | ҳар корбари воридшуда | Ҳамаи версияҳои як сабт (бо санҷиши дастрасӣ) |
| GET | `/api/v1/attachments/<uuid:attachment_id>` | ҳар корбари воридшуда | Боргирии файл (рамзкушоӣ дар сервер, бо аудит) |
| GET | `/api/v1/icd10` | ҳар корбари воридшуда | Ҷустуҷӯ дар МКБ-10 |
| GET | `/api/v1/sync/pull` | ҳар корбари воридшуда | Ҳамоҳангсозӣ: тағйирот аз cursor |
| POST | `/api/v1/sync/push` | ҳар корбари воридшуда | Ҳамоҳангсозӣ: амалиётҳои офлайн (idempotent, ихтилоф) |
| GET | `/api/v1/me/card` | шаҳрванд | Корти пурраи худ |
| GET | `/api/v1/me/card.pdf` | шаҳрванд | PDF (lang=tj|ru|en) |
| GET | `/api/v1/me/card.fhir` | шаҳрванд | HL7 FHIR R4 Bundle |
| GET | `/api/v1/me/backup` | шаҳрванд | Нусхаи пурраи маълумоти шахсӣ (JSON) |
| GET | `/api/v1/me/emergency` | шаҳрванд | Корти фаврӣ |
| PATCH | `/api/v1/me/profile` | шаҳрванд | Иваз кардани суроға, тамос, иҷозати корти фаврии оммавӣ |
| GET POST | `/api/v1/me/access` | шаҳрванд | GET: кӣ дастрасӣ дорад; POST: додани дастрасӣ ба духтур |
| POST | `/api/v1/me/access/<int:grant_id>/revoke` | шаҳрванд | Бекор кардани дастрасӣ |
| GET | `/api/v1/me/access-requests` | шаҳрванд | Дархостҳои духтурон |
| POST | `/api/v1/me/access-requests/<int:request_id>/decide` | шаҳрванд | Қабул/рад (approve: true|false) |
| POST | `/api/v1/me/share-tokens` | шаҳрванд | QR-токен (purpose: doctor_access|emergency_view) |
| GET | `/api/v1/me/access-log` | шаҳрванд | Журнали кушодани корт |
| GET POST | `/api/v1/me/reminders` | шаҳрванд | Ёдраскуниҳо |
| PATCH DELETE | `/api/v1/me/reminders/<uuid:reminder_id>` | шаҳрванд | Тағйир/нест кардани ёдраскунӣ |
| GET POST | `/api/v1/me/appointments` | шаҳрванд | Навбат ба духтур |
| POST | `/api/v1/me/appointments/<uuid:appointment_id>/cancel` | шаҳрванд | Бекор кардани навбат |
| GET | `/api/v1/me/consents` | шаҳрванд | Розигиҳо |
| GET | `/api/v1/doctor/patients` | духтур | Беморони дорои иҷозат |
| GET | `/api/v1/doctor/search` | духтур | Ҷустуҷӯ: рақами корт ё насаб + санаи таваллуд (танҳо маълумоти шиносоӣ) |
| GET | `/api/v1/doctor/patients/<int:patient_id>/card` | духтур | Корти бемор (policy + аудит, радкуниҳо ҳам сабт мешаванд) |
| POST | `/api/v1/doctor/patients/<int:patient_id>/emergency-access` | духтур | Дастрасии фавқулода (justification ≥ 15 аломат, 4 соат) |
| POST | `/api/v1/doctor/patients/<int:patient_id>/request-access` | духтур | Дархости розигӣ аз бемор |
| POST | `/api/v1/doctor/patients/<int:patient_id>/records` | духтур | Сабти нав (section, data, code) — валидатсия, имзо |
| POST | `/api/v1/doctor/patients/<int:patient_id>/attachments` | духтур | Боргузории файл (PDF/JPG/PNG/DICOM ≤10 МБ, AES-256-GCM) |
| POST | `/api/v1/doctor/records/<uuid:group_id>/correct` | духтур | Ислоҳ: версияи нав (reason, base_version) |
| POST | `/api/v1/doctor/records/<uuid:group_id>/withdraw` | духтур | «Хато ворид шуда»: версияи нав |
| POST | `/api/v1/doctor/redeem` | духтур | Скани QR-и бемор → дастрасии муваққатӣ |
| GET | `/api/v1/doctor/appointments` | духтур | Навбатҳои духтур |
| GET | `/api/v1/institution/overview` | маъмури муассиса | Омори муассиса |
| GET POST | `/api/v1/institution/doctors` | маъмури муассиса | Духтурони муассиса; POST: илова кардан |
| PATCH | `/api/v1/institution/doctors/<int:doctor_id>` | маъмури муассиса | Тасдиқи иҷозатнома, боздоштан |
| GET | `/api/v1/institution/identity-queue` | маъмури муассиса | Навбати тасдиқи шахсият |
| POST | `/api/v1/institution/identity/<int:user_id>/verify` | маъмури муассиса | Тасдиқи шахсият → корти тиббӣ |
| GET | `/api/v1/institution/appointments` | маъмури муассиса | Навбатҳои муассиса |
| PATCH | `/api/v1/institution/appointments/<uuid:appointment_id>` | маъмури муассиса | Тасдиқ/анҷом/бекор, таъини духтур |
| GET | `/api/v1/institution/emergency-reviews` | маъмури муассиса | Баррасии дастрасиҳои фавқулода |
| POST | `/api/v1/institution/emergency-reviews/<int:grant_id>` | маъмури муассиса | Натиҷаи баррасӣ (justified|unjustified) |
| GET | `/api/v1/national/stats` | маъмурияти марказӣ, маъмури система | Омори ҷамъбастӣ (бе маълумоти шахсӣ, гурӯҳҳои <5 пинҳон) |
| GET | `/api/v1/national/health` | маъмурияти марказӣ, маъмури система | Ҳолати сервер |
| GET POST | `/api/v1/national/institutions` | маъмурияти марказӣ, маъмури система | Рӯйхат / илова кардани муассиса |
| PATCH | `/api/v1/national/institutions/<int:institution_id>` | маъмурияти марказӣ, маъмури система | Тағйири муассиса |
| GET | `/api/v1/national/doctors` | маъмурияти марказӣ, маъмури система | Ҳамаи духтурон (бе маълумоти тиббӣ) |
| PATCH | `/api/v1/national/doctors/<int:doctor_id>` | маъмурияти марказӣ, маъмури система | Боздоштани ҳисоби духтур |
| GET | `/api/v1/national/security-alerts` | маъмурияти марказӣ, маъмури система | Огоҳиҳои амниятӣ |
| POST | `/api/v1/national/security-alerts/<int:alert_id>/resolve` | маъмурияти марказӣ, маъмури система | Ҳал кардани огоҳӣ |
| GET POST | `/api/v1/super/users` | маъмури система | Ҳисобҳои кормандон |
| PATCH | `/api/v1/super/users/<int:user_id>` | маъмури система | Кушодан/боздоштани ҳисоб |
| GET | `/api/v1/super/audit` | маъмури система | Журнали аудит (танҳо метамаълумот) |
| GET | `/api/v1/super/audit/verify` | маъмури система | Санҷиши занҷири хеш |
| GET | `/api/v1/super/security` | маъмури система | Ҳолати амният ва танзимот |

## Сабти тиббӣ (record)

```json
{
  "id": "group-uuid", "row_id": "version-uuid", "version": 2, "is_current": true,
  "section": "medication", "status": "final", "code": null, "display": "Метформин",
  "effective_date": "2025-11-20",
  "data": {"name": "Метформин", "dose": "850 мг", "instructions": "...", "start": "2025-11-20", "end": "2027-05-20", "times": ["08:00", "20:00"]},
  "author": {"id": 4, "name": "Каримова Малика Рустамовна", "role": "doctor"},
  "institution": {"id": 1, "name": "..."},
  "created_at": "2026-12-11T10:00:00+05:00", "change_reason": "Миқдор ислоҳ шуд",
  "signature": {"alg": "Ed25519", "key_id": "tjm-prod-1", "content_hash": "…", "value": "…", "signed_by": 4, "signed_at": "…"}
}
```

Майдонҳои ҳатмии `data` барои ҳар қисм (`core/sections.py`):

| section | ҳатмӣ | ихтиёрӣ |
|---|---|---|
| allergy | substance, category (drug/food/other), severity (low/moderate/high/critical) | reaction, doctor_comment |
| condition | name, status (active/resolved) + `code` ICD-10 | chronic, onset, resolved_on, notes |
| medication | name, dose, instructions, start | end, duration_days, times[] (→ ёдраскунӣ) |
| lab_result | group (cbc/urine/biochem/other), lab_name, date, items[{name, value}] | unit, ref_low, ref_high (→ flag H/L/N) |
| vaccination | vaccine, date, dose | lot, next_due (→ ёдраскунӣ) |
| diagnostic | modality (us/xray/ct/mri/ecg/other), conclusion, date | body_site, dicom_study_uid |
| visit | reason, date | diagnosis, icd10, recommendations, treatment |
| surgery | procedure, date | institution_name, notes |
| hospitalization | reason, admitted | discharged, department |
| document | title | doc_type, attachment_id, mime, size, sha256 |

## Ҳамоҳангсозӣ (offline sync)

`POST /sync/push`:
```json
{"ops": [
  {"client_op_id": "uuid", "kind": "create", "entity": "reminder", "entity_id": "uuid", "payload": {"title": "...", "times": ["08:00"]}},
  {"client_op_id": "uuid", "kind": "update", "entity": "reminder", "entity_id": "uuid", "base_version": 3,
   "payload": {"active": false}, "base_snapshot": {"title": "...", "times": ["08:00"], "active": true}},
  {"client_op_id": "uuid", "kind": "create", "entity": "record", "payload": {"patient_id": 7, "section": "visit", "data": {...}}}
]}
```
Ҷавоб барои ҳар амал: `applied` | `duplicate` (такрори ҳамон `client_op_id`) | `conflict` (`conflicting_fields`, нусхаи сервер) | `rejected` (`reason`).
Ёдраскуниҳо бо муқоисаи сеҷониба (three-way merge) худкор муттаҳид мешаванд; сабтҳои тиббӣ ҳеҷ гоҳ худкор муттаҳид намешаванд — духтур бояд версияи навро бинад.

`GET /sync/pull?cursor=<ISO-вақт>` — тағйирот пас аз cursor (бе cursor — нусхаи пурра).

## FHIR

`GET /me/card.fhir` → `Bundle` (type `collection`): Patient, Condition (ICD-10 `http://hl7.org/fhir/sid/icd-10`), AllergyIntolerance, MedicationRequest, DiagnosticReport + Observation, Immunization, ImagingStudy (DICOM Study UID), Encounter, Procedure, DocumentReference.
