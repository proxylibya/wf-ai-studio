#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR/pg" "$BACKUP_DIR/minio"

: "${DATABASE_URL:?DATABASE_URL is required}"
PG_DUMP_FILE="$BACKUP_DIR/pg/wafar_${TIMESTAMP}.dump"

echo "Creating PostgreSQL backup at $PG_DUMP_FILE"
pg_dump -Fc "$DATABASE_URL" -f "$PG_DUMP_FILE"

if command -v mc >/dev/null 2>&1 && [[ -n "${S3_BUCKET:-}" ]]; then
  mc mirror --overwrite "local/$S3_BUCKET" "$BACKUP_DIR/minio/$TIMESTAMP"
fi

# Retain 30 days (D-080)
find "$BACKUP_DIR/pg" -type f -name '*.dump' -mtime +30 -delete
echo "Backup complete: $PG_DUMP_FILE"
