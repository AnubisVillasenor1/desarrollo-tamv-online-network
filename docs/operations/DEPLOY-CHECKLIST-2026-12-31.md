# Checklist operativo para despliegue (2026-12-31, verificado por código)

Estado: **observado en repo local / `anubis/main`**. No afirma despliegue productivo, DB migrada, Stripe live, ni cumplimiento legal.

## Bloqueadores externos (no resolubles solo con código)
- [ ] Confirmar proyecto/rama Vercel que debe desplegar y redeploy/merge de `anubis/main`.
- [ ] Configurar envs Vercel/servidor: `DATABASE_URL` (migraciones), Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_SITE_URL`), flags de checkout según entorno.
- [ ] Aplicar migraciones pendientes en DB real (incluye `0071_governance_action_receipts.sql` y `0072_isabella_memory_events.sql`).
- [ ] Configurar en Vercel las variables M.U.O. que exige `/api/isabella/chat`: `MUO_POLICY_VERSION`, `MUO_ACCEPTED_LICENSES`, `MUO_MEMBER_SCOPES`, `TAMV_INTERNAL_API_TOKEN` (sin valores en repo).
- [ ] Verificar en runtime Mem0 (`MEM0_API_KEY`), MongoDB Atlas (`MONGODB_URI`, `MONGODB_DB_NAME`) y auditoría Prisma/Postgres (`PRISMA_DATABASE_URL` o `DATABASE_URL`); sin ellas la memoria degrada a `not_configured` sin romper el chat.
- [ ] Configurar webhook Stripe en Dashboard y Customer Portal.
- [ ] Rotar secretos expuestos previamente en chat (no reutilizar).

## Isabella (estado por código)
- [x] `/api/isabella/ask` responde con corpus local (sin modelo externo, sin DB obligatoria para respuesta base). Probado por contrato/código.
- [x] `/api/assistant` usa AI SDK + gateway; requiere inferencia externa configurada.
- [x] `IsabellaConversationalChat` tiene fallback a `/api/isabella/ask` cuando falla el stream externo.
- [x] `/api/isabella/chat` tiene fallback local cuando inferencia externa no está configurada; la ruta completa autenticada/MUO sigue dependiente de env/política/DB.
- [x] `/api/isabella/chat` cablea memoria Mem0 + MongoDB Atlas + auditoría Prisma/Postgres con degradación fail-open; 24 pruebas nuevas (memoria, Prisma, puente de gateway) en verde.
- [ ] Verificar en despliegue real: `/isabella` renderiza, ask responde, chat autenticado responde según env.

## Gateway nativo TAMV (TGW v1.0)
- [x] Runtime Python configurable (`services/tamv-gateway-fusion/src/tamv_gateway_server.py`) y frontal HTTP endurecido; 74/74 pruebas pytest.
- [x] Puente TS CROWN/HyperCore/GovernanceLedger (`lib/gateway/native-gateway.ts`); 10/10 pruebas.
- [x] Dockerfile/docker-compose alineados al runtime Python (no probados en sandbox sin Docker).
- [ ] Desplegar como servicio propio con `config.json` real, TLS/proxy delante, `TAMV_GATEWAY_PEPPER` y `TAMV_GATEWAY_METRICS_TOKEN`; no está declarado en `vercel.json`.
- [ ] Verificar `/healthz`, `/readyz`, `/metrics` y una llamada de chat con JWT EdDSA de runtime en el entorno desplegado.

## Comunidad / foro
- [x] Foro: temas, respuestas, búsqueda/filtro, reportes/moderación, adjuntos (código + migraciones en repo).
- [x] Comunidad: directorio/grupos/chats (código + migraciones).
- [x] Exportación de datos de cuenta (JSON) en `/api/account/export` (auth + same-origin + rate limit).
- [x] Eliminación de cuenta en `/api/account/delete` (desactivada por defecto por flag; anonimiza/borrado según política).
- [ ] Probar flujo real en navegador con DB migrada (crear tema, responder, reportar, moderar, exportar, borrar cuenta).

## Gobernanza
- [x] Contrato de acción, recibos TOIP/HAAL, ledger y store idempotente en DB (código).
- [x] `billing/checkout` y `billing/portal` cableados con gate fail-closed + recibo.
- [x] `webhooks/stripe` registra recibo de gobernanza idempotente dentro de la transacción del evento (firma verificada; sin payload sensible).
- [ ] Cablear rutas de efecto restantes: `account/erasure` (recibo compatible con tx pg), admin acciones sensibles, social relay, v1 acciones sensibles, evolution webhooks/crons donde aplique.
- [ ] Aplicar `0071` en DB y validar idempotencia/effect_unknown en entorno real.

## Seguridad/calidad
- [x] `pnpm typecheck` OK (local).
- [x] `pnpm isabella:drift` OK (local).
- [x] `pnpm security:secrets` OK (local).
- [ ] Remediar 3 vulnerabilidades Dependabot reportadas en GitHub.
- [ ] Smoke E2E post-deploy (login, foro, isabella ask, billing test/portal según env).

