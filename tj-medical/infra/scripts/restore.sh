#!/bin/sh
# Restore drill (do it monthly on a separate server). Usage: restore.sh db-YYYYmmdd-HHMM.dump.age key.txt
set -eu
age -d -i "$2" "$1" | docker compose exec -T db pg_restore -U "${POSTGRES_USER:-tjmedical}" -d "${POSTGRES_DB:-tjmedical}" --clean --if-exists
docker compose exec backend python manage.py verify_audit
