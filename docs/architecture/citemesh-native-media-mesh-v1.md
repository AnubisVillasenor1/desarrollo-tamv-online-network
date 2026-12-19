# CITEMESH — malla nativa de medios v1

**Estado de este documento:** describe la implementación versionada en el repositorio y su verificación local. No certifica despliegue, conectividad WebRTC real, disponibilidad regional ni operación en producción.

| Dimensión | Estado verificable |
|---|---|
| Código de control plane, SFU, cliente y migración | `IMPLEMENTED` en el árbol de este repositorio |
| Pruebas unitarias y contractuales locales | `TESTED` sólo tras ejecutar los comandos de la sección [Verificación local](#verificación-local) sobre el SHA candidato |
| Migración aplicada en PostgreSQL | `NOT VERIFIED`: no hay base de datos de producción en esta verificación |
| Nodos SFU desplegados, DNS/TLS, puertos UDP y relays entre regiones | `NOT VERIFIED`: requiere infraestructura y evidencia de ejecución reales |

## Propósito y límites

CITEMESH implementa salas de audio/vídeo sobre WebRTC con un SFU regional propio basado en `mediasoup`, selección de región medida desde el navegador, relays interregionales mediante `PipeTransport` con SRTP y un plano de control Next.js que persiste salas, nodos, heartbeats y muestras de calidad en PostgreSQL.

Límites explícitos:

- Un nodo configurado no se considera vivo: requiere un heartbeat autenticado y reciente (`<= 45 s`) y el endpoint de join-token sólo anuncia nodos cuyo origen HTTPS exacto esté en `CITEMESH_SFU_ORIGINS`.
- Los tests no generan tráfico RTP real ni prueban NAT traversal; la conectividad depende de DNS, certificados TLS, puertos UDP `CITEMESH_RTC_MIN_PORT`–`CITEMESH_RTC_MAX_PORT` y direccionamiento entre peers desplegados.
- Este repositorio no aprovisiona TURN ni infraestructura de red; no hay evidencia de conectividad entre regiones sin verificación operativa independiente.
- La selección de región es enrutamiento consultivo, no autorización. La pertenencia a la sala y su visibilidad se validan en el servidor.
- No se declara cumplimiento de producción, conformidad post-cuántica, equivalencia taxonómica ni certificación externa.

## Superficies implementadas

| Capa | Rutas principales | Responsabilidad |
|---|---|---|
| Portal web | `app/citemesh/page.tsx`, `app/citemesh/rooms/[roomId]/page.tsx`, `app/citemesh/monitoring/page.tsx` | UI autenticada de salas, llamada y monitorización admin |
| Componentes | `components/citemesh/citemesh-rooms.tsx`, `citemesh-room.tsx`, `citemesh-monitor.tsx` | Crear/listar salas, incrustar el SFU vía `iframe`, medir RTT y enviar telemetría |
| Control plane | `app/api/v1/citemesh/**/route.ts` | Salas, join-token, telemetría, monitorización, heartbeat y mantenimiento |
| Política pura | `services/isabella/src/fabric/citemesh-media-mesh.ts` | Ranking de regiones, frescura de heartbeat/probe, plan adaptativo y resumen de `RTCStatsReport` |
| Bus de eventos | `services/isabella/src/fabric/citemesh.ts` | `CitemeshBus` para eventos del SFU y del plano de control |
| SFU regional | `services/citemesh-sfu/src/server.mjs`, `security.mjs`, `client.mjs` | Señalización WS, salas mediasoup, relays SRTP, heartbeat saliente, métricas y cliente embebido |
| Persistencia | `migrations/0048_citemesh_native_media_mesh.sql` | Tablas de salas, miembros, nodos, nonces y muestras de calidad |
| Configuración | `.env.example`, `services/citemesh-sfu/.env.example`, `next.config.mjs`, `docker-compose.citemesh.yml` | Secretos server-side, orígenes permitidos, CSP/Permissions-Policy y contenedor del SFU |
| CI y contrato | `.github/workflows/citemesh-sfu-ci.yml`, `tests/citemesh-native-runtime-contract.test.mjs`, `services/citemesh-sfu/test/security.test.mjs` | Verificación del paquete SFU y del contrato de runtime |

## Flujo de extremo a extremo

1. Un usuario autenticado crea o abre una sala desde `/citemesh`.
2. El navegador solicita `POST /api/v1/citemesh/rooms/{roomId}/join-token` con credenciales same-origin.
3. El control plane valida sesión, visibilidad/rol, `CITEMESH_JOIN_TOKEN_SECRET` y `CITEMESH_SFU_ORIGINS`; consulta nodos con heartbeat reciente, salud distinta de `unhealthy` y `public_http_url = ANY($1::text[])` restringido a los orígenes permitidos.
4. El control plane emite un JWT HS256 propio con `iss: "tamv-citemesh"`, `aud: "citemesh-sfu"`, `sub`, `roomId`, `role`, `jti`, `iat` y `exp` (TTL 3600 s) y devuelve la lista de regiones.
5. El componente React sondea `GET /healthz` en cada región para medir RTT, ordena candidatos con `rankCitemeshSfuRegions` y carga el SFU en un `iframe` (`/app`).
6. El portal entrega el token al iframe mediante `postMessage` dirigido al origen exacto del SFU; el token no se coloca en la URL del `iframe`.
7. El cliente embebido (`mediasoup-client`) abre el WebSocket `/ws`, autentica la sala, crea transportes y produce/consume audio y vídeo.
8. Periódicamente el cliente envía `POST /api/v1/citemesh/telemetry` con muestras de RTT, jitter, pérdida, bitrate y capa; el SFU publica su estado mediante `POST /api/v1/citemesh/internal/heartbeat`.
9. El monitor admin consulta `GET /api/v1/citemesh/monitoring`; el mantenimiento programado llama `GET /api/v1/citemesh/internal/maintenance`.

## API del plano de control

Todas las rutas se ejecutan en Node.js (`runtime = "nodejs"`, `dynamic = "force-dynamic"`, `revalidate = 0`) y responden con `Cache-Control: no-store`.

| Método y ruta | Autenticación y límites | Comportamiento |
|---|---|---|
| `GET /api/v1/citemesh/rooms` | Same-origin + sesión Better Auth | Lista hasta 50 salas activas creadas por el usuario, donde es miembro o públicas |
| `POST /api/v1/citemesh/rooms` | Same-origin + sesión + rate-limit 10/min + body cap 8 KiB | Crea sala (`private`, `unlisted` o `public`) y membresía `owner` en transacción |
| `POST /api/v1/citemesh/rooms/{roomId}/join-token` | Same-origin + sesión + rate-limit 20/min | Valida sala/rol, exige `CITEMESH_JOIN_TOKEN_SECRET` (>=32) y `CITEMESH_SFU_ORIGINS`; filtra nodos y emite token + regiones; `503` si falta configuración o no hay nodos vivos |
| `POST /api/v1/citemesh/telemetry` | Same-origin + sesión + rate-limit 40/min + schema Zod estricto | Verifica acceso a sala activa y frescura del nodo; inserta muestra con clave idempotente `userId:sampleId` y `ON CONFLICT DO NOTHING` |
| `GET /api/v1/citemesh/monitoring` | Same-origin + sesión + rol `admin` + rate-limit 60/min | Agrega nodos, salud efectiva por frescura, salas activas/terminadas y percentiles p50/p95 de QoE por región |
| `POST /api/v1/citemesh/internal/heartbeat` | HMAC `CITEMESH:INTERNAL:V1` con `CITEMESH_CONTROL_PLANE_SECRET` (>=32) | Verifica firma, ventana de reloj ±60 s, nonce anti-replay y allowlist de orígenes; hace upsert del nodo y descarta heartbeats obsoletos |
| `GET /api/v1/citemesh/internal/maintenance` | `Authorization: Bearer <CRON_SECRET>` (>=32) con comparación en tiempo constante | Elimina muestras de calidad con más de 90 días y nonces expirados |

Las rutas internas y de salas/telemetría/monitorización están clasificadas como `privateGets` en `tests/public-api-openapi.test.mjs`; no se publican en `public/openapi.yaml`.

### Heartbeat firmado

La cadena firmada es:

```text
CITEMESH:INTERNAL:V1
<METHOD>
<pathname>
<timestamp-ms-13-digitos>
<nonce-uuid>
<nodeId>
<sha256-hex-del-cuerpo-crudo>
```

El SFU firma con `createCitemeshInternalSignature` (`services/citemesh-sfu/src/security.mjs`) y el control plane recalcula el digest con `timingSafeEqual`. El timestamp debe ser de 13 dígitos y estar dentro de ±60 s; el nonce UUID se inserta en `citemesh_sfu_heartbeat_nonces` con expiración de 2 minutos y clave primaria `(node_id, nonce)`, de modo que un replay devuelve `409 CITEMESH_HEARTBEAT_REPLAYED`. El body máximo es 64 KiB y el esquema Zod es estricto.

### Allowlist de orígenes SFU

`CITEMESH_SFU_ORIGINS` es una lista separada por comas de orígenes HTTPS exactos (`https://host[:puerto]`, sin rutas, credenciales, query ni hash).

- `next.config.mjs` valida las entradas y deriva `Permissions-Policy` (`camera`, `microphone`) y CSP (`frame-src`, `connect-src` HTTP/WSS).
- El heartbeat rechaza nodos cuyo `publicHttpUrl` no esté en la allowlist (`403 CITEMESH_SFU_ORIGIN_NOT_ALLOWED`), exige HTTPS y WSS sobre el mismo host con ruta `/ws`, y falla cerrado con `503 CITEMESH_SFU_ORIGINS_NOT_CONFIGURED` si está vacía.
- El join-token normaliza y valida la misma variable, falla cerrado si hay entradas inválidas o está vacía, y filtra los nodos anunciados con `public_http_url = ANY($1::text[])`.

## Persistencia

La migración `migrations/0048_citemesh_native_media_mesh.sql` crea, dentro de una transacción:

| Tabla | Contenido principal |
|---|---|
| `public.citemesh_rooms` | `room_id` UUID, título (1–120), visibilidad, estado `active`/`ended`, `created_by`, timestamps y coherencia `ended_at`/`status` |
| `public.citemesh_room_members` | PK `(room_id, user_id)`, rol `owner`/`moderator`/`participant`, `invited_by`, timestamps |
| `public.citemesh_sfu_nodes` | `node_id`, `region`, URLs HTTP/WSS, salud, capacidad, contadores, CPU/memoria, enlaces de malla, latencia, versión, `started_at`, `last_seen_at`, `last_error_code` |
| `public.citemesh_sfu_heartbeat_nonces` | PK `(node_id, nonce)`, `expires_at`, `created_at` e índice de expiración |
| `public.citemesh_media_quality_samples` | Muestras con métricas RTT/jitter/pérdida/bitrate/FPS, `quality_tier`, `source`, `region`, `sample_idempotency_key UNIQUE` e índices temporales/región/sala |

La migración revoca `ALL` de las cinco tablas para `PUBLIC` y `USAGE, SELECT` de la secuencia de muestras. No define políticas RLS: el acceso previsto es mediante los Route Handlers server-side con el rol de base de datos configurado; cualquier exposición directa adicional debe revisarse.

**Identidad de migración:** la secuencia `0048` está compartida por `0048_notification_preferences_email_outbox.sql` (anterior) y `0048_citemesh_native_media_mesh.sql`. Conforme a `docs/database/migrations.md`, la colisión está registrada en `DOCUMENTED_LEGACY_COLLISIONS` de `scripts/db-migration-contract.mjs` y los nombres no se renombran. El archivo CITEMESH llegó a `main` con fragmentos duplicados y una cadena sin cerrar; fue reparado conservando su nombre, sin que exista evidencia de una aplicación previa. Antes de aplicar el plan debe comprobarse `public.tamv_schema_migrations`: si algún entorno registró ese nombre con otro SHA-256, hay que detener el despliegue y reconciliar el historial con respaldo aprobado.

## Servicio SFU regional

`services/citemesh-sfu` es un paquete Node 24 ESM con dependencias fijadas: `mediasoup 3.34.0`, `mediasoup-client 3.27.1`, `ws 8.23.1` y `esbuild 0.27.2`. Su script `preinstall` exige `MEDIASOUP_FORCE_WORKER_PREBUILT_DOWNLOAD=true`.

### Configuración de arranque

`loadConfig()` falla al iniciar con códigos `CONFIG_*` si falta o es inválido:

- `CITEMESH_NODE_ID` y `CITEMESH_REGION`;
- `CITEMESH_PUBLIC_HTTP_URL` (HTTPS; HTTP sólo en loopback) y `CITEMESH_PUBLIC_WS_URL` (`wss://` mismo host, ruta `/ws`, sin query/hash; `ws://` sólo loopback);
- `CITEMESH_JOIN_TOKEN_SECRET` (>=32);
- en producción, `CITEMESH_CONTROL_PLANE_URL` HTTPS y `CITEMESH_CONTROL_PLANE_SECRET` (>=32);
- `CITEMESH_ALLOWED_ORIGINS` (orígenes exactos; obligatorio en producción);
- `CITEMESH_MESH_PEERS_JSON` (hasta 32 peers con `nodeId`, `region`, `baseUrl` HTTPS o loopback y `meshAddress`) y `CITEMESH_MESH_SHARED_SECRET` (>=32) cuando hay peers;
- `CITEMESH_ANNOUNCED_ADDRESS`, `CITEMESH_METRICS_TOKEN` (>=32 en producción), `CITEMESH_WORKERS`, capacidad, puertos RTC y `CITEMESH_HEARTBEAT_INTERVAL_MS` (5–60 s).

El contenedor de `docker-compose.citemesh.yml` se ejecuta con `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, tmpfs y límites de memoria/CPU/PIDs; publica HTTP y el rango UDP RTC. `CITEMESH_MESH_SHARED_SECRET` debe pasarse al contenedor para despliegues multi-región.

### Endpoints HTTP y WebSocket

| Ruta | Método | Acceso | Función |
|---|---|---|---|
| `/healthz` | GET | Público con rate-limit | Estado del proceso, región, salas, participantes y hora |
| `/metrics` | GET | Token `x-citemesh-metrics-token`; en producción obligatorio | Métricas Prometheus de nodo, contadores y latencia/loss |
| `/app` | GET | Iframe con `frame-ancestors` limitado a `CITEMESH_ALLOWED_ORIGINS` | Página del cliente CITEMESH |
| `/assets/citemesh-client.js` | GET | Público; lo sirve el bundle generado | Cliente `mediasoup-client` |
| `/ws` | Upgrade WebSocket | Origen permitido; auth por join-token en 5 s; rate-limit 40/min | Señalización de salas, transportes, producers y consumers |
| `/internal/v1/mesh/ping` | POST | Firma `CITEMESH:INTERNAL:V1` + nonce | Comprobación entre nodos |
| `/internal/v1/rooms/{roomId}/pipes/ensure` | POST | Firma interna + peer registrado | Crea/negocia `PipeTransport` con SRTP |
| `/internal/v1/rooms/{roomId}/pipes/connect` | POST | Firma interna | Conecta el `PipeTransport` al peer con `srtpParameters` |
| `/internal/v1/rooms/{roomId}/pipes/reset` | POST | Firma interna | Cierra un pipe con `pipeId` esperado |
| `/internal/v1/rooms/{roomId}/producers/mirror` | POST | Firma interna | Replica un producer remoto en la sala local |
| `/internal/v1/rooms/{roomId}/producers/unmirror` | POST | Firma interna | Cierra un producer replicado |

Límites de runtime: `CITEMESH_MAX_PARTICIPANTS_PER_ROOM` (2–250, por defecto 40), `CITEMESH_MAX_ROOMS` (1–10000, por defecto 1000), `MAX_TRANSPORTS_PER_PEER=4`, `MAX_PRODUCERS_PER_PEER=4`, `MAX_CONSUMERS_PER_PEER=96`, mensajes WS <= 128 KiB, requests internos <= 256 KiB y rate-limit HTTP 120/min por IP. Los heartbeats salientes se envían cada `CITEMESH_HEARTBEAT_INTERVAL_MS` y las salas vacías se recolectan a los 120 s.

## Selección de región y política adaptativa

`services/isabella/src/fabric/citemesh-media-mesh.ts` es determinista y no depende de globals del navegador:

- **Ranking:** descarta nodos sin heartbeat dentro de 45 s, con salud `unhealthy`, URLs que no sean HTTPS/WSS, capacidad inválida, probes fallidos o con antigüedad > 15 s o RTT > 2000 ms. La puntuación es `RTT + loadRatio*90 + p95*0.15 + packetLoss*12 + penalización(80 si degraded)`; un nodo se marca `degraded` si su salud lo es, la pérdida >= 3 % o la carga >= 0.85.
- **Tiers:** `low` (capa espacial 0, 200 kbps, 12 fps, downscale 4), `balanced` (capa 1, 650 kbps, 20 fps, downscale 2) y `high` (capa 2, 1.5 Mbps, 30 fps, downscale 1).
- **Histéresis:** las bajadas por congestión son inmediatas; las subidas requieren tres muestras consecutivas con condiciones de la capa superior. Umbrales: `low` si pérdida >= 10 %, RTT >= 450 ms, jitter >= 45 ms o bitrate disponible < 220 kbps; `high` si pérdida <= 2 %, RTT <= 160 ms, jitter <= 16 ms y bitrate disponible >= 1.2 Mbps.
- **RTCStats:** `summarizeCitemeshRtcStats` resume `candidate-pair`, `inbound-rtp`, `remote-inbound-rtp` y `outbound-rtp` para calcular RTT, jitter, pérdida, bitrate y FPS.

## Seguridad y superficie de navegador

- `next.config.mjs` restringe `Permissions-Policy` (`camera`/`microphone` sólo para `self` y orígenes SFU configurados; `geolocation=()`), `frame-src` y `connect-src` (HTTPS/WSS de los SFU permitidos) y añade `frame-ancestors 'self'` en CSP report-only.
- El portal entrega el token al iframe mediante `postMessage` hacia `selectedOrigin`; el token no viaja en la URL ni en atributos `src`.
- El SFU restringe el `Origin` de upgrade WebSocket y responde con CORS sólo a orígenes permitidos; `/app` limita `frame-ancestors` a los orígenes padre.
- Todos los secretos (`CITEMESH_JOIN_TOKEN_SECRET`, `CITEMESH_CONTROL_PLANE_SECRET`, `CITEMESH_METRICS_TOKEN`, `CITEMESH_MESH_SHARED_SECRET`, `CRON_SECRET`) son server-side; ninguno debe usar prefijo `NEXT_PUBLIC_`.
- Las respuestas de error del control plane no exponen el error interno de PostgreSQL.

## Verificación local

Ejecutar desde la raíz del repositorio, con el SHA candidato y `node_modules` instalado cuando corresponda:

```bash
node --experimental-strip-types --test tests/citemesh-native-runtime-contract.test.mjs
node --experimental-strip-types --test tests/db-migration-contract.test.mjs tests/public-api-openapi.test.mjs
node scripts/audit-repository-gaps.mjs --strict
node scripts/check-env-example.mjs --strict
node --experimental-strip-types scripts/check-federation-registry.mjs
npx tsc --noEmit
```

Desde la raíz del repositorio, para el paquete SFU (sin instalar dependencias del monorepo):

```bash
MEDIASOUP_FORCE_WORKER_PREBUILT_DOWNLOAD=true npm --prefix services/citemesh-sfu install --no-audit --no-fund
npm --prefix services/citemesh-sfu run check
npm --prefix services/citemesh-sfu run build
npm --prefix services/citemesh-sfu test
```

El workflow `.github/workflows/citemesh-sfu-ci.yml` ejecuta el contrato CITEMESH y las pruebas de migración/OpenAPI en un job, y `check`, `build` y `test` del paquete SFU en otro job con Node 24 en GitHub Actions. Su existencia no demuestra que el check remoto del commit candidato haya corrido en verde.

## Runbook de despliegue (puertas no ejecutadas por esta verificación)

1. Confirmar en `public.tamv_schema_migrations` que `0048_citemesh_native_media_mesh.sql` no está registrado con un SHA-256 distinto; si lo está, detener y reconciliar. Generar un plan con `pnpm db:migrate:plan` sobre la base identificada y aplicar sólo con `pnpm db:migrate:apply --plan-digest <DIGEST>` tras respaldo verificado.
2. Configurar `CITEMESH_JOIN_TOKEN_SECRET`, `CITEMESH_CONTROL_PLANE_SECRET`, `CITEMESH_SFU_ORIGINS` (Next y build), `CRON_SECRET` y, si hay varias regiones, `CITEMESH_MESH_SHARED_SECRET` en cada SFU.
3. Desplegar cada SFU con `CITEMESH_NODE_ID` y `CITEMESH_REGION` únicos, HTTPS/WSS válidos, `CITEMESH_ANNOUNCED_ADDRESS` alcanzable y el rango UDP RTC abierto; registrar sus URLs exactas en `CITEMESH_SFU_ORIGINS`.
4. Verificar `/healthz`, `/metrics` con token, el heartbeat en `citemesh_sfu_nodes` (`last_seen_at` reciente) y la monitorización admin.
5. Probar una llamada real entre dos navegadores en la misma región y, si hay peers, entre regiones; comprobar enlaces de malla, calidad y recuperación ante reinicio de un nodo.
6. Programar `GET /api/v1/citemesh/internal/maintenance` con el `CRON_SECRET` configurado y verificar la retención de 90 días.

## Referencias

- `README.md` — sección CITEMESH.
- `docs/database/migrations.md` — contrato de migraciones y colisiones legadas.
- `tests/citemesh-native-runtime-contract.test.mjs` — contrato de runtime.
- `services/citemesh-sfu/test/security.test.mjs` — pruebas de firma, tokens y expiración.
- `services/isabella/test/fabric/citemesh.test.ts` y `citemesh-media-mesh.test.ts` — pruebas de bus, ranking y política adaptativa.
- `docker-compose.citemesh.yml` y `services/citemesh-sfu/.env.example` — configuración del contenedor.
