#!/usr/bin/env bash
set -euo pipefail

DUMP_FILE="${1:?Usage: restore-pg.sh <path-to-dump>}"
TARGET_DB_URL="${TEST_DATABASE_URL:?TEST_DATABASE_URL must be set for restore verification}"

echo "Restoring $DUMP_FILE into scratch/test database..."
pg_restore --clean --if-exists --no-owner -d "$TARGET_DB_URL" "$DUMP_FILE"
psql "$TARGET_DB_URL" -c "SELECT extname FROM pg_extension WHERE extname = 'pg_trgm';"
echo "Restore verification complete."
