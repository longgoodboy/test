#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-}"

if [[ -z "$BASE_URL" ]]; then
  echo "Usage: scripts/verify_backend_health.sh https://api.yourdomain.com" >&2
  exit 2
fi

TARGET="${BASE_URL%/}/health"
echo "Checking $TARGET"
curl --fail --show-error --silent --retry 5 --retry-delay 3 "$TARGET"
echo
echo "Health check OK"
