#!/bin/sh
set -eu
: "${TAMV_ADMIN_TOKEN:?Set TAMV_ADMIN_TOKEN}"
BASE="${TAMV_URL:-http://127.0.0.1:8000}"
AUTH_HEADER="Authorization: Bearer ${TAMV_ADMIN_TOKEN}"
curl -fsS "$BASE/health"
printf '\n'
curl -fsS -H "$AUTH_HEADER" "$BASE/v1/bookpi/verify"
printf '\n'
