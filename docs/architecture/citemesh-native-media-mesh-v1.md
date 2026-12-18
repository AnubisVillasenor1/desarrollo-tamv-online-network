# CITEMESH native media mesh v1

Estado al 2026-12-18: código y contratos versionados en este repositorio; **ninguna región
productiva verificada**. Una región solo se declara activa con heartbeat autenticado
reciente, HTTPS/WSS, DNS, puertos UDP abiertos y una llamada real entre peers desplegados.
La existencia de este documento, de las rutas o de la configuración no prueba despliegue.

## Componentes

- **Control plane (Next.js):** portal autenticado `/citemesh`, salas
  `/citemesh/rooms/:roomId`, monitor de administración `/citemesh/monitoring` y APIs
  bajo `app/api/v1/citemesh/` (salas, join-token, telemetría, monitoreo y heartbeat
  interno).
- **SFU regional (`services/citemesh-sfu/`):** servidor mediasoup 3 con cliente
  mediasoup-client, relays pipe interregionales configurados, selección de región por
  RTT medido en el cliente más carga del nodo, y capa adaptativa según QoE medida.
- **Persistencia:** migración `0048_citemesh_native_media_mesh.sql` con
  `citemesh_rooms`, `citemesh_room_members`, `citemesh_sfu_nodes`,
  `citemesh_sfu_heartbeat_nonces` (anti-replay) y `citemesh_media_quality_samples`
  (clave de idempotencia única por muestra).

## Seguridad y compuertas fail-closed

- `CITEMESH_JOIN_TOKEN_SECRET` (mínimo 32 caracteres) firma los tokens de unión HS256
  con audiencia `citemesh-sfu`, TTL de una hora y rol de sala; sin secreto, la emisión
  responde 503 y no simula la llamada.
- `CITEMESH_CONTROL_PLANE_SECRET` autentica los heartbeats internos con firma
  `CITEMESH:INTERNAL:V1`, ventana temporal y nonce anti-replay persistente
  (`CITEMESH_HEARTBEAT_REPLAYED`).
- `CITEMESH_SFU_ORIGINS` es la allowlist de orígenes HTTPS aprobados. El heartbeat
  rechaza orígenes no aprobados (`CITEMESH_SFU_ORIGIN_NOT_ALLOWED`) y el join-token
  solo entrega nodos vivos cuyo `public_http_url` pertenece a esa allowlist; sin
  allowlist configurada, ambas rutas quedan cerradas (503).
- El token de unión viaja por `postMessage` al iframe del SFU, nunca en la URL. La
  política de seguridad de Next concede cámara/micrófono y fuentes de iframe solo a
  los orígenes configurados.
- La telemetría QoE exige sesión y membresía de sala; el monitoreo exige rol
  `admin` y reporta percentiles (p95) de las muestras persistidas.

## Runbook de activación regional

1. Aplicar la migración 0048 con el flujo de plan y digest revisado
   (`pnpm db:migrate:apply -- --plan-digest <digest-del-plan-revisado>`).
2. Configurar en el gestor de secretos de la plataforma, sin valores en el repo:
   `CITEMESH_JOIN_TOKEN_SECRET`, `CITEMESH_CONTROL_PLANE_SECRET` y
   `CITEMESH_SFU_ORIGINS` con los orígenes HTTPS exactos de cada SFU.
3. Desplegar `services/citemesh-sfu/` por región con HTTPS/WSS, DNS y rango UDP
   abierto; verificar `/healthz` desde fuera de la región.
4. Confirmar heartbeat reciente en `citemesh_sfu_nodes` (`last_seen_at` dentro de
   45 segundos) y origen presente en la allowlist.
5. Ejecutar una llamada real entre dos peers en regiones distintas y registrar la
   evidencia (sala, regiones, QoE persistida) antes de declarar la región activa.

## Límites declarados

- Sin heartbeats productivos observados ni llamada real registrada al corte, el
  estado es **implementado y probado por contratos locales**, no desplegado ni
  certificado.
- El reparto de medios entre regiones depende de relays pipe configurados por el
  operador; no hay descubrimiento automático de regiones ni equivalencia con una
  red pública de medios.
