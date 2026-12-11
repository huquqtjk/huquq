#!/bin/sh
# Encrypted daily backup of PostgreSQL + file storage. Run from cron on the host:
#   15 2 * * * /opt/tjmedical/infra/scripts/backup.sh >> /var/log/tjm-backup.log 2>&1
# Requires: docker, age (https://age-encryption.org) and the PUBLIC key of the backup officer.
set -eu
STAMP=$(date +%Y%m%d-%H%M)
DEST=${BACKUP_DIR:-/var/backups/tjmedical}
RECIPIENT=${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT to an age public key}
mkdir -p "$DEST"
docker compose exec -T db pg_dump -U "${POSTGRES_USER:-tjmedical}" -Fc "${POSTGRES_DB:-tjmedical}" \
  | age -r "$RECIPIENT" > "$DEST/db-$STAMP.dump.age"
docker compose exec -T minio sh -c 'tar -C /data -cf - .' | age -r "$RECIPIENT" > "$DEST/files-$STAMP.tar.age"
sha256sum "$DEST/db-$STAMP.dump.age" "$DEST/files-$STAMP.tar.age" > "$DEST/SHA256SUMS-$STAMP"
# keep 30 daily copies locally; copy off-site (second data center) with your transfer tool
find "$DEST" -type f -mtime +30 -delete
echo "backup $STAMP done"
