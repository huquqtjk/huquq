#!/bin/sh
# Барқарорсозии пойгоҳи додаҳо (ва ихтиёрӣ файлҳои media) аз нусхаи эҳтиётӣ.
#   ./scripts/restore.sh backups/db-20261213-0300.sql.gz [backups/media-20261213-0300.tar.gz]
# ДИҚҚАТ: маълумоти ҷорӣ пурра иваз карда мешавад.
set -eu
DB_FILE=${1:?"Файли db-*.sql.gz-ро нишон диҳед"}
MEDIA_FILE=${2:-}
[ -f "$DB_FILE" ] || { echo "Файл ёфт нашуд: $DB_FILE"; exit 1; }

printf "Пойгоҳи додаҳо аз %s барқарор карда шавад? Маълумоти ҷорӣ нест мешавад. [ҳа/не]: " "$DB_FILE"
read -r ANSWER
[ "$ANSWER" = "ҳа" ] || [ "$ANSWER" = "yes" ] || { echo "Бекор шуд."; exit 0; }

. ./.env
docker compose stop backend frontend scheduler
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\" WITH (FORCE);"
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE \"$POSTGRES_DB\" OWNER \"$POSTGRES_USER\";"
gunzip -c "$DB_FILE" | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 >/dev/null

if [ -n "$MEDIA_FILE" ]; then
  docker compose run --rm --user root -v "$(pwd)/$(dirname "$MEDIA_FILE"):/restore:ro" --entrypoint sh backend \
    -c "rm -rf /app/media/* && tar -xzf /restore/$(basename "$MEDIA_FILE") -C /app/media --strip-components=1"
fi
docker compose start backend frontend scheduler
echo "Барқарорсозӣ анҷом ёфт."
