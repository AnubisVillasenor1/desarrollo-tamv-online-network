# TAMV Agent Session Continuity (inspirado en Agent Host Protocol)

**Estado:** incremento nativo implementado en código y pruebas unitarias/contractuales; persistencia PostgreSQL definida por migración aditiva pero **no verificada contra una base viva** en este entorno.
**Fecha:** 2026-12-17.
**Alcance:** capa de continuidad de sesiones de agente dentro de TAMV. No es una implementación de Agent Host Protocol (AHP), no declara interoperabilidad con AHP ni con clientes como VS Code/GitHub, y no reemplaza los recibos MSR firmados.

## Qué se adoptó como insumo de diseño

El artículo sobre AHP describe un host autoritativo que conserva el estado de la sesión, clientes que envían acciones ordenadas, estado derivado por reductores deterministas, canales identificados por URI y reanudación tras reconexión. TAMV adopta esos patrones como contrato propio:

| Idea de AHP | Implementación nativa TAMV |
|---|---|
| El host conserva la sesión, no el cliente | `agent_sessions` y `agent_session_events` en PostgreSQL; el cliente sólo propone acciones |
| Canales URI obligatorios y opcionales | `tamv://agent-session/<session_id>/<canal>`; obligatorios `root`, `session`, `chat`; opcionales `terminal`, `mcp`, `telemetry` |
| Estado derivado por reductores | `reduceAgentSessionState` determinista por tipo de evento y canal |
| Acciones ordenadas por el host | `version`/`sequence` asignados dentro de una transacción con `SELECT ... FOR UPDATE` |
| Replay tras reconexión | `action_id` idempotente por sesión; `GET .../events?after=<cursor>` devuelve eventos posteriores con paginación y filtro de canal |
| La intención no se pierde en sesiones largas | `intent` inmutable con objetivo, criterios de aceptación y restricciones; `intent_digest` fijado al crear la sesión y presente en cada evento |

## Componentes implementados

- `lib/agent-session/protocol.ts`: núcleo puro sin red ni persistencia.
  - Validación estricta de intención, canales URI, acciones y payloads (incluye rechazo de claves `__proto__`/`constructor`/`prototype`).
  - Digest determinista con `lib/msr/v2/canonical.ts` (subconjunto JCS de TAMV, no declarado conforme a RFC 8785).
  - Cadena de eventos: cada evento incluye `payload_digest`, `previous_event_digest`, `event_digest` y el `intent_digest` de la sesión.
  - `verifyAgentSessionEventChain` verifica secuencia, enlace de digests, canal URI, digest del payload y digest del evento.
  - Reductores por canal con topes: chat 100 mensajes, terminal 200 entradas, MCP 200 llamadas, telemetría 200 spans; máximo 10 000 eventos por sesión.
  - `resumeAgentSessionEvents` para paginar eventos después de un cursor y filtrar por canal (máximo 200 por página).
- `lib/agent-session/server.ts`: autenticación, lectura de cuerpo, errores tipo problem+json y mapeo de filas.
- `lib/db/schema/agent-session.ts` y `migrations/0051_agent_sessions.sql`: tablas `agent_sessions` y `agent_session_events` con restricciones de forma y unicidad `(session_id, sequence)` y `(session_id, action_id)`.
- `lib/db/index.ts`: registra el esquema en Drizzle.
- `tests/agent-session-continuity.test.mjs`: 8 pruebas del núcleo y del contrato de ruta/migración.

## API autenticada (propietario exclusivo)

Todas las rutas exigen sesión de usuario TAMV, y las escrituras exigen mismo origen y usan el limitador compartido. Las respuestas usan `Cache-Control: no-store`.

| Método y ruta | Comportamiento |
|---|---|
| `POST /api/v2/agent-sessions` | Crea la sesión. Acepta `intent`, `channels` opcional y `session_id` opcional para creación idempotente; un reintento con la misma intención y canales devuelve `replayed: true`. |
| `GET /api/v2/agent-sessions` | Lista sesiones del propietario con filtro `status=active|closed` y `limit` 1–100. |
| `GET /api/v2/agent-sessions/{id}` | Devuelve la vista completa: intención, canales, estado por canal, `version`, `head_digest` y `session_digest`. |
| `POST /api/v2/agent-sessions/{id}/actions` | Agrega una acción ordenada. Valida `expected_version`, canal habilitado, tipo y payload. Replay idéntico por `action_id` (mismo canal, tipo, payload normalizado, cliente y dispositivo) devuelve el evento almacenado sin avanzar la versión; `action_id` reutilizado con otro contenido responde `409 ACTION_ID_REUSED`. |
| `GET /api/v2/agent-sessions/{id}/events` | Reanudación: `after`, `limit` (1–200) y `channel` opcional. Devuelve `events`, `next_after` y `has_more`. La verificación completa de la cadena con `verifyAgentSessionEventChain` requiere leer la secuencia sin filtrar desde el inicio. |
| `POST /api/v2/agent-sessions/{id}/close` | Cierra la sesión de forma idempotente; acciones posteriores fallan con `SESSION_NOT_ACTIVE`. |

Tipos de acción admitidos (uno por canal): `root.intent.confirm`, `session.checkpoint`, `chat.message.append`, `terminal.output.append`, `mcp.tool.call`, `telemetry.span.record`.

### Garantías de concurrencia

`POST .../actions` abre una transacción, bloquea la fila de sesión con `FOR UPDATE`, verifica si `action_id` ya existe en esa sesión, aplica el reducer y actualiza la sesión con guarda optimista por `version` antes de insertar el evento. Un conflicto de versión responde `409 VERSION_CONFLICT`; el cliente debe leer el estado actual y reenviar con la versión correcta.

## Límites explícitos

- **No es AHP.** No hay transporte AHP, negociación de capacidades, WebSocket/SSE ni interoperabilidad demostrada con implementaciones o clientes AHP.
- **Integridad, no autenticidad adversarial.** La cadena de digests detecta alteración de eventos, payloads y enlaces, pero los digests no están firmados con una clave del host; no sustituyen firmas Ed25519 ni un recibo MSR. Un operador con acceso de escritura a PostgreSQL podría recalcular la cadena.
- **Sin federación.** Las sesiones pertenecen a una cuenta y viven en la base local; no se sincronizan entre nodos ni entre dispositivos mediante un protocolo federado.
- **Persistencia no ejercitada en vivo.** El esquema, la migración y las consultas compilan y pasan `tsc --noEmit`, y las pruebas cubren el núcleo puro y el contrato estático de la ruta; en este entorno no se ejecutó la migración ni pruebas de integración contra PostgreSQL real.
- **Sin ejecución de herramientas.** `mcp.tool.call` y `terminal.output.append` son registros de observación/estado, no ejecutan herramientas ni comandos. La ejecución gobernada sigue siendo responsabilidad de `lib/governance/agent-runtime/`.
- **Sin despliegue ni verificación de producción.** No se declara la API operativa en producción hasta contar con migración aplicada, credenciales y pruebas de extremo a extremo.
