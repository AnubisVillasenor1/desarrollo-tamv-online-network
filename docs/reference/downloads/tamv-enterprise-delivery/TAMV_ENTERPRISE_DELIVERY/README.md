# TAMV Enterprise Delivery 1.0 - Núcleo ejecutable de referencia
**NO es el ecosistema TAMV completo, ni una versión de producción.**
Contiene código fuente, 16 endpoints, OpenAPI exportable, 3 skills, 3 tools, motor de políticas estáticas, registro RDM, consentimiento de demostración, ledger BookPI local, métricas, Docker, scripts y tests.

## Inicio rápido
```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
export TAMV_ADMIN_TOKEN=replace-with-long-random-secret
export TAMV_DB=./tamv.db
sh scripts/start.sh
```
API: http://127.0.0.1:8000/docs

## Verificación
`pytest -q` y `python scripts/export_openapi.py`.

## Aviso de seguridad
La autenticación es un único token de administrador. Los endpoints no aplican políticas por usuario. Las decisiones de gobernanza son informativas, NO enforcement. La cadena BookPI no es inmutable frente a administradores de DB. No publicar ni usar datos sensibles.

Consulta `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/IMPLEMENTATION.md`, `docs/ROADMAP.md`.
