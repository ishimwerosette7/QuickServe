#!/usr/bin/env bash
set -euo pipefail
GROUP_NAME="quickserve"
SERVICE_USER="quickserve"
APP_DIR="/opt/quickserve"
LOG_DIR="/var/log/quickserve"

if ! getent group "$GROUP_NAME" >/dev/null; then
  sudo groupadd --system "$GROUP_NAME"
fi
if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  sudo useradd --system --gid "$GROUP_NAME" --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi
sudo install -d -o "$SERVICE_USER" -g "$GROUP_NAME" -m 0750 "$APP_DIR"
sudo install -d -o "$SERVICE_USER" -g "$GROUP_NAME" -m 0750 "$LOG_DIR"
echo "Linux service account and directories are ready."
id "$SERVICE_USER"
sudo stat -c '%A %U:%G %n' "$APP_DIR" "$LOG_DIR"
