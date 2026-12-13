# Интишор дар сервер

## 1. Омодасозии сервер (Ubuntu 22.04/24.04)

```bash
sudo apt update && sudo apt install -y ca-certificates curl git ufw
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER      # пас аз ин аз нав ворид шавед
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 2. Код ва танзимот

```bash
git clone <repo> /opt/tj-law-university && cd /opt/tj-law-university
cp .env.example .env && chmod 600 .env && nano .env
```

## 3. Сертификати TLS (Let's Encrypt)

```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d law.example.tj      # nginx бояд қатъ бошад
sudo cp /etc/letsencrypt/live/law.example.tj/fullchain.pem nginx/certs/
sudo cp /etc/letsencrypt/live/law.example.tj/privkey.pem  nginx/certs/
```
Навсозии худкор: cron `certbot renew --deploy-hook "cp … && docker compose exec nginx nginx -s reload"`.

## 4. Оғоз

```bash
docker compose up -d --build
docker compose ps                  # ҳамаи хизматҳо «healthy/running»
make superuser
curl -k https://localhost/api/health/
```
Пас аз оғози аввал: `SEED_ON_START=0`; migration-ҳоро сабт кунед (`make migrations`, commit) ва `AUTO_MAKEMIGRATIONS=0`.

## 5. Навсозӣ

```bash
git pull
make backup
docker compose up -d --build
docker compose exec backend python manage.py migrate
```

## 6. CI/CD

`.github/workflows/ci.yml`:
- **backend** — ruff, migration-ҳо, `migrate`, `seed_initial_data`, pytest бо PostgreSQL;
- **frontend** — `tsc`, ESLint, `next build`;
- **docker** — сохтани тасвирҳо дар `main`.

Барои интишори худкор дар охири workflow қадами SSH илова кунед:
```yaml
- uses: appleboy/ssh-action@v1
  with:
    host: ${{ secrets.DEPLOY_HOST }}
    username: ${{ secrets.DEPLOY_USER }}
    key: ${{ secrets.DEPLOY_KEY }}
    script: cd /opt/tj-law-university && git pull && make backup && docker compose up -d --build
```

## 7. Мониторинг ва нигоҳдорӣ

| Чӣ | Чӣ тавр |
|---|---|
| Саломатӣ | `GET /api/health/` (200 — хуб, 503 — пойгоҳи додаҳо дастнорас) |
| Сабтҳо | `make logs`; `docker compose logs backend --since 1h` |
| Нусхаи эҳтиётӣ | `backups/` — ҳар рӯз; ба сервери дигар нусха кунед (`rsync`) |
| Корҳои давравӣ | хизмати `scheduler`: ҳар 10 дақиқа кӯшишҳои вақташон гузашта ва огоҳиномаҳо |
| Ҷой дар диск | `docker system df`; ҳаҷми `media` |

## 8. Миқёс

- `gunicorn --workers 3` дар `backend/Dockerfile`; барои сервери калон 2×CPU+1 гузоред.
- Барои бори зиёд: PostgreSQL-и алоҳида (managed), нигоҳдории объектӣ барои media, якчанд нусхаи `backend` паси nginx.
- Видеоҳои калонро пешакӣ ба H.264/MP4 табдил диҳед.
