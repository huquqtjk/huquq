#!/bin/sh
# Нусхаи эҳтиётии пойгоҳи додаҳо ва файлҳои media.
# Дар контейнери «backup» ҳар 24 соат иҷро мешавад; дастӣ: make backup
set -eu
STAMP=$(date +%Y%m%d-%H%M)
DIR=${BACKUP_DIR:-/backups}
KEEP=${BACKUP_KEEP_DAYS:-14}
mkdir -p "$DIR"

pg_dump --no-owner --format=plain | gzip -9 > "$DIR/db-$STAMP.sql.gz.part"
mv "$DIR/db-$STAMP.sql.gz.part" "$DIR/db-$STAMP.sql.gz"

if [ -d /srv/media ]; then
  tar -czf "$DIR/media-$STAMP.tar.gz.part" -C /srv media
  mv "$DIR/media-$STAMP.tar.gz.part" "$DIR/media-$STAMP.tar.gz"
fi

# Нусхаҳои кӯҳна нест карда мешаванд
find "$DIR" -name 'db-*.sql.gz' -mtime +"$KEEP" -delete
find "$DIR" -name 'media-*.tar.gz' -mtime +"$KEEP" -delete
echo "Нусхаи эҳтиётӣ омода шуд: $DIR/db-$STAMP.sql.gz"
