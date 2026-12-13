# Inventario de rutas de API — Isabella Genesis V6

> Archivo **generado automáticamente** por `scripts/route-inventory.mjs`.
> `state: auto_generated` — no editar a mano; requiere revisión humana para ser
> evidencia (*CAPABILITY ≠ AUTHORITY ≠ EVIDENCE*, AGENTS.md).

- **Generado:** 2026-12-11T07:08:38.185Z
- **Fuente:** `src/**/*.ts` (parseo estático, sin ejecutar el servidor)
- **Rutas totales:** 371 · **Sensibles:** 225 · **Con contrato verificado:** 200
- **Contratos de tipo considerados:** `InferenceCapability`, `ModelDescriptor`, `GenerationRequest`, `GenerationResult`, `InferenceAdapter`, `EmbeddingAdapter`, `InferenceRouter`

## Tabla de rutas

| Método | Ruta | Handler | Sensible | Auth | Rate-limit | Validación | Verificado |
|---|---|---|---|---|---|---|---|
| `GET` | `/` | `inline@src/server.ts:578` | no | no | no | no | no |
| `GET` | `/styles/cinematic.css` | `inline@src/server.ts:590` | no | no | no | no | no |
| `GET` | `/styles/command-center.css` | `inline@src/server.ts:597` | no | no | no | no | no |
| `GET` | `/styles/nexus.css` | `inline@src/server.ts:604` | no | no | no | no | no |
| `GET` | `/ui/app.js` | `inline@src/server.ts:611` | no | no | no | no | no |
| `GET` | `/ui/chat-plus.js` | `inline@src/server.ts:618` | no | no | no | no | no |
| `GET` | `/ui/cognition-client.js` | `inline@src/server.ts:625` | sí | no | no | no | no |
| `GET` | `/ui/nexus.js` | `inline@src/server.ts:632` | no | no | no | no | no |
| `GET` | `/ui/latamv.js` | `inline@src/server.ts:639` | no | no | no | no | no |
| `GET` | `/ui/universe-map.js` | `inline@src/server.ts:646` | no | no | no | no | no |
| `GET` | `/assets/video/IntroVideoIsabella.mp4` | `inline@src/server.ts:666` | no | no | no | no | no |
| `GET` | `/assets/video/IntroVideoIsabella-web.mp4` | `inline@src/server.ts:667` | no | no | no | no | no |
| `GET` | `/assets/video/IntroVideoIsabella-poster.jpg` | `inline@src/server.ts:671` | no | sí | sí | no | no |
| `GET` | `/api/v1/linguistics/stats` | `inline@src/server.ts:2138` | no | no | no | no | no |
| `GET` | `/api/v1/linguistics/search` | `inline@src/server.ts:2142` | no | no | sí | sí | no |
| `POST` | `/api/v1/linguistics/analyze` | `inline@src/server.ts:2150` | sí | no | sí | sí | no |
| `POST` | `/api/v1/linguistics/ingest` | `inline@src/server.ts:2159` | sí | sí | sí | sí | no |
| `GET` | `/health` | `inline@src/server.ts:2173` | no | no | no | no | sí |
| `GET` | `/api/v1/health` | `inline@src/server.ts:2183` | no | no | no | no | sí |
| `GET` | `/api/v1/healthz` | `inline@src/server.ts:2197` | no | no | no | no | sí |
| `GET` | `/api/v1/status` | `inline@src/server.ts:2214` | no | no | no | no | sí |
| `GET` | `/api/v1/memory` | `inline@src/server.ts:2268` | no | sí | no | sí | sí |
| `POST` | `/api/v1/memory/ingest` | `inline@src/server.ts:2362` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/memory/proposals` | `inline@src/server.ts:2394` | no | sí | no | no | sí |
| `POST` | `/api/v1/memory/proposals/:proposalId/resolve` | `inline@src/server.ts:2399` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/bookpi/events` | `inline@src/server.ts:2427` | no | no | sí | no | sí |
| `GET` | `/api/v1/bookpi/events/admin` | `inline@src/server.ts:2448` | sí | sí | no | no | sí |
| `POST` | `/api/v1/tools/execute` | `inline@src/server.ts:2454` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/cognition/native-runtime` | `inline@src/server.ts:2497` | sí | no | no | no | no |
| `POST` | `/api/v1/cognition/route` | `inline@src/server.ts:2530` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/hypercore/turbo/status` | `inline@src/server.ts:3163` | no | no | sí | no | no |
| `POST` | `/api/v1/cognition/stream` | `inline@src/server.ts:3192` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/cognition/multimodal` | `inline@src/server.ts:3505` | sí | no | no | no | sí |
| `POST` | `/api/v1/cognition/vision` | `inline@src/server.ts:3519` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/cognition/image` | `inline@src/server.ts:3575` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/cognition/speech` | `inline@src/server.ts:3628` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/cognition/transcribe` | `inline@src/server.ts:3681` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/cognitive/request` | `inline@src/server.ts:3724` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/isabella/mediate` | `inline@src/server.ts:3922` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/isabella/entropy` | `inline@src/server.ts:3979` | sí | no | sí | sí | no |
| `POST` | `/api/v1/isabella/rag/add` | `inline@src/server.ts:4008` | sí | sí | no | sí | no |
| `GET` | `/api/v1/isabella/rag/search` | `inline@src/server.ts:4021` | no | no | no | sí | no |
| `POST` | `/api/v1/domains/search` | `inline@src/server.ts:4027` | sí | no | no | sí | no |
| `POST` | `/api/v1/security/intent` | `inline@src/server.ts:4046` | sí | no | no | sí | no |
| `POST` | `/api/v1/security/prompt-guard` | `inline@src/server.ts:4052` | sí | no | no | sí | no |
| `POST` | `/api/v1/security/threat-intel` | `inline@src/server.ts:4058` | sí | no | no | sí | no |
| `GET` | `/api/v1/isabella/providers` | `inline@src/server.ts:4064` | no | no | no | no | no |
| `POST` | `/api/mcp` | `inline@src/server.ts:4093` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/i18n/locale` | `inline@src/server.ts:4412` | no | no | no | no | no |
| `POST` | `/api/isabella/chat` | `inline@src/server.ts:4422` | sí | no | sí | sí | sí |
| `POST` | `/api/isabella/isa/reason` | `inline@src/server.ts:4452` | sí | no | no | sí | no |
| `POST` | `/api/isabella/crypto/sign` | `inline@src/server.ts:4469` | sí | sí | sí | sí | no |
| `POST` | `/api/isabella/crypto/verify` | `inline@src/server.ts:4487` | sí | no | no | sí | no |
| `POST` | `/api/v1/memory/store` | `inline@src/server.ts:4501` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/memory/recall` | `inline@src/server.ts:4519` | no | sí | no | sí | sí |
| `GET` | `/api/v1/memory/snapshot` | `inline@src/server.ts:4527` | no | sí | no | sí | sí |
| `GET` | `/api/v1/isabella/full-status` | `inline@src/server.ts:4533` | no | no | no | no | no |
| `GET` | `/api/v1/isabella/eval` | `inline@src/server.ts:4546` | no | no | no | no | no |
| `POST` | `/api/v1/security/canonicalize` | `inline@src/server.ts:4570` | sí | no | no | sí | no |
| `POST` | `/api/v1/governance/review/submit` | `inline@src/server.ts:4581` | sí | sí | no | sí | no |
| `POST` | `/api/v1/governance/review/:id/approve` | `inline@src/server.ts:4593` | sí | sí | no | sí | no |
| `POST` | `/api/v1/governance/review/:id/reject` | `inline@src/server.ts:4604` | sí | sí | no | sí | no |
| `GET` | `/api/v1/governance/review` | `inline@src/server.ts:4615` | sí | sí | no | sí | no |
| `GET` | `/api/v1/isabella/status` | `inline@src/server.ts:4621` | no | no | no | no | no |
| `POST` | `/api/v1/isabella/foundational` | `inline@src/server.ts:4630` | sí | no | sí | sí | no |
| `GET` | `/api/v1/hsf/status` | `inline@src/server.ts:4656` | no | no | no | no | no |
| `POST` | `/api/v1/hsf/invoke` | `inline@src/server.ts:4675` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/quantum/pennylane/status` | `inline@src/server.ts:4764` | no | no | no | no | sí |
| `POST` | `/api/v1/quantum/pennylane/execute` | `inline@src/server.ts:4776` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/triple-blockade/scan` | `inline@src/server.ts:4839` | sí | no | sí | no | sí |
| `POST` | `/api/v1/notebook/generate` | `inline@src/server.ts:4878` | sí | no | sí | sí | no |
| `POST` | `/api/v1/audio-overview/generate` | `inline@src/server.ts:4949` | sí | no | sí | sí | no |
| `GET` | `/api/v1/territory/rdm` | `inline@src/server.ts:5000` | no | no | no | no | sí |
| `POST` | `/api/v1/sanitization/scan` | `inline@src/server.ts:5045` | sí | no | sí | sí | no |
| `POST` | `/api/v1/knowledge/admit` | `inline@src/server.ts:5070` | sí | sí | sí | sí | no |
| `POST` | `/api/v1/governance/git` | `inline@src/server.ts:5209` | sí | no | sí | sí | no |
| `POST` | `/api/v1/governance/quality-gates` | `inline@src/server.ts:5220` | sí | no | sí | sí | no |
| `POST` | `/api/v1/governance/deployment` | `inline@src/server.ts:5241` | sí | no | sí | no | no |
| `POST` | `/api/v1/governance/verify-agent-app` | `inline@src/server.ts:5261` | sí | no | sí | sí | no |
| `POST` | `/api/v1/governance/lifecycle-plan` | `inline@src/server.ts:5294` | sí | no | sí | sí | no |
| `POST` | `/api/v1/diff/observe` | `inline@src/server.ts:5305` | sí | no | sí | sí | no |
| `POST` | `/api/v1/sanitization/harden` | `inline@src/server.ts:5338` | sí | no | no | sí | no |
| `POST` | `/api/v1/security/triangulate` | `inline@src/server.ts:5353` | sí | no | no | sí | no |
| `POST` | `/api/v1/ops/readiness` | `inline@src/server.ts:5467` | sí | no | sí | sí | no |
| `GET` | `/api/v1/readyz` | `inline@src/server.ts:5484` | no | no | no | no | sí |
| `GET` | `/api/v1/ops/snapshot` | `inline@src/server.ts:5496` | no | no | no | no | sí |
| `GET` | `/api/v1/integrations/graph` | `inline@src/server.ts:5506` | no | sí | no | no | sí |
| `GET` | `/api/v1/ops/latency` | `inline@src/server.ts:5716` | no | sí | no | no | sí |
| `POST` | `/api/v1/isa/pipeline` | `inline@src/server.ts:5728` | sí | no | sí | no | sí |
| `POST` | `/api/v1/isa/act` | `inline@src/server.ts:5742` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/litle/attest` | `inline@src/server.ts:5776` | sí | sí | sí | sí | no |
| `POST` | `/api/v1/litle/verify` | `inline@src/server.ts:5849` | sí | no | sí | sí | no |
| `POST` | `/api/v1/connectors/ingest` | `inline@src/server.ts:5947` | sí | no | no | sí | no |
| `GET` | `/api/v1/metrics` | `inline@src/server.ts:6048` | no | sí | no | no | no |
| `GET` | `/api/v1/runtime/capabilities` | `inline@src/server.ts:6060` | no | no | no | no | sí |
| `POST` | `/api/v1/memory/verified` | `inline@src/server.ts:6091` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/memory/verified` | `inline@src/server.ts:6118` | no | sí | no | sí | sí |
| `GET` | `/api/v1/osiris/status` | `inline@src/server.ts:6135` | no | sí | no | no | sí |
| `POST` | `/api/v1/osiris/inspect` | `inline@src/server.ts:6140` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/billing/prices` | `inline@src/server.ts:6211` | no | no | no | no | no |
| `GET` | `/api/v1/billing/plans` | `inline@src/server.ts:6238` | no | no | no | no | sí |
| `GET` | `/api/v1/billing/entitlements` | `inline@src/server.ts:6255` | no | no | no | sí | sí |
| `GET` | `/api/v1/billing/subscription` | `inline@src/server.ts:6270` | no | sí | no | sí | sí |
| `POST` | `/api/v1/billing/subscribe` | `inline@src/server.ts:6282` | sí | sí | no | sí | sí |
| `POST` | `/api/v1/billing/cancel` | `inline@src/server.ts:6329` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/billing/usage` | `inline@src/server.ts:6358` | no | sí | no | sí | sí |
| `POST` | `/api/v1/commerce/offers` | `inline@src/server.ts:6376` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/gameover/constitution` | `inline@src/server.ts:6429` | no | sí | no | no | no |
| `GET` | `/api/v1/gameover/passports` | `inline@src/server.ts:6434` | no | sí | no | no | no |
| `POST` | `/api/v1/gameover/passports` | `inline@src/server.ts:6446` | sí | sí | no | sí | no |
| `POST` | `/api/v1/gameover/passports/revoke` | `inline@src/server.ts:6486` | sí | sí | no | sí | no |
| `POST` | `/api/v1/gameover/govern` | `inline@src/server.ts:6504` | sí | sí | no | sí | no |
| `GET` | `/api/v1/gateway/activity` | `inline@src/server.ts:6681` | sí | sí | no | no | no |
| `GET` | `/api/v1/memory/stats` | `inline@src/server.ts:7110` | no | sí | no | no | sí |
| `POST` | `/api/v1/memory/query` | `inline@src/server.ts:7115` | sí | sí | no | sí | sí |
| `POST` | `/api/v1/security/authenticate` | `inline@src/server.ts:7126` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/security/audit` | `inline@src/server.ts:7136` | sí | sí | no | no | no |
| `POST` | `/api/v1/governance/evaluate` | `inline@src/server.ts:7143` | sí | sí | no | sí | no |
| `GET` | `/api/v1/governance/audit` | `inline@src/server.ts:7153` | sí | sí | no | no | no |
| `POST` | `/api/v1/learning/train` | `inline@src/server.ts:7168` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/observability/metrics` | `inline@src/server.ts:7205` | no | sí | no | no | no |
| `GET` | `/api/v1/observability/health` | `inline@src/server.ts:7211` | no | sí | no | no | no |
| `GET` | `/api/v1/observability/slos` | `inline@src/server.ts:7217` | no | sí | no | no | no |
| `GET` | `/api/v1/observability/alerts` | `inline@src/server.ts:7223` | no | sí | no | no | no |
| `GET` | `/api/v1/observability/dashboards` | `inline@src/server.ts:7235` | no | sí | no | no | no |
| `GET` | `/api/v1/federation/status` | `inline@src/server.ts:7245` | no | sí | no | no | no |
| `GET` | `/api/v1/federation/telemetry` | `inline@src/server.ts:7250` | no | sí | no | no | no |
| `POST` | `/api/v1/federation/cross` | `inline@src/server.ts:7255` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/pipeline/metrics` | `inline@src/server.ts:7272` | sí | sí | no | no | no |
| `GET` | `/api/v1/pipeline/stats/hot` | `inline@src/server.ts:7277` | sí | sí | no | no | no |
| `GET` | `/api/v1/pipeline/stats/cold` | `inline@src/server.ts:7282` | sí | sí | no | no | no |
| `GET` | `/api/v1/platform/capabilities` | `inline@src/server.ts:7288` | no | sí | no | no | no |
| `POST` | `/api/v1/evidence-graph/append` | `inline@src/server.ts:7293` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/evidence-graph/verify` | `inline@src/server.ts:7314` | sí | sí | no | no | no |
| `POST` | `/api/v1/temporal/record` | `inline@src/server.ts:7323` | sí | sí | no | sí | no |
| `GET` | `/api/v1/temporal/versions` | `inline@src/server.ts:7337` | no | sí | no | no | no |
| `POST` | `/api/v1/citemesh/publish` | `inline@src/server.ts:7347` | sí | sí | no | sí | no |
| `GET` | `/api/v1/citemesh/replay` | `inline@src/server.ts:7364` | no | sí | no | sí | no |
| `POST` | `/api/v1/cognitive-capital/list` | `inline@src/server.ts:7375` | sí | sí | no | sí | no |
| `POST` | `/api/v1/cognitive-capital/trade` | `inline@src/server.ts:7397` | sí | sí | no | sí | no |
| `POST` | `/api/v1/immune/report` | `inline@src/server.ts:7413` | sí | sí | no | sí | no |
| `POST` | `/api/v1/immune/assess` | `inline@src/server.ts:7428` | sí | sí | no | sí | no |
| `POST` | `/api/v1/fabric/execute` | `inline@src/server.ts:7443` | sí | sí | no | sí | no |
| `GET` | `/api/v1/monetization/plans` | `inline@src/server.ts:7460` | no | sí | no | no | no |
| `POST` | `/api/v1/monetization/escrow` | `inline@src/server.ts:7465` | sí | sí | no | sí | no |
| `POST` | `/api/v1/monetization/escrow/release` | `inline@src/server.ts:7481` | sí | sí | no | sí | no |
| `POST` | `/api/v1/monetization/payout` | `inline@src/server.ts:7492` | sí | sí | no | sí | no |
| `POST` | `/api/v1/monetization/scer-split` | `inline@src/server.ts:7508` | sí | sí | no | sí | no |
| `POST` | `/api/v1/pricing/dynamic` | `inline@src/server.ts:7519` | sí | sí | no | sí | no |
| `GET` | `/api/v1/monetization/stats` | `inline@src/server.ts:7535` | no | sí | no | no | no |
| `POST` | `/api/v1/monetization/profit-price` | `inline@src/server.ts:7544` | sí | sí | no | sí | no |
| `GET` | `/api/v1/ops/preflight` | `inline@src/server.ts:7564` | no | sí | no | no | sí |
| `GET` | `/api/v1/reina/status` | `inline@src/server.ts:7590` | no | no | sí | no | sí |
| `POST` | `/api/v1/reina/adjudicate` | `inline@src/server.ts:7604` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/reina/log/proof/:index` | `inline@src/server.ts:7634` | no | sí | no | sí | sí |
| `GET` | `/api/v1/agents/mesh` | `inline@src/routes/agents-mesh.ts:49` | no | no | sí | no | sí |
| `POST` | `/api/v1/agents/mesh/evaluate` | `inline@src/routes/agents-mesh.ts:63` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/agents` | `inline@src/routes/agents.ts:28` | no | no | sí | no | no |
| `POST` | `/api/v1/agents/run` | `inline@src/routes/agents.ts:50` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/developer/me` | `inline@src/routes/api-keys.ts:146` | no | no | no | no | no |
| `POST` | `/api/v1/admin/programs` | `inline@src/routes/api-keys.ts:161` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/admin/api-keys` | `inline@src/routes/api-keys.ts:200` | sí | sí | no | sí | no |
| `POST` | `/api/v1/admin/api-keys/:id/rotate` | `inline@src/routes/api-keys.ts:206` | sí | sí | sí | sí | no |
| `DELETE` | `/api/v1/admin/api-keys/:id` | `inline@src/routes/api-keys.ts:236` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/atlas/hcu` | `inline@src/routes/atlas-hcu.ts:102` | no | no | no | no | no |
| `POST` | `/api/v1/atlas/hcu/simulate` | `inline@src/routes/atlas-hcu.ts:119` | sí | no | no | no | no |
| `POST` | `/api/v1/atlas/hcu/nodes` | `inline@src/routes/atlas-hcu.ts:147` | sí | no | no | no | no |
| `PATCH` | `/api/v1/atlas/hcu/nodes/:id` | `inline@src/routes/atlas-hcu.ts:166` | sí | no | no | no | no |
| `DELETE` | `/api/v1/atlas/hcu/nodes/:id` | `inline@src/routes/atlas-hcu.ts:191` | sí | no | no | no | no |
| `POST` | `/api/v1/atlas/hcu/edges` | `inline@src/routes/atlas-hcu.ts:211` | sí | no | no | no | no |
| `PATCH` | `/api/v1/atlas/hcu/edges/:id` | `inline@src/routes/atlas-hcu.ts:230` | sí | no | no | no | no |
| `DELETE` | `/api/v1/atlas/hcu/edges/:id` | `inline@src/routes/atlas-hcu.ts:255` | sí | no | no | no | no |
| `POST` | `/api/v1/civilization/cycle` | `inline@src/routes/civilization.ts:30` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/codex/capabilities` | `inline@src/routes/codex-capabilities.ts:68` | no | sí | sí | sí | sí |
| `GET` | `/api/v1/codex/capabilities/:id` | `inline@src/routes/codex-capabilities.ts:96` | no | sí | sí | sí | sí |
| `GET` | `/api/v1/codex/capabilities/:id/knowledge-preview` | `inline@src/routes/codex-capabilities.ts:114` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/command/capabilities` | `inline@src/routes/command-fabric.ts:74` | no | no | no | no | no |
| `POST` | `/api/v1/command/plan` | `inline@src/routes/command-fabric.ts:86` | sí | no | sí | sí | no |
| `POST` | `/api/v1/command/governance/evaluate` | `inline@src/routes/command-fabric.ts:120` | sí | sí | no | sí | no |
| `POST` | `/api/v1/command/events` | `inline@src/routes/command-fabric.ts:162` | sí | sí | no | sí | no |
| `GET` | `/api/v1/command/events` | `inline@src/routes/command-fabric.ts:182` | no | no | no | no | no |
| `POST` | `/api/v1/security/document-seal` | `inline@src/routes/document-seal.ts:57` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/security/document-seal/verify` | `inline@src/routes/document-seal.ts:110` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/security/document-seal` | `inline@src/routes/document-seal.ts:151` | sí | sí | sí | no | sí |
| `GET` | `/api/v1/idr/status` | `inline@src/routes/domain-runtime.ts:112` | no | no | sí | no | no |
| `POST` | `/api/v1/idr/resolve` | `inline@src/routes/domain-runtime.ts:130` | sí | no | sí | no | no |
| `POST` | `/api/v3/economy/calculate` | `inline@src/routes/economy.ts:55` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/economy/settle` | `inline@src/routes/economy.ts:100` | sí | sí | sí | sí | sí |
| `GET` | `/api/v3/economy/ledger` | `inline@src/routes/economy.ts:155` | no | no | sí | no | sí |
| `GET` | `/api/v3/economy/streams` | `inline@src/routes/economy.ts:171` | no | no | sí | no | sí |
| `POST` | `/api/v3/economy/quote` | `inline@src/routes/economy.ts:182` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/federation/node` | `inline@src/routes/federation.ts:112` | no | no | no | no | sí |
| `GET` | `/api/v1/federation/catalog` | `inline@src/routes/federation.ts:139` | no | no | no | no | sí |
| `GET` | `/api/v1/federation/models` | `inline@src/routes/federation.ts:144` | no | no | no | no | sí |
| `GET` | `/api/v1/federation/connectors` | `inline@src/routes/federation.ts:155` | no | sí | no | no | sí |
| `POST` | `/api/v1/federation/connectors` | `inline@src/routes/federation.ts:166` | sí | sí | sí | sí | sí |
| `DELETE` | `/api/v1/federation/connectors/:id` | `inline@src/routes/federation.ts:198` | sí | sí | no | sí | no |
| `GET` | `/api/v1/federation/inbox` | `inline@src/routes/federation.ts:219` | no | sí | no | no | no |
| `GET` | `/api/v1/federation/webhooks/:connectorId` | `inline@src/routes/federation.ts:228` | no | no | no | sí | sí |
| `POST` | `/api/v1/federation/webhooks/:connectorId` | `inline@src/routes/federation.ts:254` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/gifts/catalog` | `catalog@src/routes/gift-catalog.ts:142` | no | no | no | no | sí |
| `GET` | `/api/v1/gifts/catalog/:id` | `giftById@src/routes/gift-catalog.ts:143` | no | no | no | no | sí |
| `POST` | `/api/v1/gifts/quote` | `quote@src/routes/gift-catalog.ts:144` | sí | no | no | no | sí |
| `POST` | `/api/v1/governance/blackout/engage` | `inline@src/routes/governance-blackout.ts:143` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/governance/blackout/release` | `inline@src/routes/governance-blackout.ts:171` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/governance/blackout/status` | `inline@src/routes/governance-blackout.ts:202` | sí | sí | sí | no | sí |
| `POST` | `/api/v1/governance/legitimacy/evaluate` | `inline@src/routes/governance-blackout.ts:216` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/governance/order-permissions` | `inline@src/routes/governance-permissions.ts:40` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/governance/order-authorize` | `inline@src/routes/governance-permissions.ts:62` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/governance/heptafederated/preflight` | `inline@src/routes/heptafederated-preflight.ts:65` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/hf/catalog` | `inline@src/routes/hf-hub.ts:38` | no | no | sí | sí | sí |
| `POST` | `/api/v1/hf/ingest` | `inline@src/routes/hf-hub.ts:59` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/hf/references` | `inline@src/routes/hf-hub.ts:92` | no | no | sí | sí | sí |
| `GET` | `/api/v1/hypercore/modes` | `inline@src/routes/hypercore.ts:79` | no | no | no | no | sí |
| `POST` | `/api/v1/hypercore/run` | `inline@src/routes/hypercore.ts:90` | sí | sí | no | sí | sí |
| `POST` | `/api/v1/hypercore/predict` | `inline@src/routes/hypercore.ts:126` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/hypercore/skills` | `inline@src/routes/hypercore.ts:179` | no | no | no | no | sí |
| `POST` | `/api/v1/hypercore/skills/execute` | `inline@src/routes/hypercore.ts:196` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/mcp` | `inline@src/routes/hypercore.ts:250` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/emergency/status` | `inline@src/routes/ihec.ts:42` | no | no | sí | no | sí |
| `POST` | `/api/v1/emergency/snapshot` | `inline@src/routes/ihec.ts:56` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/emergency/recover` | `inline@src/routes/ihec.ts:83` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/emergency/repair` | `inline@src/routes/ihec.ts:112` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/emergency/governance` | `inline@src/routes/ihec.ts:124` | sí | no | sí | no | sí |
| `POST` | `/api/v1/emergency/failover` | `inline@src/routes/ihec.ts:129` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/emergency/cache` | `inline@src/routes/ihec.ts:153` | no | no | sí | no | sí |
| `POST` | `/api/v1/emergency/rag` | `inline@src/routes/ihec.ts:158` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/emergency/telemetry` | `inline@src/routes/ihec.ts:171` | no | no | sí | no | sí |
| `GET` | `/api/v1/emergency/crisis` | `inline@src/routes/ihec.ts:184` | no | no | sí | no | sí |
| `GET` | `/api/v1/emergency/mutation` | `inline@src/routes/ihec.ts:189` | no | no | sí | no | sí |
| `GET` | `/api/v1/emergency/topology` | `inline@src/routes/ihec.ts:194` | no | no | sí | sí | sí |
| `GET` | `/api/v1/infinity` | `inline@src/routes/infinity.ts:133` | no | no | sí | no | sí |
| `GET` | `/api/v1/infinity/latamv` | `inline@src/routes/infinity.ts:142` | no | no | sí | no | sí |
| `POST` | `/api/v1/infinity/latamv/assess` | `inline@src/routes/infinity.ts:154` | sí | no | sí | no | sí |
| `GET` | `/api/v1/infinity/latamv/assessments` | `inline@src/routes/infinity.ts:200` | no | no | sí | sí | sí |
| `GET` | `/api/v1/infinity/latamv/assessments/:assessmentId` | `inline@src/routes/infinity.ts:223` | no | no | sí | sí | sí |
| `POST` | `/api/v1/infinity/constitution/evaluate` | `inline@src/routes/infinity.ts:245` | sí | no | sí | no | sí |
| `POST` | `/api/v1/infinity/skills/run` | `inline@src/routes/infinity.ts:295` | sí | no | sí | no | sí |
| `POST` | `/api/v1/infinity/design-tokens` | `inline@src/routes/infinity.ts:326` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/i18n/translate` | `inline@src/routes/infinity.ts:351` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/accessibility/evaluate` | `inline@src/routes/infinity.ts:383` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/jurisdiction/inspect` | `inline@src/routes/infinity.ts:412` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/cognitive/modulate` | `inline@src/routes/infinity.ts:452` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/provenance/generate` | `inline@src/routes/infinity.ts:490` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/orchestrate` | `inline@src/routes/infinity.ts:524` | sí | no | sí | no | no |
| `POST` | `/api/v1/infinity/media/evaluate` | `inline@src/routes/infinity.ts:600` | sí | no | sí | no | sí |
| `POST` | `/api/v1/infinity/build/plan` | `inline@src/routes/infinity.ts:628` | sí | no | sí | no | sí |
| `POST` | `/api/v1/infinity/evolution/evolve` | `inline@src/routes/infinity.ts:660` | sí | no | sí | no | sí |
| `POST` | `/api/v1/infinity/a2a/evaluate` | `inline@src/routes/infinity.ts:701` | sí | no | sí | no | sí |
| `GET` | `/api/v1/ivcc/status` | `inline@src/routes/ivcc.ts:186` | no | no | sí | no | sí |
| `POST` | `/api/v1/ivcc/plan` | `inline@src/routes/ivcc.ts:195` | sí | no | sí | no | sí |
| `POST` | `/api/v1/voice/create` | `inline@src/routes/ivcc.ts:214` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/consent/register` | `inline@src/routes/ivcc.ts:296` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/consent/validate` | `inline@src/routes/ivcc.ts:339` | sí | sí | sí | sí | sí |
| `DELETE` | `/api/v1/consent/revoke` | `inline@src/routes/ivcc.ts:365` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/audit` | `inline@src/routes/ivcc.ts:400` | no | sí | sí | sí | sí |
| `POST` | `/api/v1/ivcc/memory` | `inline@src/routes/ivcc.ts:431` | sí | sí | sí | sí | sí |
| `DELETE` | `/api/v1/ivcc/memory` | `inline@src/routes/ivcc.ts:477` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/synthesize` | `inline@src/routes/ivcc.ts:505` | sí | no | sí | no | sí |
| `POST` | `/v1/messages` | `inline@src/routes/llm-gateway.ts:126` | sí | no | no | sí | no |
| `POST` | `/v1beta/models/:spec` | `inline@src/routes/llm-gateway.ts:255` | sí | no | no | sí | no |
| `GET` | `/llama/v1/models` | `inline@src/routes/llm-gateway.ts:409` | no | no | no | no | no |
| `POST` | `/llama/v1/chat/completions` | `inline@src/routes/llm-gateway.ts:417` | sí | no | no | sí | no |
| `GET` | `/api/v1/customization/catalog` | `inline@src/routes/marketplace.ts:41` | no | no | sí | no | sí |
| `GET` | `/api/v1/customization/catalog/:id` | `inline@src/routes/marketplace.ts:54` | no | no | sí | sí | sí |
| `GET` | `/api/v1/marketplace` | `inline@src/routes/marketplace.ts:70` | no | no | sí | no | sí |
| `GET` | `/api/v1/marketplace/:packId` | `inline@src/routes/marketplace.ts:75` | no | no | sí | sí | sí |
| `POST` | `/api/v1/marketplace/plan` | `inline@src/routes/marketplace.ts:86` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/native/engines` | `inline@src/routes/native-engines.ts:78` | no | no | no | no | sí |
| `GET` | `/api/v1/native/llm/status` | `inline@src/routes/native-engines.ts:119` | no | no | sí | no | sí |
| `POST` | `/api/v1/native/llm/generate` | `inline@src/routes/native-engines.ts:132` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/native/moe/diagnostics` | `inline@src/routes/native-engines.ts:166` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/nexus` | `inline@src/routes/nexus.ts:58` | no | no | sí | no | sí |
| `POST` | `/api/v1/nexus/ask` | `inline@src/routes/nexus.ts:63` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/nexus/knowledge` | `inline@src/routes/nexus.ts:87` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/knowledge` | `inline@src/routes/nexus.ts:109` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/knowledge/:id/correct` | `inline@src/routes/nexus.ts:136` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/knowledge/:id/withdraw` | `inline@src/routes/nexus.ts:160` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/nexus/capabilities` | `inline@src/routes/nexus.ts:187` | no | no | sí | no | sí |
| `GET` | `/api/v1/nexus/capabilities/:id` | `inline@src/routes/nexus.ts:200` | no | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/capabilities/:id/simulate` | `inline@src/routes/nexus.ts:210` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/capabilities/:id/execute` | `inline@src/routes/nexus.ts:220` | sí | no | sí | no | sí |
| `POST` | `/api/v1/nexus/capabilities/:id/rollback` | `inline@src/routes/nexus.ts:241` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/nexus/fabric` | `inline@src/routes/nexus.ts:263` | no | no | sí | no | sí |
| `GET` | `/api/v1/nexus/fabric/:id` | `inline@src/routes/nexus.ts:274` | no | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/fabric/:id/discover` | `inline@src/routes/nexus.ts:284` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/fabric/:id/call` | `inline@src/routes/nexus.ts:303` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/nexus/quantum/simulate` | `inline@src/routes/nexus.ts:338` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/nexus/health` | `inline@src/routes/nexus.ts:350` | no | no | sí | no | sí |
| `GET` | `/api/v1/nexus/repairs` | `inline@src/routes/nexus.ts:355` | no | no | sí | no | sí |
| `POST` | `/api/v1/nexus/diagnostics` | `inline@src/routes/nexus.ts:371` | sí | no | sí | no | sí |
| `GET` | `/api/v3/omega/constitution` | `inline@src/routes/omega.ts:74` | no | no | sí | no | sí |
| `POST` | `/api/v3/omega/constitution/evaluate` | `inline@src/routes/omega.ts:85` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/simulation/run` | `inline@src/routes/omega.ts:104` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/capital/value` | `inline@src/routes/omega.ts:133` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/civilization/value` | `inline@src/routes/omega.ts:161` | sí | no | sí | sí | sí |
| `GET` | `/api/v3/omega/nexus` | `inline@src/routes/omega.ts:180` | no | no | sí | sí | sí |
| `POST` | `/api/v3/omega/twins/federate` | `inline@src/routes/omega.ts:191` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/memory/store` | `inline@src/routes/omega.ts:214` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/memory/query` | `inline@src/routes/omega.ts:239` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/trust/analyze` | `inline@src/routes/omega.ts:265` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/research/run` | `inline@src/routes/omega.ts:279` | sí | no | sí | sí | sí |
| `POST` | `/api/v3/omega/territory/fabricate` | `inline@src/routes/omega.ts:301` | sí | no | sí | sí | sí |
| `GET` | `/v1/models` | `inline@src/routes/openai.ts:119` | no | no | no | no | no |
| `POST` | `/v1/chat/completions` | `inline@src/routes/openai.ts:133` | sí | no | no | sí | no |
| `POST` | `/v1/completions` | `inline@src/routes/openai.ts:230` | sí | no | no | sí | no |
| `GET` | `/api/v1/persistence/chat/sessions` | `inline@src/routes/persistent-chat.ts:63` | no | no | no | no | no |
| `GET` | `/api/v1/persistence/chat/sessions/:sessionId` | `inline@src/routes/persistent-chat.ts:96` | no | no | no | no | no |
| `POST` | `/api/v1/persistence/chat/sessions/:sessionId/messages` | `inline@src/routes/persistent-chat.ts:147` | sí | no | no | no | no |
| `DELETE` | `/api/v1/persistence/chat/sessions/:sessionId/messages` | `inline@src/routes/persistent-chat.ts:253` | sí | no | no | no | no |
| `DELETE` | `/api/v1/persistence/chat/sessions/:sessionId` | `inline@src/routes/persistent-chat.ts:281` | sí | no | no | no | no |
| `POST` | `/api/v1/pipeline/execute` | `inline@src/routes/pipeline.ts:100` | sí | sí | sí | sí | sí |
| `GET` | `/chat` | `inline@src/routes/platform.ts:119` | no | no | sí | no | no |
| `GET` | `/platform` | `inline@src/routes/platform.ts:128` | no | no | sí | no | no |
| `GET` | `/platform/:page` | `inline@src/routes/platform.ts:138` | no | no | sí | sí | no |
| `GET` | `/styles/platform.css` | `inline@src/routes/platform.ts:176` | no | no | no | no | no |
| `GET` | `/ui/platform.js` | `inline@src/routes/platform.ts:184` | no | no | no | no | no |
| `GET` | `/ui/platform-chat.js` | `inline@src/routes/platform.ts:192` | no | no | no | no | no |
| `GET` | `/ui/platform/logo-isav6.jpeg` | `inline@src/routes/platform.ts:200` | no | no | no | no | no |
| `GET` | `/api/v1/platform/catalog` | `inline@src/routes/platform.ts:210` | no | no | sí | no | no |
| `POST` | `/api/v1/revenue/iet/calculate` | `inline@src/routes/revenue-fabric.ts:137` | sí | sí | sí | sí | no |
| `POST` | `/api/v1/revenue/settle` | `inline@src/routes/revenue-fabric.ts:170` | sí | sí | sí | sí | sí |
| `GET` | `/api/v1/revenue/settlements/:idempotencyKey` | `inline@src/routes/revenue-fabric.ts:292` | no | sí | sí | sí | no |
| `GET` | `/api/v1/revenue/ledger/journals` | `inline@src/routes/revenue-fabric.ts:308` | no | sí | sí | no | no |
| `GET` | `/api/v1/revenue/ledger/verify` | `inline@src/routes/revenue-fabric.ts:316` | sí | sí | sí | no | no |
| `POST` | `/api/v1/revenue/usage` | `inline@src/routes/revenue-fabric.ts:328` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/revenue/usage/:userId` | `inline@src/routes/revenue-fabric.ts:383` | no | sí | sí | no | no |
| `GET` | `/api/v1/revenue/usage/:userId/invoice` | `inline@src/routes/revenue-fabric.ts:397` | no | sí | sí | no | no |
| `GET` | `/api/v1/revenue/wallet/:userId` | `inline@src/routes/revenue-fabric.ts:447` | no | sí | sí | sí | no |
| `POST` | `/api/v1/revenue/wallet/:userId/credit` | `inline@src/routes/revenue-fabric.ts:472` | sí | sí | sí | sí | no |
| `POST` | `/api/v1/revenue/wallet/:userId/debit` | `inline@src/routes/revenue-fabric.ts:512` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/revenue/my/wallet` | `inline@src/routes/revenue-fabric.ts:536` | no | no | sí | no | no |
| `POST` | `/api/v1/revenue/my/wallet/payout` | `inline@src/routes/revenue-fabric.ts:557` | sí | no | sí | no | no |
| `POST` | `/api/v1/revenue/eligibility/:userId` | `inline@src/routes/revenue-fabric.ts:574` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/revenue/eligibility/:userId` | `inline@src/routes/revenue-fabric.ts:595` | no | sí | sí | no | no |
| `POST` | `/api/v1/revenue/contributions/:userId` | `inline@src/routes/revenue-fabric.ts:610` | sí | sí | sí | sí | no |
| `GET` | `/api/v1/revenue/contributions/:userId/total` | `inline@src/routes/revenue-fabric.ts:632` | no | sí | sí | no | no |
| `GET` | `/api/v1/revenue/streams` | `inline@src/routes/revenue-fabric.ts:644` | no | sí | sí | no | no |
| `POST` | `/api/v1/billing/checkout` | `inline@src/routes/revenue-fabric.ts:742` | sí | no | sí | sí | sí |
| `POST` | `/api/v1/billing/portal` | `inline@src/routes/revenue-fabric.ts:787` | sí | no | sí | no | sí |
| `POST` | `/api/v1/billing/stripe/webhook` | `inline@src/routes/revenue-fabric.ts:815` | sí | no | no | sí | sí |
| `GET` | `/api/v1/revenue/outbox/status` | `inline@src/routes/revenue-fabric.ts:859` | no | sí | sí | no | no |
| `GET` | `/api/v1/revenue/outbox/dead-letter` | `inline@src/routes/revenue-fabric.ts:867` | no | sí | sí | no | no |
| `POST` | `/api/v1/revenue/outbox/retry/:eventId` | `inline@src/routes/revenue-fabric.ts:875` | sí | sí | sí | no | no |
| `GET` | `/api/v1/revenue/health` | `inline@src/routes/revenue-fabric.ts:920` | no | sí | no | no | no |
| `GET` | `/api/skills/catalog` | `list@src/routes/skill-catalog.ts:164` | no | no | no | no | sí |
| `GET` | `/api/skills/catalog/:id` | `byId@src/routes/skill-catalog.ts:165` | no | no | no | no | sí |
| `GET` | `/api/v1/tamv/status` | `inline@src/routes/tamv.ts:83` | no | no | no | no | sí |
| `GET` | `/api/v1/tamv/presets` | `inline@src/routes/tamv.ts:94` | no | no | no | no | sí |
| `GET` | `/api/v1/tamv/presets/:presetId` | `inline@src/routes/tamv.ts:111` | no | no | no | no | sí |
| `POST` | `/api/v1/tamv/analyze` | `inline@src/routes/tamv.ts:117` | sí | sí | sí | no | sí |
| `POST` | `/api/v1/tamv/adaptive-preset` | `inline@src/routes/tamv.ts:141` | sí | sí | sí | no | sí |
| `POST` | `/api/v1/tamv/redefine-plan` | `inline@src/routes/tamv.ts:167` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/intelligence/triage` | `inline@src/routes/traffic-light.ts:33` | sí | sí | sí | sí | sí |
| `GET` | `/api/v3/treasury/balance/:partyId` | `inline@src/routes/treasury.ts:61` | no | sí | sí | sí | sí |
| `POST` | `/api/v3/treasury/credit` | `inline@src/routes/treasury.ts:115` | sí | no | no | no | sí |
| `POST` | `/api/v3/treasury/debit` | `inline@src/routes/treasury.ts:116` | sí | no | no | no | sí |
| `POST` | `/api/v3/affiliates/register` | `inline@src/routes/treasury.ts:118` | sí | sí | sí | sí | sí |
| `POST` | `/api/v3/affiliates/attribute` | `inline@src/routes/treasury.ts:141` | sí | sí | sí | sí | sí |
| `POST` | `/api/v3/fraud/analyze` | `inline@src/routes/treasury.ts:176` | sí | no | sí | sí | sí |
| `GET` | `/api/v1/tts/status` | `inline@src/routes/tts.ts:129` | no | no | no | no | sí |
| `POST` | `/api/v1/tts/plan` | `inline@src/routes/tts.ts:133` | sí | no | sí | no | sí |
| `POST` | `/api/v1/tts/stream` | `inline@src/routes/tts.ts:156` | sí | no | sí | no | sí |
| `POST` | `/api/v1/tts/interrupt` | `inline@src/routes/tts.ts:221` | sí | no | sí | no | sí |
| `POST` | `/api/v1/tts/synthesize` | `inline@src/routes/tts.ts:234` | sí | sí | sí | no | sí |
| `POST` | `/api/v1/voice/speak` | `inline@src/routes/tts.ts:282` | sí | no | sí | no | no |
| `POST` | `/api/v1/tts/memory` | `inline@src/routes/tts.ts:327` | sí | no | sí | sí | sí |
| `DELETE` | `/api/v1/tts/memory` | `inline@src/routes/tts.ts:340` | sí | no | sí | no | sí |
| `POST` | `/api/v1/intelligence/turbo-plan` | `inline@src/routes/turbo-planner.ts:32` | sí | sí | sí | sí | sí |
| `POST` | `/api/v1/yun/events` | `inline@src/routes/yun-events.ts:34` | sí | sí | no | sí | sí |
| `GET` | `/api/v1/yun/events` | `inline@src/routes/yun-events.ts:60` | no | no | sí | no | sí |

> Las columnas **Auth**, **Rate-limit** y **Validación** son heurísticas de análisis
> estático sobre el cuerpo del handler (presencia de `authorizeApiToken` /
> `verifyBearerToken` / `assertBalancedAuthority` / `authorizeAdmin` /
> `authorizeProviderRoute`, `enforceRateLimit` y guardas de
> entrada). No son una prueba en ejecución.

## Cómo regenerar

```bash
node scripts/route-inventory.mjs
```

El script reescribe por completo `docs/api/route-inventory.json` y este README.
No requiere dependencias ni red. Si `src/**/*.ts` no tiene rutas parseables,
reporta la verdad: lista vacía + aviso en consola.

## Semántica de `verified`

`verified: true` **no** significa "la ruta funciona". Significa que existe al menos
una referencia externa al contrato de la ruta:

1. una **prueba** que cita la ruta (`test:...`), o
2. la **documentación** canónica (`docs:docs/spec/BLUEPRINT-API-v4.2.0.md`), o
3. un **contrato OpenAPI** que declara el método y la ruta
   (`openapi:GET:docs/api/openapi.yaml`), o
4. un **contrato de tipo** cuyo nombre comparte el dominio de la ruta
   (`types:src/inference/types.ts:...`).

Ser simplemente un handler de Express tipado por inferencia **no** cuenta como
verificado. Hoy la mayoría de rutas queda con `verified: false` (171 de 371);
eso es el estado real del repositorio, no un defecto del script.

## UI/API truthfulness (ISA-451..458)

Este inventario es la **base de veracidad** para cualquier superficie de UI o
catálogo de API:

- **ISA-451 (MoE UI truth):** si el catálogo etiqueta una ruta como "DeepSeek-V3"
  o "MoE", debe apuntar a una fila con `verified: true` y con un contrato
  respaldado; si no, la UI debe rotularla como heurística/simulación.
- **ISA-452/453 (CoT/Swarm UI truth):** las trazas de razonamiento y las
  estrategias de enjambre deben declarse simuladas salvo que mapeen a una ruta
  verificada de este inventario.
- **ISA-454 (RAG UI truth):** la presentación de RAG debe ligarse a la ruta de
  memoria/retrieval realmente inventariada, no a datos de ejemplo.
- **ISA-455..458 (simulador / tenant / actor):** toda acción privilegiada del
  simulador debe corresponder a una ruta sensible con `Auth: sí`; la UI nunca
  debe enviar `tenantId`/`actorId` como autoridad — el servidor debe derivarlos.
  Las rutas sensibles **sin** auth/rate-limit/validación son deuda explícita
  visible en la tabla.
- **ISA-475 (claim-to-code map):** este archivo es el mapa "claim → ruta
  ejecutable" que exige el checklist.

## Evidencia y `.gitignore`

Los artefactos en `evidence/*.json` (p. ej. `production-evidence.json`,
`security-suite.json`) **no** se versionan: la línea `evidence/*.json` se añade al
`.gitignore` del repositorio por el ensamblador. La evidencia misma se adjunta
como artefacto de CI ligado al SHA exacto (ISA-325 / ISA-336 / ISA-337).
