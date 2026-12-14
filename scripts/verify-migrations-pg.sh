#!/usr/bin/env bash
# Aplica todas las migraciones en orden sobre una base DESECHABLE y falla en el primer error.
# Uso: PGHOST=... PGPORT=... PGUSER=... PGDATABASE=base_desechable scripts/verify-migrations-pg.sh
# Nunca apuntar a una base con datos reales.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in $(ls migrations/*.sql | sort); do
  psql -v ON_ERROR_STOP=1 -q -f "$f" >/dev/null || { echo "FALLO: $f" >&2; exit 1; }
done
echo "OK: $(ls migrations/*.sql | wc -l) migraciones aplicadas"
