# TAMV Sovereign SkillGateway V0.2

## Entrega

Codigo Node.js 22+ con PostgreSQL, webhooks HMAC, WebSocket con tickets efimeros, replay de eventos, reconexion de cliente, generador de cliente JS desde `openapi.json`, adaptador Hermes local y script de respaldo cifrado con `age`.

## Requisitos

- Node.js 22+; npm install
- PostgreSQL y herramientas `psql`, `pg_dump`
- `age` para cifrar backups
- Hermes Agent instalado por separado, configurado con API_SERVER_ENABLED=true y API_SERVER_KEY propio.

## Configuracion

1. Crear base y usuario PostgreSQL con permisos restringidos. No usar superusuario para la aplicacion.
2. Aplicar `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/001.sql`.
3. Copiar `.env.example` a un gestor de secretos o exportar variables. **No almacenar secretos en Git**.
4. Generar `TAMV_PEPPER_B64` y `TAMV_TICKET_SECRET_B64` con `openssl rand -base64 32`. Conservarlos de manera persistente y segura.
5. Iniciar Hermes con API local en 127.0.0.1:8642 y configurar HERMES_API_KEY.
6. `npm install && npm test && npm run generate:client && npm start`.
7. Exponer la API solo tras proxy TLS, con `wss://` para WebSocket, o mantener todo en loopback para pruebas.

## Operaciones

- POST /v1/live/ticket con bearer de alcance `events.read`: devuelve ticket de 30 s.
- WS /v1/live con subprotocolo `tamv.ticket.<ticket>`: replay por secuencia.
- POST /v1/events con bearer de alcance `events.write`.
- POST /v1/webhooks/inbound con firma HMAC y deduplicacion en PostgreSQL.
- POST /v1/hermes/chat con bearer de alcance `hermes.chat`.
- GET /healthz.

## Backup

`DATABASE_URL=... BACKUP_DIR=/ruta/segura BACKUP_AGE_RECIPIENT=age1... sh scripts/backup.sh`

Restaurar en una base de datos de recuperacion: `age -d -i identity.txt backup.dump.age > backup.dump` y `pg_restore --clean --if-exists --no-owner --dbname="$RECOVERY_DATABASE_URL" backup.dump`. Ejecutar solo en entorno aislado de recuperacion y probar integridad. No incluye copia automatica externa ni plan PITR/WAL.

## Limitaciones de seguridad y produccion

- La prueba automatizada cubre logica local; no se ejecuto una instancia PostgreSQL ni una instancia Hermes real.
- El sistema de tickets WebSocket usa deduplicacion en memoria. Para multiples replicas usar almacenamiento compartido transaccional y revocacion distribuida.
- Los tickets transportados como subprotocolos pueden aparecer en registros del proxy; deben redactarse. Usar TLS y no permitir el registro de cabeceras sensibles.
- El cliente reanuda desde la ultima secuencia **en memoria**. Para recuperacion tras reinicio del cliente guardar cursor en almacenamiento seguro y usar deduplicacion de eventos.
- El replay no realiza push automatico de eventos nuevos. El cliente necesita solicitar replay de forma periodica o el servidor debe añadir notificacion via PostgreSQL LISTEN/NOTIFY o broker.
- El esquema `tamv_webhook_outbox` incluye cola y reintentos, pero falta el worker de despacho con destinos administrados.
- El destino saliente de webhooks aun requiere proteccion SSRF a nivel de resolucion DNS, IP de destino y egress proxy.
- El generador crea cliente JavaScript real para las operaciones basicas del OpenAPI, **no** genera tipos TypeScript completos ni valida JSON Schema en runtime. Para clientes TS estrictos utilizar `openapi-typescript` + `openapi-fetch`.
- La validacion de tenant en webhook usa el tenant declarado en el cuerpo y un secreto global: para produccion usar secretos por tenant y resolver tenant desde el endpoint/credencial, no desde el cuerpo.
- CROWN en el servidor V0.2 valida scopes; no ejecuta el motor completo de politicas del nucleo V0.1.
- Para operaciones criticas: rate limits, auditoria externa, RLS en PostgreSQL, KMS, backups PITR, pruebas de restauracion, validacion de schemas y aislamiento de servicios.
- No activar ejecucion de herramientas peligrosas en Hermes sin politicas de aprobacion y aislamiento.
