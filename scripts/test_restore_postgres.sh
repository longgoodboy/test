#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
TARGET_DATABASE_URL="${2:-${STAGING_DATABASE_URL:-}}"

if [[ -z "$BACKUP_FILE" || -z "$TARGET_DATABASE_URL" ]]; then
  echo "Usage: scripts/test_restore_postgres.sh path/to/backup.dump[.gz] <target_database_url>" >&2
  echo "Or set STAGING_DATABASE_URL and pass only the backup file." >&2
  exit 2
fi

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

WORK_FILE="$BACKUP_FILE"
TEMP_FILE=""

if [[ "$BACKUP_FILE" == *.gz ]]; then
  TEMP_FILE="$(mktemp)"
  gunzip -c "$BACKUP_FILE" > "$TEMP_FILE"
  WORK_FILE="$TEMP_FILE"
fi

cleanup() {
  if [[ -n "$TEMP_FILE" && -f "$TEMP_FILE" ]]; then
    rm -f "$TEMP_FILE"
  fi
}
trap cleanup EXIT

pg_restore --clean --if-exists --no-owner --no-acl --dbname "$TARGET_DATABASE_URL" "$WORK_FILE"
echo "Restore test completed. Run schema verification against the target database next."
