#!/bin/sh
set -eu
: "${TAMV_ADMIN_TOKEN:?Set TAMV_ADMIN_TOKEN}"
uvicorn app.main:app --host 127.0.0.1 --port 8000
