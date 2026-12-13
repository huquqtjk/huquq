# API (REST, JSON)

Суроғаи асосӣ: `/api/v1/`. Ҳуҷҷати интерактивии OpenAPI: **`/api/docs/`** (схема: `/api/schema/`).
Аутентификатсия: `Authorization: Bearer <access>`. Рӯйхатҳо саҳифабандӣ мешаванд: `?page=2&page_size=50` →
`{"count", "next", "previous", "results"}`. Ҷустуҷӯ: `?search=`; тартиб: `?ordering=`; филтрҳо — номи майдон.
Хатоҳо: `{"detail": "…", "errors": {"майдон": ["…"]}}`.

Ҳуқуқи дастрасӣ дар ҳар endpoint аз рӯйи нақш санҷида мешавад (ниг. ADMIN_GUIDE). «Ҷамъиятӣ» — бе воридшавӣ.

## Аутентификатсия — `/auth/`

| Метод | Роҳ | Тавсиф |
|---|---|---|
| POST | `register/` | `{username, email, password, first_name, last_name, middle_name?, student_number?, group_code?}` → `{user, access, refresh}` |
| POST | `login/` | `{username (ё email), password, otp?}` → `{user, access, refresh}` ё `{two_factor_required: true}`; 401 — нодуруст; 423 — ҳисоб баста |
| POST | `token/refresh/` | `{refresh}` → `{access, refresh}` (гардиш; refresh-и кӯҳна ба blacklist) |
| POST | `logout/` | `{refresh}` — refresh ба blacklist |
| GET/PATCH | `me/` | профили худ |
| POST | `password/change/` | `{old_password, new_password}` |
| POST | `password/reset/` | `{email}` — ҷавоб ҳамеша якхела |
| POST | `password/reset/confirm/` | `{uid, token, new_password}` |
| POST | `2fa/setup/`, `2fa/enable/`, `2fa/disable/` | TOTP: `{secret, otpauth_uri}`; `{otp}` |
| CRUD | `users/` | идоракунии корбарон (маъмурон); `POST users/{id}/unlock/` |

## Система — `/core/`

`dashboard/` (ҳисобот) · `notifications/` (`unread_count/`, `mark_all_read/`, `PATCH {is_read}`) · `audit-logs/` · `settings/{key}/`

## Факултет — `/faculty/` (хондан — ҷамъиятӣ)

`faculties/` (`{id}/overview/` — маълумот, саҳифаҳо, роҳбарият, кафедраҳо, ихтисосҳо) · `pages/{slug}/` · `departments/{slug}/`
(тафсилот: омӯзгорон, фанҳо, китобҳо, мақолаҳо, чорабиниҳо, ахбор) · `teachers/` (`{id}/schedule/`) · `leadership/` ·
`specialties/` (`{id}/files/curriculum_file/`) · `news/` · `events/?kind=conference|seminar|olympiad|competition` · `partnerships/`

## Таълим — `/academics/`

| Роҳ | Тавсиф |
|---|---|
| `courses/`, `courses/{id}/overview/` | курс: гурӯҳҳо, фанҳои нимсола, курсҳои махсус |
| `semesters/`, `semesters/current/` | нимсолаҳо |
| `groups/`, `rooms/` | гурӯҳҳо, аудиторияҳо |
| `subjects/{slug}/` | саҳифаи фан (18 бахш); `?course=3`; `{slug}/files/syllabus_file/` |
| `topics/`, `glossary/`, `qa/` | мавзӯъҳо, истилоҳот, саволу ҷавоб (`?subject=`) |
| `schedule/` | ҷадвал: `?group=`, `?group_code=3-АБВ`, `?course=`, `?teacher=`, `?weekday=`; `schedule/my/`; `schedule/month/?year=&month=&group=` |
| `electives/` | курсҳои махсус; `POST {id}/enroll/` (донишҷӯ) |
| `schedule-notes/`, `schedule-changes/`, `calendar/` | эзоҳҳо, тағйирот (бо огоҳинома), тақвими академӣ |
| `timetable/import/` | POST multipart: `pdf` ё `seed`, `dry_run`, `semester`, `layouts` (маъмурон) |
| `lessons/`, `lessons/today/?date=YYYY-MM-DD` | «Дарси имрӯза»; `POST lessons/{id}/complete/` |
| `assignments/`, `submissions/` | супоришҳо ва ҷавобҳо; `POST submissions/{id}/grade/ {score, feedback}`; `.../{id}/files/{field}/` |
| `students/`, `students/me/`, `students/progress/` | донишҷӯён (ваколатдорон), пешрафти худ |
| `certificates/`, `study-sessions/` | шаҳодатномаҳо; сабти вақти омӯзиш `{activity, seconds}` |

## Китобхона — `/library/`

| Роҳ | Тавсиф |
|---|---|
| `books/` | `?search=`, `?q=` (дар матн низ), `?category=`, `?language=`, `?subject=`, `?department=`, `?author_teachers=` |
| `books/{id}/media-url/` | истиноди имзошудаи кӯтоҳмуддат: `{read, download}` (барои PDF Reader) |
| `books/{id}/read/`, `download/` | PDF (Range); download — танҳо агар иҷозат бошад |
| `books/{id}/search/?q=` | ҷустуҷӯ дар дохили китоб → `[{page, snippet}]` |
| `reading-progress/track/` | `{book, page, seconds, finished?}` |
| `bookmarks/`, `notes/` | нишонаҳо ва қайдҳои шахсӣ (`?book=`) |
| `audio/` | `?kind=`, `?subject=`, `?favorites=1`, `?planned=1`; `{id}/media-url/`, `stream/`, `download/`, `POST {id}/record/` |
| `audio-progress/track/` | `{audio, position_seconds, playback_rate (0.5–2), is_favorite, listened_delta}` |
| `audio-markers/` | нишонаҳои вақт |
| `videos/` | `{id}/media-url/`, `stream/`, `subtitles/` |

## Қонунгузорӣ — `/legislation/` (хондан — ҷамъиятӣ)

`acts/` (`?kind=`, `?branch=`, `?status=`, `?active=1|0`) · `acts/{id}/articles/?number=104` ё `?q=калима` ·
`acts/{id}/amendments/` · `acts/{id}/pdf/` · `POST acts/{id}/load-text/` (file ё text, `revision_date`) ·
`articles/search/?q=&active=1` · `articles/{id}/revisions/` · `amendments/` · `revisions/`

## Амалия — `/practice/`

`cases/` (`POST {id}/solve/ {answers, conclusion, submit}`; `{id}/solutions/` — омӯзгор) · `case-solutions/` ·
`simulator/` (`POST {id}/attempt/ {answers}`) · `templates/` (`POST {id}/preview/ {data}`) ·
`documents/` (`{id}/export/?format=pdf|docx`)

## Забонҳо — `/languages/`

`courses/{code}/curriculum/` · `courses/progress/` · `levels/` · `lessons/{id}/` (тест бе калид) · `POST lessons/{id}/check/ {answers: [index…]}` · `vocabulary/` · `grammar/`

## Имтиҳон — `/assessments/`

| Роҳ | Тавсиф |
|---|---|
| `questions/` | бонки саволҳо (танҳо омӯзгорон), бо `answers: [{text, is_correct}]` |
| `tests/`, `POST tests/{id}/start/` | тестҳои худсанҷӣ → `{attempt_id}` |
| `exams/`, `POST exams/{id}/start/`, `exams/{id}/results/` | имтиҳонҳо (донишҷӯи тасдиқшуда, дар доираи вақт) |
| `attempts/{id}/` | кӯшиш: саволҳо бе калид; пас аз супоридан — натиҷа, калид (агар иҷозат бошад), `error_analysis` |
| `POST attempts/{id}/answer/` | `{question, selected: [id…]}` ё `{question, text}` |
| `POST attempts/{id}/submit/`, `POST attempts/{id}/grade/` | супоридан; баҳои саволҳои кушода `{grades: [{question, points, comment}], feedback}` |
| `attempts/stats/` | омори донишҷӯ аз рӯйи фанҳо |
| `ticket-sets/`, `ticket-sets/{id}/export/?format=docx|pdf` | генератори билетҳо |
| `grade-scale/` | ҷадвали баҳогузорӣ |

## Илм ва касб — `/research-career/`

`publications/` (`?author=`, `?teacher=`, `?department=`, `?kind=`, `?year=`; `{id}/files/file/`) · `projects/` · `competitions/` ·
`career-tracks/{profession}/` · `career-guides/{topic}/` · `opportunities/`

## TJ LAW AI — `/ai/`

| Метод | Роҳ | Тавсиф |
|---|---|---|
| POST | `ask/` | `{question, task, conversation?, subject?}`; `task`: ask, explain_concept, explain_article, find_law, analyze_case, make_test, lecture_plan, explain_book, translate_term, exam_prep → `{answer, sources: [{type, title, citation: {act, article, revision_date, status}, url}], grounded, has_sources, used_llm}` |
| GET | `status/` | пайвасти модели забонӣ |
| GET | `conversations/` | таърихи сӯҳбатҳо |

Агар дар манбаъҳо маълумот набошад, `has_sources=false` ва ҷавоб ошкоро мегӯяд, ки маълумоти тасдиқшуда нест.

## Мисол

```bash
TOKEN=$(curl -s -X POST https://law.example.tj/api/v1/auth/login/ -H 'Content-Type: application/json' \
  -d '{"username":"student1","password":"…"}' | jq -r .access)
curl -s "https://law.example.tj/api/v1/academics/lessons/today/" -H "Authorization: Bearer $TOKEN"
curl -s "https://law.example.tj/api/v1/academics/schedule/?group_code=3-АБВ&weekday=0"
```
