# Manual de construcción y validación
## Instalación local
```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
export TAMV_ADMIN_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
export TAMV_DB=./tamv.db
sh scripts/start.sh
```
En otra terminal exporta el mismo token y ejecuta `sh scripts/smoke.sh`.

## Docker
```bash
cp .env.example .env
# Editar .env con secreto aleatorio
# docker compose lee .env
docker compose -f compose.yaml up --build -d
```

## Validación
```bash
pytest -q
python scripts/export_openapi.py
```

## Política de promoción
1. Compilación y pruebas verdes.
2. Auth real con claims verificados.
3. Permisos aplicados en cada operación.
4. RLS y aislamiento de datos.
5. Logs sin secretos.
6. Anclaje externo del ledger.
7. Pruebas de restauración.
8. Pruebas de carga y seguridad.
9. Despliegue con rollback.
10. Evidencia BookPI vinculada al release.
