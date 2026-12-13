# MY LIFE OS — REST API

Асос: `https://ДОМЕН/api/` · Аутентификатсия: `Authorization: Token <token>` · Маблағҳо: сатр бо 2 рақам (`"15.00"`), TJS.

## Воридшавӣ
| Метод | Роҳ | Тавсиф |
|---|---|---|
| POST | `/api/auth/register/` | `{username, password, first_name?, lang?}` → `{token}` |
| POST | `/api/auth/token/` | `{username, password}` → `{token, user}` (токени кӯҳна бекор мешавад; мӯҳлат `TOKEN_TTL_DAYS`) |
| GET/PATCH | `/api/me/` | Профил ва меъёрҳо |
| GET | `/api/health/` | Санҷиши кори сервер (бе токен) |

## Синхронкунии PWA
| Метод | Роҳ | Тавсиф |
|---|---|---|
| GET | `/api/docs/<key>/` | `key`: `profile`, `health`, `m-YYYY-MM`, `rc-<id>` → `{key, data, ts}` ё 404 |
| PUT | `/api/docs/<key>/` | JSON-и ҳуҷҷат (бо `_ts`). Нусхаи кӯҳнатар → 409. Ба ҷадвалҳо гузаронида мешавад |

## Ҷадвалҳо (CRUD)
`/api/monthly_plans/`, `/api/goals/`, `/api/schedules/`, `/api/daily_tasks/`, `/api/incomes/`, `/api/expenses/`, `/api/budgets/`,
`/api/shopping_lists/`, `/api/shopping_items/`, `/api/meals/`, `/api/food_items/` (танҳо хондан), `/api/health_records/`, `/api/workouts/`,
`/api/debts/`, `/api/reminders/`, `/api/reports/` (хондан), `/api/ai_conversations/` (хондан).

* Филтрҳо: `?date=2026-12-13`, `?from=2026-12-01&to=2026-12-31`, `?category=food`, `?status=open`, `?limit=&offset=`.
* **DELETE** танҳо бо `?confirm=1` ва soft delete (`deleted_at`) — сабт воқеан нест намешавад.
* Пайванд ба сабти корбари дигар манъ аст (400).

## Ҳисобҳо ва ҳисобот
| Метод | Роҳ | Тавсиф |
|---|---|---|
| GET | `/api/summary/?date=` | Dashboard: вазифаҳо, молияи рӯз/моҳ, буҷет (`allow_today`), огоҳиҳои лимит, бақия, саломатӣ, калория |
| GET | `/api/reports/<day\|week\|month>/?date=&format=json\|xlsx\|pdf` | Ҳисобот; `xlsx`/`pdf` — файл |
| POST | `/api/ai/ask/` | `{question, lang?}` → `{answer}` (калиди `ANTHROPIC_API_KEY` лозим; 30 савол/соат) |
| GET | `/api/export/` | Ҳамаи маълумоти шахсӣ (JSON) |

## Формулаҳо
* `spend` = хароҷот − пасандоз (категорияи `savings`).
* `allow_today` = (буҷети моҳ − spend то дирӯз) ÷ рӯзҳои боқимонда (бо имрӯз) − spend имрӯз; бо ROUND_HALF_UP то 0.01.
* `balance` = бақияи ибтидоӣ + ҳамаи даромадҳо − ҳамаи хароҷотҳо.
* Пешрафти ҳадаф (`sessions`) = вазифаҳои иҷрошуда ÷ ҳамаи вазифаҳои ҳадаф; (`weight`) = (вазни оғоз − вазни ҳозира) ÷ (вазни оғоз − мақсад); (`savings`) = пасандоз дар давра ÷ мақсад.
