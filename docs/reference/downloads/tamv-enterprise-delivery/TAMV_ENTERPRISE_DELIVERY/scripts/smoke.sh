#!/bin/sh
set -eu
: "${TAMV_ADMIN_TOKEN:?Set TAMV_ADMIN_TOKEN}"
BASE="${TAMV_URL:-http://127.0.0.1:8000}"
curl -fsS "$BASE/health"
printf '\n'
curl -fsS -H "Authorization: Bearer $TAMV_ADMIN_TOKEN" "$BASE/v1/bookpi/verify"
printf '\n'
