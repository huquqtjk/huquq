#!/bin/sh
set -e

echo "⏳ Интизори PostgreSQL..."
until pg_isready -h "${POSTGRES_HOST:-db}" -p "${POSTGRES_PORT:-5432}" -U "${POSTGRES_USER:-tjlaw}" >/dev/null 2>&1; do
  sleep 1
done

# Migration-ҳо дар репозиторий нигоҳ дошта мешаванд. Агар барои ягон барнома migration ҳанӯз
# сохта нашуда бошад (масалан, пас аз клон кардан), онҳо як маротиба сохта мешаванд.
if [ "${AUTO_MAKEMIGRATIONS:-1}" = "1" ]; then
  python manage.py makemigrations core accounts faculty academics library legislation practice languages \
    assessments research_career ai --noinput
fi
python manage.py migrate --noinput
python manage.py collectstatic --noinput >/dev/null

if [ "${SEED_ON_START:-0}" = "1" ]; then
  python manage.py seed_initial_data
fi

if [ -n "${DJANGO_SUPERUSER_USERNAME}" ] && [ -n "${DJANGO_SUPERUSER_PASSWORD}" ]; then
  python manage.py createsuperuser --noinput --username "$DJANGO_SUPERUSER_USERNAME" \
    --email "${DJANGO_SUPERUSER_EMAIL:-admin@localhost}" 2>/dev/null || true
fi

exec "$@"
