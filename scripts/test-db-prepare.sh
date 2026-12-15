#!/usr/bin/env bash
set -euo pipefail

: "${TEST_DATABASE_URL:?TEST_DATABASE_URL is required}"
case "$TEST_DATABASE_URL" in
  *test*) ;;
  *)
    echo "Refusing to run test DB preparation against non-test database URL" >&2
    exit 1
    ;;
esac

psql "$TEST_DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
echo "Test database prepared with pg_trgm."
