<div align="center">

<img src="./public/tamv-official.jpg" alt="Logotipo de TAMV Online Network" width="220" />

# TAMV ONLINE NETWORK

**Tecnología Avanzada Mexicana Versátil — infraestructura digital soberana y ciencia abierta**

`Next.js + TypeScript + PostgreSQL` · `Gobernanza Isabella (fail-closed)` · `Evidencia MSR / BookPI`

</div>

| Identidad científica y persistencia | Repositorios e indexación abierta | Ecosistema, herramientas y licencias |
|---|---|---|
| [![ORCID](https://img.shields.io/badge/ORCID-0009--0008--5050--1539-0B0D11?style=flat-square&logo=orcid&logoColor=38B7A6)](https://orcid.org/0009-0008-5050-1539) [![ISNI](https://img.shields.io/badge/ISNI-0000000531699229-0B0D11?style=flat-square&logoColor=D6A54A)](https://isni.org/isni/0000000531699229) [![Frontiers Loop](https://img.shields.io/badge/Frontiers_Loop_ID-3117809-0B0D11?style=flat-square&logoColor=38B7A6)](https://loop.frontiersin.org/people/3117809) | [![Zenodo](https://img.shields.io/badge/Zenodo-10.5281%2Fzenodo.19411506-0B0D11?style=flat-square&logo=zenodo&logoColor=38B7A6)](https://doi.org/10.5281/zenodo.19411506) [![Zenodo DOI](https://img.shields.io/badge/Zenodo_DOI-10.5281%2Fzenodo.23034325-161B22?style=flat-square&logo=zenodo&logoColor=D6A54A)](https://doi.org/10.5281/zenodo.23034325) [![OSF](https://img.shields.io/badge/OSF-10.17605%2FOSF.IO%2FT3WMY-0B0D11?style=flat-square&logo=osf&logoColor=D6A54A)](https://doi.org/10.17605/OSF.IO/T3WMY) [![Figshare](https://img.shields.io/badge/Figshare-32098846-0B0D11?style=flat-square&logo=figshare&logoColor=38B7A6)](https://doi.org/10.6084/m9.figshare.32098846) | [![Portal TAMV](https://img.shields.io/badge/Portal-TAMV_Online_Network-0B0D11?style=flat-square&logo=vercel&logoColor=38B7A6)](https://desarrollo-tamv-online-network.vercel.app) [![Licensing](https://img.shields.io/badge/Licensing-Apache_2.0_%7C_CC_BY_4.0_%7C_scoped_data-0B0D11?style=flat-square&logoColor=D6A54A)](./LICENSES.md) |

> **Límite de estado y afiliación.** Perfiles, DOI, insignias y enlaces facilitan consulta; no constituyen por sí solos revisión por pares, certificación, acreditación, respaldo institucional, alianza comercial ni despliegue activo. Los enlaces a repositorios e indexadores no se interpretan como certificación de OpenAIRE ni de las entidades citadas. La integración no implica respaldo oficial de Frontiers, OpenAIRE, CERN, Red Hat, AI Lounge, Vercel, Supabase, alphaXiv ni Stripe; toda mención de una herramienta o servicio externo no implica respaldo oficial. La disponibilidad del portal se debe verificar por separado en la fuente, igual que la validez de metadatos DOI/registro. El Servidor MCP de investigación alphaXiv es una integración técnica en código; su operación real depende de credenciales, servicio externo y verificación independiente.

## Navegación rápida

- [Comunidad y foro](docs/community/foro-tamv.md)
- [Contribución](CONTRIBUTING.md)
- [Política de seguridad](SECURITY.md)
- [Licencias y atribución](LICENSES.md)
- [Documentación canónica](#documentación-canónica)
- [Enciclopedia nativa del conocimiento](docs/encyclopedia/README.md)
- [TAMV OpenCode Native Agents Ω 1.0 + Isabella Omega-3](docs/architecture/tamv-opencode-native-agents-omega3.md)
- [Estado técnico y límites](#estado-técnico-y-límites-corte-local-2026-12-31)

## Qué es TAMV

**TAMV (Tecnología Avanzada Mexicana Versátil) Online Network** es el monorepo web/gobernanza del ecosistema **METAVERSO TAMV**. Contiene superficie pública, APIs, contratos de datos, módulos Isabella (IA gobernada), evidencia criptográfica, migraciones PostgreSQL, scripts operativos, pruebas y documentación.

**UTAMV** se presenta como academia/red de ciencia abierta dentro del ecosistema. No es institución escolarizada con RVOE ni emite títulos/cédulas profesionales estatales.

**Regla de honestidad:** código presente ≠ integrado ≠ probado end-to-end ≠ desplegado en producción. La operación real requiere verificación independiente (DB, secretos, proveedores, deploy, smoke, rollback, monitoreo).

## Estado técnico y límites (corte local 2026-12-31)

**Alcance:** resumen documental del repositorio en la rama de trabajo; las cifras de pruebas de cortes anteriores son evidencia histórica y no sustituyen CI del HEAD actual. No se auditó despliegue vivo, DB productiva, secretos reales, proveedores externos ni operación en producción.

**Corte de integración de investigación (2026-12-31; último ciclo inspeccionado en `856b2c4e86486689a5d2d0a815ef4fb3abe3d60a`):** los dos gates nuevos de migración y sus pruebas pasaron. La instalación general de dependencias falló con `ERR_PNPM_IGNORED_BUILDS`, por lo que el resto de pruebas y el build se omitieron en ese ciclo. Quarantine Guard requiere revisión independiente para el cambio del validador. Vercel rechazó el deployment por el límite diario Hobby (`api-deployments-free-per-day`), no por un error de compilación confirmado. El HEAD posterior debe volver a evaluarse; no se declara build ni despliegue productivo satisfactorio.

| Dimensión | Evidencia observada | Lectura conservadora |
|---|---|---|
| Implementación en código | Monorepo Next.js/TS/PG con rutas UI/API, Isabella, MSR/BookPI, foro/comunidad, billing, scripts/tests/docs. `pnpm typecheck` OK. | Alta en código; sin certificar operación |
| Calidad local (evidencia histórica) | Un corte local previo reportó `pnpm test`: 2384 pasan, 0 fallan y 4 omitidas (2388 totales); también se reportaron `pnpm typecheck`, `pnpm build`, gates de entorno/secretos/drift y suite Python 74/74. Estos resultados no corresponden necesariamente al HEAD actual y deben reproducirse en CI/local antes de usarse como release gate. | Evidencia histórica; el CI del HEAD documentado arriba falla y requiere diagnóstico |
| Operación/configuración real | Requiere DB real+migraciones aplicadas (incluida `0072`), secretos/proveedores, workers/colas/observabilidad/backups según capacidad. | No verificada end-to-end |
| Despliegue productivo verificado | Sin evidencia de deploy activo con smoke post-deploy, rollback, monitoreo o SLO verificados en este corte. El gateway nativo no está incluido en `vercel.json`. | No verificado |

**Conclusión honesta:** el código de gateway y memoria queda implementado y probado localmente, pero no se declara “listo para producción” sin aplicar migraciones, configurar los secretos faltantes (M.U.O., tokens internos, gateway) y ejecutar smoke real post-deploy. La estimación porcentual de cortes anteriores queda retirada por no ser verificable.

### Qué funciona (evidencia local)
- `pnpm typecheck`: OK.
- `pnpm env:check`: OK (sin variables usadas sin documentar).
- `pnpm security:secrets`: OK.
- `pnpm isabella:drift`: OK.
- `pnpm isabella:static-audit`: auditoría estática SVP (ver `docs/architecture/isabella-svp-static-audit.md`).
- Billing/suscripciones en código: checkout, portal, webhook firmado, estado, catálogo, UI (ver Finanzas).
- Isabella Cero/API aislada y fallback local de chat: implementados en código (ver Isabella).
- Gateway nativo TAMV (Python): 74/74 pruebas pytest; puente TS CROWN/HyperCore/ledger: 10/10 pruebas.
- Memoria gobernada de Isabella: Mem0 + MongoDB + auditoría Prisma/Postgres con 10/10 + 4/4 pruebas unitarias y cableado fail-open en `/api/isabella/chat`.
- Suite completa `pnpm test`: 2384 pasan, 0 fallan (4 omitidas); incluye la regularización de deriva documental/enciclopedia/inventarios y la corrección del script de informe de migración de agentes.
- Observatorio HCU: la superficie institucional y la de aplicación se mantienen distintas; el mapa institucional usa `graph.js` y su documentación vive en `docs/architecture/hcu-observatory-v2.md`.

### Qué falta / no verificado
- DB PostgreSQL real + migraciones aplicadas en entorno objetivo (incluida `migrations/0072_isabella_memory_events.sql`).
- Secretos/proveedores reales (AI Gateway, Stripe, correo, OAuth, tokens) y variables M.U.O. requeridas por el chat (`MUO_POLICY_VERSION`, `MUO_ACCEPTED_LICENSES`, `MUO_MEMBER_SCOPES`, `TAMV_INTERNAL_API_TOKEN`).
- Deploy real + smoke post-deploy + rollback + monitoreo + SLO/SLA + backups.
- Despliegue del gateway nativo con su `config.json`, TLS delante y secretos propios (`TAMV_GATEWAY_PEPPER`, `TAMV_GATEWAY_METRICS_TOKEN`).
- Prueba de extremo a extremo contra Mem0, MongoDB Atlas y Prisma/Postgres reales (la ausencia de credencial degrada a `not_configured` sin simular).
- Seguridad operacional (hardening runtime, pentest, gestión de secretos/rotación).
- Federación distribuida/workers/colas en infraestructura real.
- Cobros reales confirmados por webhook + estado en DB (solo preparado en código).
- Pruebas E2E de navegador/API contra el despliegue real y verificación de entrega de correo con Resend en el dominio configurado.

## Qué contiene el repositorio

| Área | Ruta | Estado |
|---|---|---|
| Web pública (App Router) | `app/` | Implementado (95 páginas) |
| API v1/v2 | `app/api/` | Implementado (220 rutas) |
| Isabella (core/gobernanza/runtime) | `lib/isabella/`, `app/api/isabella/`, `app/api/v1/isabella/` | Implementado; operación externa según capacidad |
| Memoria gobernada Isabella | `lib/isabella/memory/`, `migrations/0072_isabella_memory_events.sql`, `prisma/schema.prisma` | Implementado y probado localmente; integraciones externas por verificar en runtime |
| Gateways nativos | `lib/gateway/native-gateway.ts`, `services/tamv-gateway-fusion/` | Implementado y probado localmente; gateway Python no desplegado en Vercel |
| Isabella Cero (local, aislado) | `lib/isabella/cero-*.ts`, `app/api/isabella-cero/` | Implementado localmente, `UNVERIFIED` operativo |
| DB/esquema/migraciones | `lib/db/`, `migrations/` (77 SQL, hasta `0072`) | Código presente; aplicación real no verificada |
| Gobernanza/evidencia/MSR/BookPI | `lib/governance/`, `lib/msr/`, `lib/security/` | Implementado en código |
| Billing/finanzas | `lib/billing/`, `app/api/billing/`, `app/api/webhooks/stripe/`, `app/membresias/` | Preparado para conectar; no verificado en operación |
| Marketplace Connect (base) | `lib/marketplace/`, `app/api/marketplace/connect/` | Base v1/Express; no listo para ventas reales |
| Scripts operativos | `scripts/` | Implementados |
| Pruebas | `tests/` | Automatizadas locales; cobertura E2E no total |
| Docs/ADRs/runbooks | `docs/` | Presente; mantener alineado con evidencia |
| Servicios adicionales | `services/` | Mezcla; `services/isabella/` es vendoreado (no tocar sin decisión explícita) |
| Imports de referencia | `imports/` | No cableados al runtime (solo referencia) |

## Finanzas / cobros (estado honesto)

### Implementado en código (listo para conectar)
- **Suscripciones TAMV (Stripe Checkout):** `POST /api/billing/checkout` (`mode=subscription`, monto server-side, idempotencia, auth, same-origin, rate limit).
- **Portal:** `POST /api/billing/portal`.
- **Estado:** `GET /api/billing/me`.
- **Webhook firmado:** `POST /api/webhooks/stripe` (raw body + firma, dedupe, orden por watermark, eventos checkout/subscription/invoice).
- **Catálogo:** `lib/billing/catalog.ts` (USD). Precios actuales: Plus $18.99/$189.90, Creator $24.99/$249.90, Creator Pro $49.99/$499.90, Enterprise $89.99/$899.90, Enterprise Plus $129.99/$1299.90, Custom $149.99–$699.99 (cotización). Un nivel solo se vende cuando sus capacidades headline están `available` y el flag `TAMV_TIER_*_ENABLED=true`.
- **UI:** `/membresias` con gating test/live y aviso de activación solo por confirmación webhook.

### Pendiente externo para operar
- Configurar envs Stripe/Vercel (`TAMV_BILLING_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `APP_URL/BETTER_AUTH_URL`, flags/aprobaciones). Sin valores en repo.
- Registrar webhook en Stripe Dashboard (`/api/webhooks/stripe`) y activar Customer Portal.
- Aplicar migraciones DB reales.
- Probar checkout test + webhook + `/api/billing/me` + portal.
- Live solo con aprobaciones legales/fiscales/reembolsos y smoke post-deploy.

Ver: `docs/finance/stripe-readiness.md` y `docs/finance/stripe-operational-playbook.md`.

### Marketplace / Connect (no listo para venta real)
- Base de onboarding Connect en `app/api/marketplace/connect/route.ts` (Accounts v1/Express). Falta decisión de modelo MoR/fees (75/25), webhooks Connect, ledger, refunds/disputas, pruebas sandbox y configuración legal/fiscal.

## Isabella (estado técnico honesto)

Isabella está implementada como módulos/rutas en este repo (no sistema autónomo productivo verificado por defecto).

- **Control/gobernanza:** policy/capability gate, SVP, static audit (`pnpm isabella:static-audit`, reporte en `docs/architecture/isabella-svp-static-audit.md`), governance, AIBOM, drift.
- **Runtime/conocimiento:** API/chat/eval, corpus local (`data/isabella/corpus.json`), retrieval local; fallback local de chat cuando no hay inferencia externa configurada (`local-fallback`, no generativo).
- **Memoria gobernada (2026-12-31):** `lib/isabella/memory/mem0.ts` (búsqueda/registro por `userId`, redacción de secretos y correos, timeout y degradación fail-open), `lib/isabella/memory/mongo-store.ts` (archivo de turnos redactados en `isabella_memory_turns` y respaldo de memoria reciente) y `lib/isabella/memory/prisma-store.ts` (auditoría en `isabella_memory_events` con Prisma 7 + `@prisma/adapter-pg`; solo digests y metadatos, nunca contenido crudo; cliente en `lib/generated/prisma`, regenerable con `pnpm prisma:generate`). Cableado en `POST /api/isabella/chat`; la respuesta expone `memory.retrieval` y `memory.persistence` con estados reales (`ok`, `not_configured`, `unavailable`, `timeout`) y nunca simula recuerdos.
- **Isabella Cero (nuevo, local):** kernel/guard/auth aislados + `GET/POST /api/isabella-cero` fail-closed. `operationalVerification: "UNVERIFIED"`.
- **MLOps/modelo:** módulos de registro/evaluación/predicción/drift/jobs presentes; operación real depende de DB/entorno/credenciales.
- **Límite:** código/rutas presentes no equivalen a modelo entrenado en producción, aprobación criptográfica externa, SSAC demostrado ni operación productiva verificada.

## Gateway nativo TAMV (TGW v1.0)

- **Runtime Python configurable:** `services/tamv-gateway-fusion/src/tamv_gateway_server.py` construye TGW v1.0 (JWT EdDSA de control/ejecución, RBAC por alcance, planos separados, vault de credenciales por entorno, breaker, rate limit por federación, clasificación de egreso y auditoría encadenada) con validación de configuración de códigos estables, `--lint`, `--version` y apagado ordenado. `tamv_gateway_http.py` aporta el frontal HTTP endurecido (`/healthz`, `/readyz`, `/metrics`, chat compatible OpenAI y `tools/call` para TGW v0.1 y v1.0, Host/Origin permitidos, límites de cuerpo y concurrencia, `X-Request-Id`, errores RFC 9457 y cabeceras de seguridad).
- **Puente de gobernanza TS:** `lib/gateway/native-gateway.ts` evalúa CROWN de 6 factores (`evaluateCrown`), mapea `ALLOW`/`REPAIR`/`DEGRADE`/`ESCALATE`/`REJECT` a directivas HTTP, registra la decisión en `GovernanceLedger` (fail-closed si falla) y solo ejecuta HyperCore tras `ALLOW`; incluye `probeNativeGateway` para `/readyz` sin credenciales. La cadena respeta `authn -> autoridad -> CROWN -> HyperCore -> evidencia`.
- **Configuración y secretos:** ejemplo endurecido en `services/tamv-gateway-fusion/node/config.hardened.example.json`; el bind público exige `allowPublicBind: true` o `TAMV_GATEWAY_ALLOW_PUBLIC_BIND=1`. Secretos solo por entorno (`TAMV_GATEWAY_PEPPER`, `TAMV_GATEWAY_METRICS_TOKEN`, claves de proveedor vía `apiKeyEnv`); nunca en `config.json` ni en el repositorio.
- **Pruebas:** `cd services/tamv-gateway-fusion/src && PYTHONPATH=. python -m pytest ../tests -q` (74/74 en sandbox Python 3.12) y `node --experimental-strip-types --test tests/native-gateway.test.mjs` (10/10). Contenedor: `node/Dockerfile` y `node/docker-compose.yml` alineados al servidor Python; no probados en este sandbox por no haber Docker.
- **Estado:** código y pruebas locales; el gateway no está declarado en `vercel.json` ni se declara operativo en producción hasta desplegarlo con TLS/proxy delante, configuración y secretos propios.

## Estado funcional (registro versionado)

<!-- functional-status:start -->
Corte documental 2026-12-30. **64 funciones registradas**: 64 construidas según el inventario (**100 %**), de ellas 8 comprobadas en un servidor local (**13 %** del total). El conteo no está ponderado por tamaño ni importancia y no mide por sí solo el estado de producción.

| Estado | Funciones | % del inventario |
|---|---:|---:|
| Comprobada en un servidor local | 8 | 13 % |
| Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | 34 | 53 % |
| Implementada, requiere configurar un servicio externo | 22 | 34 % |
| Parcial | 0 | 0 % |
| No implementada | 0 | 0 % |

| Área | Función | Estado | Evidencia |
|---|---|---|---|
| Comunidad | Foro: publicar, responder, reaccionar, encuestas, eventos, citas | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Foro: niveles de confianza, reportes, moderación y silencios | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Exportación de los datos propios del foro | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Solicitud de incorporación de miembros con decisión humana | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/community-membership.test.mjs; tests/forum-community.test.mjs` |
| Comunidad | Grupos comunitarios: crear, listar, membresía abierta o por solicitud | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/community/groups.ts; lib/community/groups-policy.ts; app/api/community/groups/route.ts; app/api/community/groups/[id]/membership/route.ts; app/comunidad/grupos/page.tsx; tests/community-groups-chats-policy.test.mjs` |
| Comunidad | Chats comunitarios: canales de grupo y plaza, mensajes persistentes, límites y moderación | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/community/chats.ts; app/api/community/chats/[id]/messages/route.ts; app/api/community/chats/[id]/messages/[messageId]/route.ts; app/comunidad/chats/page.tsx; tests/community-groups-chats-policy.test.mjs` |
| Comunidad | Sector Comunidad del HCU: 12 algoritmos de participación, interacción, confianza y salud comunitaria | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/hcu/community-sector.ts; lib/hcu/community-queries.ts; app/api/v1/hcu/community/route.ts; components/hcu/hcu-community-sector.tsx; tests/hcu-community-sector.test.mjs` |
| Evidencia | TOIP 0.2: verificación pública de procedencia, pruebas de inclusión y estado del registro | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/toip/service.ts; app/toip/page.tsx; app/api/v1/toip/verify/route.ts; migrations/0066_toip_provenance_log.sql; tests/toip-core.test.mjs; tests/toip-http-contract.test.mjs` |
| Cuentas | Registro, inicio de sesión y sesión por rol | Comprobada en un servidor local | `pnpm smoke:forum` |
| Cuentas | Recuperación de contraseña y verificación de correo | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/account-settings-recovery-contract.test.mjs; tests/auth-runtime-config.test.mjs; tests/auth-mail.test.mjs` |
| Cuentas | Eliminación de la cuenta por la propia persona | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/account-erasure.ts; migrations/0070_account_erasure.sql; app/api/account/delete/route.ts; tests/account-erasure-real.test.mjs` |
| Isabella | Preguntas y respuestas locales con fuentes | Comprobada en un servidor local | `tests/isabella-answer.test.mjs, pnpm smoke:forum` |
| Isabella | Búsqueda léxica en el corpus | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/isabella-public-search.test.mjs` |
| Isabella | Evaluación gobernada de operaciones (Razón de Estado Digital) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/isabella-federation-nanolize.test.mjs` |
| Isabella | Nanolize: verificar reducciones de código | Comprobada en un servidor local | `pnpm nanolize examples/nanolize/forum-offset` |
| Isabella | Chat generativo con modelo externo | Implementada, requiere configurar un servicio externo | `app/api/isabella/chat` |
| Isabella | Guía generativa de la web | Implementada, requiere configurar un servicio externo | `app/api/assistant` |
| Isabella | Modelo de lenguaje propio entrenado | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/lm/char-lm.ts; data/isabella/lm/model.json; app/api/isabella/local-lm; tests/isabella-local-lm.test.mjs` |
| Isabella ML | ML nativo: entrenamiento supervisado con consentimiento verificado | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/train; tests/isabella-native-ml.test.mjs; tests/isabella-native-ml-api-contract.test.mjs` |
| Isabella ML | ML nativo: aprobación humana y registro de artefactos | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/models/[id]/approve; tests/isabella-native-ml.test.mjs` |
| Isabella ML | MLOps: registro gobernado con AIBOM SPDX 3.0 firmado Ed25519 | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/registry; lib/isabella/aibom-generator.ts; tests/isabella-aibom.test.mjs; tests/isabella-mlops-governance.test.mjs` |
| Isabella ML | MLOps: promoción con quórum heptafederado F1–F7 | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/models/[id]/promote; scripts/isabella-hepta-vote.mjs; tests/isabella-hepta-vote.test.mjs` |
| Isabella ML | MLOps: detección de drift KS/PSI/MMD y cuarentena automática | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/drift; lib/isabella/drift-detector.ts; tests/isabella-mlops-governance.test.mjs; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MLOps: cola durable con leases, fencing y dead-letter | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/jobs; lib/isabella/mlops-worker.ts; tests/isabella-ml-worker.test.mjs` |
| Isabella ML | MLOps: inferencia gobernada con ecuación ALLOW y recibos encadenados | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/predict; lib/isabella/policy-evaluator.ts; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MLOps: worker durable de trabajos ML | Implementada, requiere configurar un servicio externo | `scripts/isabella-ml-worker.mjs; tests/isabella-ml-worker.test.mjs` |
| Isabella ML | MLOps: compuerta SVP de ejecución y auditoría AST | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/svp-execution-gate.ts; tests/isabella-svp-gate.test.mjs; tests/isabella-static-audit.test.mjs` |
| Isabella ML | ILWP: marca de agua criptográfica de documentos y verificación | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/watermark.ts; scripts/isabella-watermark.mjs; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MSR v2: inferencia gobernada de Isabella | Implementada, requiere configurar un servicio externo | `app/api/v2/msr/isabella; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MSR v2: verificación de documentos con marca de agua ILWP | Implementada, requiere configurar un servicio externo | `app/api/v2/msr/verify-document; tests/isabella-mlops-runtime.test.mjs` |
| Investigación | Propuestas, revisión editorial, apelación y publicaciones | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `app/api/v1/research/proposals/route.ts; tests/research-appeal-workflow.test.mjs` |
| Investigación | Perfiles de investigación y catálogo de proyectos | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `app/api/v1/researcher-profile/route.ts; tests/orcid-profile-import.test.mjs` |
| Investigación | Enciclopedia y base de conocimiento | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/encyclopedia-*.test.mjs` |
| Investigación | Vinculación ORCID | Implementada, requiere configurar un servicio externo | `app/api/v1/orcid/connection/route.ts; app/api/v1/orcid/oauth/callback/route.ts` |
| Investigación | Puente MCP con alphaXiv | Implementada, requiere configurar un servicio externo | `services/isabella` |
| Investigación | Emisión de DOI | Implementada, requiere configurar un servicio externo | `lib/research/doi-datacite.ts; app/api/v1/research/doi/route.ts; tests/doi-datacite.test.mjs` |
| Evidencia | Recibos verificables MSR v2 y vectores | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `pnpm msr:v2:vectors:check` |
| Evidencia | TAMV PAT (anclas multimodales) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/pat; tests/pat-vectors.test.mjs; tests/pat-compliance.test.mjs` |
| Evidencia | Anclaje externo con sello de tiempo | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/evidence/rfc3161.ts; app/api/v1/evidence/timestamp/route.ts; tests/rfc3161-timestamp.test.mjs` |
| Plataforma | Páginas públicas, incluso sin base de datos | Comprobada en un servidor local | `pnpm smoke:pages` |
| Plataforma | Creación de una base nueva y migraciones | Comprobada en un servidor local | `pnpm db:bootstrap` |
| Plataforma | Logros e insignias | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/achievements/catalog.ts; lib/achievements/view.ts; tests/billing-ordering-entitlement.test.mjs` |
| Plataforma | Mapa territorial HCU | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/hcu-map-navigation.test.mjs` |
| Plataforma | Colaboración gobernada sobre GitHub | Implementada, requiere configurar un servicio externo | `app/api/v1/collaboration/contributions/route.ts; app/api/v1/collaboration/events/route.ts` |
| Plataforma | TAMV Pass (identidad firmada) | Implementada, requiere configurar un servicio externo | `app/api/tamv-pass/metadata/route.ts; app/api/tamv-pass/token/route.ts` |
| Plataforma | Membresías y cobro con Stripe (desactivado) | Implementada, requiere configurar un servicio externo | `app/api/billing/checkout/route.ts; app/api/billing/portal/route.ts` |
| Plataforma | Social Relay | Implementada, requiere configurar un servicio externo | `lib/social-relay-dispatchers.ts; app/api/social-relay/publications/route.ts; tests/social-relay-dispatchers.test.mjs` |
| Plataforma | Motor de evolución | Implementada, requiere configurar un servicio externo | `lib/evolution-engine/absorb.ts; lib/evolution-engine/cycle.ts; tests/evolution-absorb-rollback.test.mjs` |
| Plataforma | Correo y notificaciones push | Implementada, requiere configurar un servicio externo | `lib/push/web-push.ts; lib/push/dispatch.ts; app/api/push/subscribe/route.ts; app/api/cron/notifications/route.ts; tests/web-push-real.test.mjs` |
| Infraestructura | Criptografía poscuántica | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/crypto/pqc-hybrid.ts; tests/pqc-hybrid-real.test.mjs` |
| Infraestructura | Federación distribuida, consenso, Kafka y Kubernetes | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `services/federation-node/src/mesh.mjs; lib/federation/kafka-bus.ts; deploy/kubernetes; tests/federation-mesh.e2e.test.mjs; tests/federation-kafka-bus.test.mjs` |
| Evidencia | MSR-F: votos Ed25519, bloqueo de equívocos y certificados por quórum | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/msr/v2/federation-runtime.ts; tests/msr-f-hardening.test.mjs; tests/msr-v2-federated.test.mjs` |
| Evidencia | MSR-F: anclaje HWM monotónico y rechazo N5 | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/msr/v2/watermark.ts; app/api/v2/msr/federation/watermarks; tests/msr-v2-watermark.test.mjs; tests/msr-v2-federated.test.mjs` |
| Infraestructura | Estado federativo persistido y consulta autenticada F1–F7 | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/msr/v2/federation-runtime.ts; app/api/v2/msr/federation/status; tests/msr-f-hardening.test.mjs` |
| Conocimiento | Archivo documental consultable (índice, búsqueda, duplicados y candidatos canónicos) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `app/archivo/page.tsx; app/api/public/document-archive; tests/document-archive.test.mjs` |
| Conocimiento | Atlas vivo: clasificación de repositorios, relaciones y deuda canónica | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/atlas/*; app/api/public/atlas-live; app/atlas; tests/live-atlas.test.mjs` |
| Infraestructura | Instantánea del orquestador (configuración IA, evidencia federada, economía) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/operations/orchestrator-snapshot.ts; app/api/v1/observability/orchestrator; tests/orchestrator-snapshot.test.mjs` |
| Conocimiento | Atlas Cognitivo: hipergrafo interactivo y simulación de escenarios 2026–2050 | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/atlas/hypergraph.ts; lib/atlas/simulation.ts; app/api/public/atlas-cognitivo; tests/atlas-cognitivo-simulation.test.mjs` |
| Evidencia | BookPI: registro de evidencias con digest SHA-256 y adaptador PostgreSQL append-only | Implementada, requiere configurar un servicio externo | `app/api/v2/bookpi/evidence; lib/isabella/cognitive/bookpi-runtime.ts; lib/isabella/cognitive/bookpi-postgres-store.ts; migrations/0065_bookpi_evidence_registry.sql` |
| Gobernanza | TINA: política determinista fail-closed, clasificación de acciones y traza hash | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/cognitive/tina-policy.ts; lib/isabella/cognitive/tina-router.ts; tests/isabella-bookpi-tina-governance.test.mjs` |
| Isabella | Motor cognitivo nativo: Choice/Noul/Score, proveedor GGUF local por CLI y hash de decisión verificable | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/cognitive/engine.ts; lib/isabella/cognitive/llama-provider.ts; scripts/isabella-cognitive-decide.mjs; tests/isabella-cognitive-hardening.test.mjs` |
| Isabella | Isabella Cero: kernel determinista, guard heurístico y endpoint aislado fail-closed (UNVERIFIED operativo) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/cero-kernel.ts; lib/isabella/cero-guard.ts; lib/isabella/cero-auth.ts; app/api/isabella-cero/route.ts; tests/isabella-cero-kernel.test.mjs; tests/isabella-cero-guard.test.mjs` |
| Plataforma | Billing: catálogo USD server-side, checkout/portal/webhook Stripe con readiness test/live y dedupe de eventos | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/billing/catalog.ts; lib/billing/checkout-readiness.ts; app/api/billing/checkout/route.ts; app/api/billing/portal/route.ts; app/api/webhooks/stripe/route.ts; tests/billing-catalog.test.mjs; tests/membership-live-gate-ui.test.mjs; tests/billing-ordering-entitlement.test.mjs` |
| Isabella | Isabella chat: fallback local a corpus cuando falta inferencia externa (no generativo, fail-closed) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `app/api/isabella/chat/route.ts; lib/isabella/api.ts; data/isabella/corpus.json; tests/isabella-answer.test.mjs` |
<!-- functional-status:end -->

> Nota: esta tabla es un registro versionado (corte 2026-12-27). No sustituye verificación de producción, DB real, secretos ni smoke post-deploy.

## Inicio rápido (local)

### Requisitos
- Node.js 24.x (ver `package.json`/CI)
- pnpm 12.16.1
- PostgreSQL (solo para rutas/funciones que usan DB)

### Instalación
```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
# configurar valores locales (sin secretos en commits)
pnpm env:check
```

### Desarrollo
```bash
pnpm dev
```

### Verificaciones útiles
```bash
pnpm typecheck
pnpm test
pnpm security:secrets
pnpm isabella:drift
pnpm env:check
pnpm isabella:static-audit
pnpm audit:functional
pnpm audit:gaps --strict
node --experimental-strip-types --test tests/native-gateway.test.mjs tests/isabella-memory.test.mjs tests/isabella-prisma-memory.test.mjs
# Gateway nativo (requiere Python 3.12+, cryptography y pytest):
# cd services/tamv-gateway-fusion/src && PYTHONPATH=. python -m pytest ../tests -q
```

## Base de datos y migraciones

```bash
pnpm db:migrate           # plan / dry-run
pnpm db:bootstrap         # inicializa una base vacía
pnpm db:migrate:apply     # aplica solo con digest revisado
pnpm db:preflight         # validación post-migración
```

Reglas:
- No aplicar migraciones en base compartida sin respaldo restaurable y plan revisado.
- No editar migraciones históricas inmutables; colisiones/gaps se tratan según `scripts/db-migration-contract.mjs`.
- No marcar migración como aplicada en producción sin evidencia en la base objetivo.

## Seguridad (evidencia, no promesa)

- Validación de entrada/cuerpo/origen/tamaño/UTF-8 en rutas (`zod`, `lib/http.ts`).
- Rate-limit en rutas propias; webhooks firmados/cron/OAuth con controles específicos.
- Comparaciones timing-safe para secretos/tokens/firmas donde aplica.
- Hardening: sanitización, lecturas fd-safe, escrituras atómicas, contención de rutas, bloqueo de esquemas URL inseguros.
- Headers de seguridad en `next.config.mjs`.
- Primitivas criptográficas en `lib/security/` (building blocks; no “cifrado total del sistema”).
- CI/workflows de seguridad en `.github/workflows/` (CodeQL, secret scan, SBOM/migraciones según configuración).

Límites:
- `services/isabella/` es vendoreado con reglas de drift; no modificar sin decisión explícita.
- Hallazgos de seguridad externos (Dependabot/CodeQL/config GitHub/Vercel) requieren verificación y remediación según evidencia.
- No se declara “seguridad completa”, “cero deuda” ni “cumplimiento certificado”.

## Investigación científica y migración Undermind

La investigación se conserva como **fuente documental versionada**, separada de la implementación ejecutable. La carpeta de origen [`investigacion-integral` en Undermind](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2F) contiene siete subcarpetas, 20 búsquedas profundas, 260 referencias en la raíz, 200 registros bibliográficos en el corpus de Isabella, 35 referencias temáticas adicionales y un archivo fuente de 158 elementos. Son conteos del snapshot de origen; no equivalen a obras únicas, PDFs migrados ni conocimiento cargado en runtime.

- **Índice de migración curada:** [`docs/research/undermind/investigacion-integral/README.md`](docs/research/undermind/investigacion-integral/README.md).
- **Mapa de implementación:** [`MAPA-IMPLEMENTACION-CODIGO-TAMV-2026-12-18.md`](docs/research/undermind/investigacion-integral/MAPA-IMPLEMENTACION-CODIGO-TAMV-2026-12-18.md).
- **Mapa maestro de evidencia:** [`MAPA-MAESTRO-EVIDENCIA.md`](docs/research/undermind/investigacion-integral/MAPA-MAESTRO-EVIDENCIA.md).
- **Contrato Undermind–GitHub–Isabella:** [`PUENTE-UNDERMIND-GITHUB-ISABELLA-2026-12-18.md`](docs/research/undermind/investigacion-integral/PUENTE-UNDERMIND-GITHUB-ISABELLA-2026-12-18.md).
- **Corpus de Isabella:** [`CORPUS-ISABELLA-200-READINESS.md`](docs/research/undermind/investigacion-integral/CORPUS-ISABELLA-200-READINESS.md); el snapshot de origen registra 0/200 textos completos verificados como ingeridos en runtime. No presentar el catálogo como modelo entrenado.
- **20 informes de búsqueda profunda:** [directorio de informes](docs/research/undermind/investigacion-integral/deep-searches/).
- **Referencias bibliográficas:** [`REFERENCES-CATALOG.json`](docs/research/undermind/investigacion-integral/REFERENCES-CATALOG.json), catálogo compacto de 260 registros, y [`REFERENCES-SUPPLEMENTAL-CATALOG.json`](docs/research/undermind/investigacion-integral/REFERENCES-SUPPLEMENTAL-CATALOG.json), con 235 registros adicionales del corpus de Isabella y carpetas temáticas; ninguno contiene PDFs ni abstracts completos.
- **Presentación integral y hoja de ruta científica:** [`PRESENTACION-INTEGRAL-TAMV.md`](docs/research/undermind/investigacion-integral/PRESENTACION-INTEGRAL-TAMV.md) y [`TAMV-LITERATURE-ROADMAP-V1.md`](docs/research/undermind/investigacion-integral/TAMV-LITERATURE-ROADMAP-V1.md).
- **Cinco documentos temáticos:** [integración de APIs, Native AI Gateway, arquitectura multiuniverso, evidencia y puente PQC](docs/research/undermind/investigacion-integral/source-documents/).
- **Archivo fuente de 158 elementos:** [`SOURCE-ARCHIVE-INVENTORY.json`](docs/research/undermind/investigacion-integral/SOURCE-ARCHIVE-INVENTORY.json) conserva metadatos y [`SOURCE-ARCHIVE-EXPORT-MANIFEST.json`](docs/research/undermind/investigacion-integral/SOURCE-ARCHIVE-EXPORT-MANIFEST.json) registra la exportación textual en 17 bundles JSON. Se exportaron 158/158 elementos; 155 se conservaron sin redacción y 3 tuvieron literales de credenciales de ejemplo redactados. No incluye PDF/binarios y la salida normaliza espacios finales; la revisión de licencias sigue pendiente.
- **Manifiesto y verificación:** [`MIGRATION-MANIFEST.json`](docs/research/undermind/investigacion-integral/MIGRATION-MANIFEST.json); ejecutar `pnpm research:undermind:migration:check` para comprobar rutas, procedencia, hashes y conteos.

**Estado:** exportación textual del archivo fuente de 158/158 elementos en 17 bundles JSON, además de los documentos rectores, 20 informes de búsqueda profunda y 495 registros bibliográficos catalogados (260 raíz + 235 corpus/carpetas temáticas). Tres literales de credenciales de ejemplo fueron redactados; los PDF y demás binarios no se copiaron. La migración del workspace sigue siendo parcial: la deduplicación de obras, los derechos/licencias y la elegibilidad de reutilización requieren revisión. Los bundles preservan el texto que Undermind devolvió con espacios finales normalizados; no son copias binarias byte a byte. La integridad SHA-256 verifica igualdad con el cuerpo de origen capturado, no la veracidad de la investigación ni los derechos de redistribución. No se promueve una propuesta de investigación a funcionalidad implementada sin integración y pruebas propias.

**Flujo de incorporación de nuevas fuentes:** registrar procedencia y hash; normalizar y deduplicar; preservar citas y licencias; revisar privacidad/secretos; clasificar cada afirmación como documentada/especificada/implementada/probada/desplegada; vincular evidencia con módulo, prueba y estado operativo. No sobrescribir la fuente original al unificar corpus.

## Documentación canónica

- Índice: `docs/README.md`
- Enciclopedia nativa del conocimiento: `docs/encyclopedia/README.md`
- Arquitectura: `docs/architecture/` (incluye `docs/architecture/isabella-svp-static-audit.md` y `docs/architecture/hcu-observatory-v2.md`, donde se describe el Observatorio HCU y el mapa institucional con `graph.js`, separado de la superficie de aplicación)
- DB/migraciones: `docs/database/migrations.md`
- Finanzas/Stripe: `docs/finance/stripe-readiness.md`
- Gobernanza/compliance: `docs/governance/`, `docs/compliance/`
- Operación/runbooks: `docs/operations/`, `docs/runbooks/`
- Gateway nativo: `services/tamv-gateway-fusion/README.txt` y `lib/gateway/native-gateway.ts`
- Comunidad: [Comunidad y foro](docs/community/foro-tamv.md)
- Contribución: [Contribución](CONTRIBUTING.md)
- Seguridad: [Política de seguridad](SECURITY.md)

## Fusión externa controlada (enciclopedia / APIs / federación)

- **Implementado (local, trazable):** capítulos de enciclopedia 21-23, registro `data/federation/external-sources.json`, manifiesto `data/federation/node.manifest.json`, script `scripts/federation/heartbeat.mjs`, API `GET /api/federation/heartbeat` (read-only, UNVERIFIED en despliegue), contratos OpenAPI de referencia en `docs/api-contracts/`.
- **Corpus KORIMA/UTAMV (referencia):** `docs/reference/korima-codex/` (índice maestro KORIMA CODEX + docs base) y `docs/reference/utamv-institutional/` (ética, reglamento, estatuto, manifiesto y lineamientos), importados selectivamente desde repos públicos OsoPanda1.
- **Gobernanza IA (Dominio I/VI, implementado local/parcial):** `lib/governance/action-contract.ts` (contrato acción/decisión/permiso fail-closed), `data/governance/ai-lifecycle-gates.json` (gates G1-G7), capítulo enciclopedia 24 con mapeo a CROWN/gates/seguridad existentes.
- **TOIP/HAAL cableados a gobernanza (local, probado):** `lib/governance/toip-receipt.ts` (canon/merkle/recibos PNSAO), `lib/governance/haal-guard.ts` (policy HMAC/budget/journal encadenado), `lib/governance/governance-ledger.ts` (composición decisión+efecto+evidencia).
- **Recibos persistidos (DB/migración):** `migrations/0071_governance_action_receipts.sql` + `lib/governance/receipt-store.ts` (idempotency key + `onConflictDoNothing`); cableado fail-closed en `app/api/billing/checkout` y `app/api/billing/portal`.
- **Fuentes revisadas:** `OsoPanda1/DOCUMENTACION-TAMV-DM-X4-e-ISABELLA-AI`, `OsoPanda1/datostamv`, `OsoPanda1/documentacion-total-tamv-online`, `OsoPanda1/repo-docs-hub`, `OsoPanda1/analiza-este-lovable-tamv`, `OsoPanda1/new-beginnings`.
- **Excluido por seguridad/política:** secretos/`.env`, binarios/docx/media/zip/RDP/LNK y contenido con riesgo de PII no revisado; no se fusionaron stacks incompatibles (Supabase/Lovable) al runtime TAMV.
- **Estado:** importación selectiva y documental/código local; no prueba despliegue ni operación productiva.

## Licencias, uso y contribución

El repositorio aplica **licenciamiento híbrido**: el software original se ofrece bajo Apache-2.0 (`LICENSE`) y la documentación propia usa CC BY 4.0 (`LICENSE-DOCS`). Los terceros conservan sus avisos y condiciones. ODbL-1.0 solo aplica a datasets identificados expresamente; no se extiende por defecto al código ni a la documentación.

- [Licencias y atribución](LICENSES.md)
- [Contribución](CONTRIBUTING.md)
- [Código de conducta](CODE_OF_CONDUCT.md)
- [Política de seguridad](SECURITY.md)

## Nota de integridad

TAMV prioriza evidencia verificable. Cuando una capacidad no está probada en entorno real, se declara como pendiente. Este README debe actualizarse con fecha, SHA, comando/fuente y resultado cuando cambie el estado operativo.
