#!/bin/sh
set -eu
: "${DATABASE_URL:?}"
: "${BACKUP_DIR:?}"
: "${AGE_RECIPIENT:?}"
umask 077
mkdir -p "$BACKUP_DIR"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp "$BACKUP_DIR/.tamv-XXXXXXXX")
trap 'rm -f "$tmp"' EXIT INT TERM
pg_dump --dbname="$DATABASE_URL" --format=custom --file="$tmp"
age -r "$AGE_RECIPIENT" -o "$BACKUP_DIR/tamv-$stamp.dump.age" "$tmp"
sha256sum "$BACKUP_DIR/tamv-$stamp.dump.age" > "$BACKUP_DIR/tamv-$stamp.sha256"
