# 07. Мутобиқат ба стандартҳои байналмилалӣ

Ҳолатҳо: ✅ — дар код татбиқ ва санҷида шуд · 🟡 — татбиқ шуд, санҷиши мустақил лозим · ⏳ — барои истеҳсол лозим.

| Стандарт | Чӣ татбиқ шуд | Далел | Барои тасдиқ лозим |
|---|---|---|---|
| **HL7 FHIR R4** | Содироти корт ҳамчун `Bundle`: Patient, Condition, AllergyIntolerance, MedicationRequest, Observation, DiagnosticReport, Immunization, Encounter, Procedure, ImagingStudy, DocumentReference | `core/fhir.py`, `test_fhir_bundle_structure` ✅ | 🟡 Санҷиш бо HL7 FHIR Validator; профилҳои миллӣ (Implementation Guide) |
| **ICD-10 / ICD-11** | Валидатсияи рамзҳо, ҷустуҷӯ, майдони `icd11_code` | `core/sections.py`, `registry.Icd10Code` ✅ | ⏳ Боркунии нашри расмии миллии ICD-10 (лицензияи ТУТ) |
| **DICOM** | `dicom_study_uid` дар ташхисҳо → FHIR `ImagingStudy`; файли `application/dicom` бо санҷиши `DICM` | ✅ | ⏳ PACS (масалан Orthanc) ва DICOMweb барои тасвирҳо |
| **ISO/IEC 27001** | Назорати дастрасӣ, рамзгузорӣ, аудит, нусхаи захиравӣ, идораи калидҳо | `docs/08-security.md` 🟡 | ⏳ ISMS, арзёбии хатар, сиёсатҳо, аудити сертификатсия |
| **ISO 27799** | Дастрасӣ аз рӯи розигӣ, break-glass бо баррасӣ, журнали дастрасӣ барои бемор | ✅ | 🟡 Арзёбии мустақил |
| **WCAG 2.2 AA** | Контраст, фокуси намоён, ҳадафҳои ≥44px, `aria-*`, skip-link, забони саҳифа, бе вобастагӣ ба ранг (матн + нишона) | e2e скриншотҳо 🟡 | ⏳ axe-core/Lighthouse + санҷиш бо screen reader |
| **OWASP ASVS L2** | Пароли Argon2id, MFA, бастани ҳисоб, ротатсияи токен, сессия ба дастгоҳ, ORM (SQLi), React escaping (XSS), SameSite+header (CSRF), CSP, rate limiting, санҷиши навъи файл | ✅/🟡 | ⏳ Pentest-и мустақил, SAST/DAST дар CI |

## Санҷиши такроршаванда

```bash
cd backend && python -m pytest tests_core -q        # 23 санҷиш
python3 tests/e2e/test_demo.py                      # 20 сенария дар браузер
cd web && npm run i18n:check
```

## Рӯйхати назоратии ASVS (интихобӣ)

| ASVS | Талабот | Татбиқ |
|---|---|---|
| V2.4 | Хеши парол бо алгоритми тавсияшуда | `PASSWORD_HASHERS = Argon2` |
| V2.7/2.8 | OTP-и якдафъаина, муҳлатнок, маҳдуд | `OtpChallenge` (5 дақ., 5 кӯшиш, хеши HMAC) |
| V3.3 | Бекор кардани сессия ҳангоми logout/иваз | `Device.revoked_at`, `revoke_all` |
| V3.5 | Токенҳои ротатсияшаванда, ошкорсозии истифодаи такрорӣ | `rotate_refresh` |
| V4.1/4.2 | Назорати дастрасӣ дар сервер, рад аз рӯи пешфарз | `core/policy.py`, `IsAuthenticated` пешфарз |
| V5.3 | Рамзгузории баромад (XSS) | React JSX; CSP |
| V7.1/7.2 | Журнал бе маълумоти ҳассос, тамомият | `AuditLog` (метамаълумот, занҷири хеш) |
| V8.3 | Маълумоти ҳассос ҳангоми нигоҳдорӣ рамзгузорӣ | AES-256-GCM (майдонҳо, файлҳо, офлайн) |
| V9.1 | TLS барои ҳама | nginx-tls.conf, HSTS |
| V12.1 | Маҳдудияти ҳаҷм ва навъи файл | 10 МБ, MIME + magic bytes |
| V13.2 | Маҳдудияти суръати API | DRF throttles + nginx `limit_req` |
