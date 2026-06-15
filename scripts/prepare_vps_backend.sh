#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${1:-/opt/study-learn-backend}"
APP_USER="${2:-${SUDO_USER:-$USER}}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required. Install Docker before running this script." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required. Install docker compose before running this script." >&2
  exit 1
fi

if ! id "$APP_USER" >/dev/null 2>&1; then
  echo "User '$APP_USER' does not exist." >&2
  exit 1
fi

mkdir -p "$APP_DIR"
mkdir -p "$APP_DIR/deploy/nginx"
mkdir -p "$APP_DIR/logs"
mkdir -p "$APP_DIR/backups"

chown -R "$APP_USER:$APP_USER" "$APP_DIR"
chmod 750 "$APP_DIR"
chmod 750 "$APP_DIR/deploy" "$APP_DIR/deploy/nginx" "$APP_DIR/logs" "$APP_DIR/backups"

echo "VPS backend directory prepared: $APP_DIR"
echo "Owner: $APP_USER"
echo "Next: configure Cloudflare Tunnel to http://127.0.0.1:8081"
