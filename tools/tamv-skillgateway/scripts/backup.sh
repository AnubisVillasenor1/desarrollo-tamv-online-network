#!/bin/sh
set -eu
: "${DATABASE_URL:?DATABASE_URL required}"
: "${BACKUP_DIR:?BACKUP_DIR required}"
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT required}"
mkdir -p "$BACKUP_DIR"
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp="$BACKUP_DIR/.tamv-$stamp.tmp"
out="$BACKUP_DIR/tamv-$stamp.dump.age"
trap 'rm -f "$tmp"' EXIT INT TERM
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --no-acl --file="$tmp"
age -r "$BACKUP_AGE_RECIPIENT" -o "$out" "$tmp"
sha256sum "$out" > "$out.sha256"
rm -f "$tmp"
printf 'Encrypted backup: %s\n' "$out"
