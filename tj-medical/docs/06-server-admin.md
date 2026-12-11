# 06. Дастури идоракунии сервер (Server Administration)

## Инфрасохтори тавсияшуда (марҳилаи пилотӣ)

| Сервер | Ҳадди ақал | Вазифа |
|---|---|---|
| app ×2 | 4 vCPU, 8 ГБ RAM | backend (gunicorn), web (Next.js), nginx — паси балансировщик |
| db (primary + replica) | 8 vCPU, 32 ГБ RAM, SSD RAID-10 | PostgreSQL 16, streaming replication |
| storage | 2+ ТБ | MinIO (ё S3-и дигар) бо репликатсия |
| backup | ҷудо, дар маркази дигари маълумот | нусхаҳои рамзгузоришуда |

Ҳамаи серверҳо дар қаламрави Ҷумҳурии Тоҷикистон (локализатсияи маълумот), шабакаи дохилии ҷудо, дастрасии SSH танҳо бо калид ва VPN.

## Фармонҳои асосӣ

```bash
docker compose ps                                    # ҳолат
docker compose logs -f backend                       # логҳо
docker compose exec backend python manage.py migrate # миграция пас аз навсозӣ
docker compose exec backend python manage.py harden_db      # триггерҳои append-only
docker compose exec backend python manage.py verify_audit   # санҷиши занҷири аудит
docker compose exec backend python manage.py createsuperuser
```

## Навсозӣ (update)

1. Нусхаи захиравӣ (поён). 2. `git pull` ва санҷиш дар staging. 3. `docker compose build && docker compose up -d`. 4. `migrate`, `harden_db`. 5. `curl https://<host>/api/v1/health` → `{"status":"ok"}`.

## Нусхаи захиравӣ ва барқароркунӣ (Backup & Disaster Recovery)

- `infra/scripts/backup.sh` — ҳар шаб: `pg_dump` + файлҳои MinIO, рамзгузорӣ бо [age](https://age-encryption.org) (калиди кушода дар сервер, калиди пӯшида — дар сейфи масъул), SHA-256, 30 рӯз маҳаллӣ + нусха ба маркази дуюм.
- Cron: `15 2 * * * BACKUP_AGE_RECIPIENT=age1... /opt/tjmedical/infra/scripts/backup.sh`
- **Ҳар моҳ** санҷиши барқароркунӣ дар сервери алоҳида: `infra/scripts/restore.sh <file> <key>` → `verify_audit`.
- Ҳадафҳо: RPO ≤ 24 соат (бо WAL-archiving ≤ 15 дақ.), RTO ≤ 4 соат.
- PostgreSQL: репликатсияи streaming ва `archive_command` барои WAL (Point-in-Time Recovery).

## Калидҳо ва махфиятҳо

| Калид | Ҷой | Иваз |
|---|---|---|
| `DJANGO_SECRET_KEY`, `JWT_SIGNING_KEY`, `OTP_HASH_SECRET` | `.env` (иҷозат 600) / хазинаи махфиятҳо | Ҳангоми шубҳа; JWT иваз → ҳама аз нав ворид мешаванд |
| `FIELD_ENCRYPTION_KEYS` | `.env` | Калиди нав `k2:...` илова → `FIELD_ENCRYPTION_ACTIVE_KEY=k2`; калидҳои кӯҳна барои хондан мемонанд |
| `FILE_MASTER_KEY` | `.env` | Envelope: ҳар файл калиди худро дорад; иваз = аз нав печондани калидҳои файлҳо |
| Калиди имзои Ed25519 | volume `backend_secrets` | Ҳар сол; калиди кушодаи кӯҳна барои санҷиши имзоҳои кӯҳна нигоҳ дошта мешавад |

Дар истеҳсол тавсия: HSM ё хазинаи махфиятҳо (масалан HashiCorp Vault).

## Мониторинг

- Health: `GET /api/v1/health` (ҳар 30 сония), `GET /api/v1/national/health` (панели марказ).
- Огоҳиҳои амниятӣ дар панел: бастани ҳисобҳо, ҳамлаи паролӣ аз як IP (20 кӯшиш/10 дақ.), истифодаи такрории токен, дастрасии фавқулода, баррасии «беасос», вайроншавии занҷири аудит.
- Тавсия: Prometheus + Grafana (node/postgres exporters), Loki барои логҳо; огоҳӣ ба дежурный.
- Ҳар рӯз: `verify_audit` аз cron; натиҷаи номуваффақ → огоҳии муҳим.

## Логҳо

Логҳои gunicorn/nginx маълумоти тиббӣ надоранд. `X-Request-ID` дар ҳар ҷавоб барои пайгирӣ. Нигоҳдорӣ: 1 сол (ё мувофиқи қонун), дар захираи ҷудо.

## Масштаб

Backend stateless аст → чанд контейнер паси nginx/балансировщик. Redis — ягона барои маҳдудиятҳо. PostgreSQL: индексҳо дар `patient+section+is_current`, `audit(seq)`, `timestamp`; партишн кардани `audit_auditlog` аз рӯи моҳ ҳангоми ҳаҷми калон.
