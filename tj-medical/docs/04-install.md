# 04. Дастури насб (Installation)

## A. Намоиш бе сервер (1 дақиқа)

Файли `TJ-MEDICAL-Demo.html`-ро дар Chrome, Edge, Firefox ё Safari кушоед (дар компютер ё телефон). Маълумот дар `localStorage`-и ҳамон браузер нигоҳ дошта мешавад; «Танзимот → Намоиш → Барқарор кардан» онро аз нав месозад.

Аз нав сохтан: `cd web && npm install && npm run demo` → `web/dist/TJ-MEDICAL-Demo.html`.

## B. Низоми пурра бо Docker (тавсия)

Талабот: Docker 24+ ва Docker Compose v2, 4 ГБ RAM.

```bash
git clone <repo> tj-medical && cd tj-medical
docker compose --env-file .env.demo up --build
```
- Сомона ва API: http://localhost:8080 (nginx → web:3000 ва backend:8000)
- Маълумоти намоишӣ худкор бор мешавад (`SEED_DEMO=1`). Рамзҳои SMS: `docker compose logs -f backend` ё дар саҳифаи воридшавӣ.
- Консоли MinIO: дар `docker-compose.yml` порти 9001-ро кушоед, агар лозим бошад.

Бори аввал `entrypoint.sh` миграцияҳоро месозад (`makemigrations`) — онҳоро ба Git илова кунед: `docker compose cp backend:/srv/backend/apps ./backend/` ё дар муҳити таҳия `python manage.py makemigrations`.

## C. Муҳити таҳия (developer)

### Backend
```bash
cd backend
python3.12 -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
export DJANGO_DEBUG=1                                   # Windows PowerShell: $env:DJANGO_DEBUG="1"
python manage.py makemigrations accounts registry health audit
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8000
```
Бе `POSTGRES_DB` SQLite истифода мешавад (танҳо барои таҳия). Барои PostgreSQL тағйирёбандаҳои `POSTGRES_*`-ро гузоред.

Санҷишҳо: `python -m pytest` (core + API).

### Web
```bash
cd web
npm install
npm run dev            # http://localhost:3000, /api → localhost:8000
npm run dev:mock       # бе backend, бо сервери намоишии дохилӣ
npm run typecheck && npm run i18n:check
```

### Mobile (Flutter 3.22+)
```bash
cd mobile
python3 tool/setup_platforms.py
flutter pub get
dart run flutter_launcher_icons
flutter run --dart-define=API_BASE=http://10.0.2.2:8080     # эмулятори Android
flutter run -d windows --dart-define=API_BASE=http://localhost:8080
```

## D. Истеҳсол (production) — кӯтоҳ

1. `cp .env.example .env` ва **ҳар** қимати `CHANGE`-ро иваз кунед (калидҳоро бо фармони дар файл навишташуда созед).
2. `DJANGO_DEBUG=0`, `DEV_EXPOSE_OTP=0`, `SEED_DEMO=0`, `SMS_BACKEND=http` (шартнома бо оператор).
3. Калиди имзо: `python -c "from core.signing import RecordSigner as R; open('signing_ed25519.pem','wb').write(R.generate('tjm-prod-1').private_pem())"` → ба `backend_secrets` volume, иҷозати 600.
4. nginx: `infra/nginx/nginx-tls.conf` + сертификатҳо.
5. `ENV_FILE=.env docker compose --env-file .env up -d --build`
6. `docker compose exec backend python manage.py createsuperuser` (ҳисоби аввалини маъмури система).
7. Нусхаи захиравӣ ва мониторинг: `docs/06-server-admin.md`.

Сервер бидуни калидҳои рамзгузорӣ ва бо `DEBUG=0` оғоз намешавад — ин қасдан аст.
