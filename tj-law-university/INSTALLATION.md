# Насб

## 1. Талабот

- Docker 24+ ва Docker Compose v2
- Сервер: ҳадди ақал 2 CPU, 4 ГБ RAM, 40 ГБ диск (барои видео — бештар)
- Домен ва сертификати TLS (барои истифодаи воқеӣ)

## 2. Насб бо Docker (тавсияшаванда)

```bash
git clone <repo> tj-law-university && cd tj-law-university
cp .env.example .env
```
Дар `.env` ҳатман иваз кунед: `DJANGO_SECRET_KEY`, `JWT_SIGNING_KEY`, `POSTGRES_PASSWORD`, `DJANGO_ALLOWED_HOSTS`,
`DJANGO_CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, танзимоти почта.

Калиди тасодуфӣ:
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

Сертификат:
```bash
./scripts/dev-cert.sh localhost        # санҷиши маҳаллӣ
# ё сертификатҳои Let's Encrypt-ро ба nginx/certs/fullchain.pem ва privkey.pem гузоред
```

Оғоз:
```bash
docker compose up -d --build
docker compose logs -f backend      # интизор шавед: «Маълумоти ибтидоӣ ворид карда шуд.»
make superuser                      # Super Admin
```

Ҳангоми оғози аввал `entrypoint.sh`:
1. интизори PostgreSQL мешавад;
2. migration-ҳоро месозад (агар дар репозиторий набошанд) ва иҷро мекунад;
3. файлҳои статикиро ҷамъ мекунад;
4. агар `SEED_ON_START=1` бошад — `seed_initial_data`-ро иҷро мекунад.

Пас аз оғози аввал `SEED_ON_START=0` гузоред (фармон idempotent аст, вале ҷадвалро аз нав менависад).

## 3. Migration-ҳо дар репозиторий

```bash
make migrations      # файлҳои backend/apps/*/migrations/0001_*.py сохта мешаванд
git add backend/apps/*/migrations && git commit -m "Initial migrations"
```
Пас аз ин дар `.env` `AUTO_MAKEMIGRATIONS=0` гузоред.

## 4. Рушд бе Docker

Backend:
```bash
cd backend
python3.12 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
export DJANGO_DEBUG=1 POSTGRES_PASSWORD=... POSTGRES_HOST=localhost
python manage.py makemigrations core accounts faculty academics library legislation practice languages assessments research_career ai
python manage.py migrate && python manage.py seed_initial_data
python manage.py runserver
```

Frontend:
```bash
cd frontend
npm install          # pdf.worker ба public/ нусха мешавад
npm run dev          # http://localhost:3000 (дархостҳои /api ба localhost:8000 мераванд)
```

## 5. Ҳисобҳои намоишӣ (танҳо барои санҷиш)

```bash
docker compose exec backend python manage.py demo_data --create --password "Demo-Pass-2026!"
docker compose exec backend python manage.py demo_data --remove      # пеш аз истифодаи воқеӣ
```

## 6. Тестҳо

```bash
make test-unit            # модулҳои мустақил (бе Django ва PostgreSQL)
make test                 # ҳамаи тестҳои backend дар контейнер
cd frontend && npm run typecheck && npm run lint
E2E_BASE_URL=https://localhost E2E_PASSWORD="Demo-Pass-2026!" npx playwright test
```
