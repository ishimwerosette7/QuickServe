#!/usr/bin/env bash
set -euo pipefail
echo "=== Hostname ==="
hostname
echo "=== Addresses ==="
ip -brief address
echo "=== Routes ==="
ip route
echo "=== DNS test ==="
getent hosts google.com || true
echo "=== QuickServe port 3000 ==="
if command -v ss >/dev/null 2>&1; then
  ss -lntp | grep ':3000' || echo "Port 3000 is not listening yet."
else
  echo "ss command is not installed."
fi
