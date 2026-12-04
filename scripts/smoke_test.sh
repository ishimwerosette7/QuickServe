#!/usr/bin/env bash
set -euo pipefail
BASE_URL="${1:-http://localhost:3000}"
echo "Checking health endpoint: $BASE_URL/health"
curl --fail --silent --show-error "$BASE_URL/health"
echo
echo "Health check passed."
