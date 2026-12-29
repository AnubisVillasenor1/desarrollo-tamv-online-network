# TAMV Sovereign SkillGateway - Integracion Hermes

Entrega de codigo original para TAMV. Incluye API keys HMAC, PostgreSQL, webhooks, WebSocket con tickets de un uso en BD, reconexion, API Hermes local, cuentas de instalacion por perfil y despacho inline del CLI. No se copia ni modifica automaticamente el repositorio Hermes.

## Instalacion

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL='postgresql://tamv:secret@127.0.0.1:5432/tamv'
export TAMV_PEPPER_HEX="$(openssl rand -hex 32)"
export HERMES_API_KEY='clave-real-local'
export TAMV_ALLOWED_ORIGINS='https://tamv.example'
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/001.sql
uvicorn tamv.app:app --host 127.0.0.1 --port 8080
```

Mantener TAMV_PEPPER_HEX estable entre reinicios en gestor de secretos. No ejecutar como root. Para Hermes configurar `API_SERVER_ENABLED=true`, `API_SERVER_KEY` y `hermes gateway`. No se instala Hermes automaticamente.

## Contrato OpenAPI

FastAPI publica `/openapi.json` y `/docs`. Generar tipos TS con:

```bash
npx --yes openapi-typescript http://127.0.0.1:8080/openapi.json -o client.d.ts
npm install openapi-fetch
```

## CLI inline

`tamv.inline.enter_inline_command` se integra en el handler de Enter existente de Hermes, antes de `_pending_input`. No reemplazar archivos del upstream sin revisar version y tests. Los predicados deben existir en el CLI anfitrion. No encolar /steer, /bg, /btw, /stop si un predicado los reclama. /model usa el handoff del anfitrion. Plugins busy_policy=dispatch se despachan en thread pool.

## Cloud Accounts

`InstallRegistry` persiste el account ID por perfil con reemplazo atomico y modo 0600; mantiene generaciones para invalidar resultados tardios. El token OAuth se obtiene solo por las APIs oficiales del Hermes instalado y **no** se guarda en el registro. Las llamadas `discover/start/connect/mint` del codigo suministrado por el usuario deben seguir usando `accounts.session_for` en el Hermes anfitrion, nunca aceptar un account_id ajeno ni tokens de cliente. El registro no es un sustituto del lock multiproceso original de Hermes.

## Seguridad y limites

- Validacion CROWN actual: scopes de API Key; falta evaluador completo ABAC y RLS PostgreSQL.
- Webhook usa pepper compartido y tenant declarado por remitente; NO exponer como endpoint multi-tenant publico sin secretos por tenant y mapeo de autoridad.
- WebSocket permite replay bajo tenant con ticket unico almacenado en BD, pero el cursor del cliente es volatil y los eventos nuevos se obtienen por polling.
- No incluye worker outbox ni entrega de webhooks salientes.
- No incluye NVIDA firmado, AES-GCM ni KMS persistente: incorporar modulo auditado antes de afirmar esas capacidades.
- El respaldo requiere pg_dump y age; no se ejecuta automaticamente, no implementa PITR, probar restauracion.
- No se verifico integracion con Hermes en vivo ni PostgreSQL; pruebas locales solo cubren componentes sin servicios externos.
- No usar `TAMV_PEPPER_HEX` de ejemplo ni exponer Hermes a Internet sin proxy TLS y politicas de herramientas.
