#!/bin/sh
set -e
# Wait for PostgreSQL
if [ -n "$POSTGRES_HOST" ]; then
  until pg_isready -h "$POSTGRES_HOST" -p "${POSTGRES_PORT:-5432}" -U "${POSTGRES_USER:-tjmedical}" >/dev/null 2>&1; do
    echo "waiting for database..."; sleep 2
  done
fi
# First start of a fresh checkout: create the initial migrations (commit them afterwards).
if [ ! -f apps/accounts/migrations/0001_initial.py ]; then
  python manage.py makemigrations accounts registry health audit --noinput
fi
python manage.py migrate --noinput
python manage.py harden_db
python manage.py collectstatic --noinput >/dev/null
if [ "$SEED_DEMO" = "1" ]; then
  python manage.py seed_demo --force
fi
exec "$@"
