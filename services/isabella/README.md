# Isabella Villaseñor AI — Génesis Ω∞ · Terminus V6 · TAMV ONLINE NETWORK

Isabella es un **Runtime Web Operativo y Sistema Federado de Inteligencia Artificial Gobernada (FGAIS)** construido, propiedad y creado por **Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)** bajo la marca **TAMV ONLINE ENTERPRISE**. No es un chatbot: es un runtime con gobernanza determinista, memoria jerárquica, un motor de inferencia propio que **orquesta** LLM externos (no es un modelo fundacional entrenado por TAMV), RAG soberano, herramientas allowlisted, habilidades ejecutables, auditoría criptográfica y un sistema nativo de análisis audio-espectral en tiempo real: el **TAMV Kaos Audio System**.

> Estado del repositorio: `draft | engine-generated` hasta revisión humana nominal. No se declara conciencia, autonomía jurídica ni autoridad propia.
>
> Propiedad y uso: ver [`LICENSE`](LICENSE) y [`NOTICE.md`](NOTICE.md). La licencia publicada es **propietaria, con todos los derechos reservados**.

## Contrato de evidencia

```text
SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION
CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE
```

Ningún documento, tabla o respuesta de API puede elevar una categoría a otra. El inventario de rutas (`docs/api/route-inventory.json`), el canon Ω∞ (`src/platform/omega-canon.ts`) y las auditorías de `src/infinity/` declaran la madurez real de cada capacidad, y hay pruebas que fallan si una cifra inventada reaparece.

## Instalación reproducible

Usa Node.js 24 y pnpm 10.28.0, fijados en `package.json`. En un checkout limpio instala dependencias sin modificar el lockfile:

```sh
corepack pnpm install --frozen-lockfile
```

## Gates pendientes para liberar

Un build local no equivale a una liberación. Antes de desplegar, exige evidencia del SHA exacto para `pnpm run validate`, la suite de seguridad, auditoría de dependencias, SBOM, escaneo de secretos, `pnpm run deploy:readiness` con configuración real del entorno y smoke post-deploy. El flujo de producción además requiere aprobación humana en el environment protegido, readiness satisfactoria, verificación canary y rollback probado. Si una puerta no se observó, se reporta pendiente; no se infiere como aprobada.

## Superficie HTTP (374 entradas en el inventario de rutas; madurez variable)

### Gobernanza y runtime
- `GET /api/v1/nexus`, `GET /api/v1/nexus/health` — runtime Nexus (grafo, agente, workflows, cuántica local).
- `GET /api/v1/status`, `GET /api/v1/readyz` — readiness y salud de dependencias.
- `GET /api/v1/ops/preflight` — preflight de configuración (token-gated).

### Agent Mesh ISABELLA CERO (fusión 2026-11-01)
- `GET /api/v1/agents/mesh` — matriz de 10 roles (`planner, researcher, architect, coder, tester, reviewer, security, devops, creative, operator`).
- `POST /api/v1/agents/mesh/evaluate` — evaluación `ALLOW/DENY/ESCALATE`. `executionPerformed` siempre `false`; la aprobación se deriva de un bearer administrativo verificado en el servidor, nunca del cuerpo HTTP.

### ISABELLA VILLASEÑOR AI™ — Master Consolidated (`src/infinity/`)
- `GET /api/v1/infinity` — resumen, catálogo, skills, media, build, evolución, design tokens, i18n, accesibilidad y auditoría.
- `POST /api/v1/infinity/constitution/evaluate` — evalúa `ALLOW/DENY`; no autoriza.
- `POST /api/v1/infinity/skills/run` — ejecuta una de las 10 skills nativas deterministas (sin red, `externalCalls: 0`).
- `POST /api/v1/infinity/media/evaluate` — media sin modificar píxeles ni usar la red (cull, estilo, retoque, galería, cotización, face-index + aliases Aftershoot).
- `POST /api/v1/infinity/build/plan` — plan de workspace/sandbox/preview/deploy; no ejecuta ni despliega.
- `POST /api/v1/infinity/evolution/evolve` — simulación de evolución en memoria (cápsulas, GDI, A2A).
- `POST /api/v1/infinity/a2a/evaluate` — evalúa verbos A2A (`describe, propose, evaluate, adopt`).
- `POST /api/v1/infinity/primitives/run` — planificación de suites de prueba (`runTests`), sin ejecución.
- `POST /api/v1/infinity/design-tokens` — genera tokens CSS/JSON para 6 paletas (neutral, stone, gothic, matcha, butter, y2k); no aplica a la UI.
- `POST /api/v1/infinity/i18n/translate` — traducción determinista (es-MX nativo, es-ES, en, pt-BR).
- `POST /api/v1/infinity/accessibility/evaluate` — checklist a11y declarativo (8 checks), sin auditar el DOM.

Todas las respuestas declaran `production: false` y `executionPerformed: false`.

### TAMV Kaos Audio System
- Prefijo `/api/v1/tamv`. Autorización POST vía `GENESIS_ADMIN_API_TOKEN`, rate limit 8 req/60 s, ledger BookPI, blackout `VOICE_SYNTHESIS`.
- `GET /api/v1/tamv/status`, `GET /api/v1/tamv/presets`, `GET /api/v1/tamv/presets/:presetId`
- `POST /api/v1/tamv/analyze`, `POST /api/v1/tamv/adaptive-preset`, `POST /api/v1/tamv/redefine-plan`

DSP nativo en TypeScript (FFT radix-2, centroide, flatness, bandas, transitorios, estéreo M/S, niveles). No reproduce, no sintetiza, no separa fuentes. 11 presets, 8 etapas de redefinición con 15 puertas de validación, 10 lecturas de telemetría (4 de hardware declaradas como `measured: false`).

## Isabella Domain Runtime (IDR) — prototipo de router semántico

TERMINUS incluye un prototipo de **planificación semántica de capacidades**, expuesto en:

- `GET /api/v1/idr/status` — versión, tamaño del registro y modo del router.
- `POST /api/v1/idr/resolve` — resuelve una intención en un plan mínimo de capacidades permitidas. Cuerpo: `{"intent":"analizar crecimiento de creadores"}`.

Implementación: `src/domain-runtime/semantic-router.ts`; adaptadores: `src/domain-runtime/embedding-providers.ts`; catálogo y rutas: `src/routes/domain-runtime.ts`; contrato: `schemas/idr-semantic-route.schema.json`; pruebas: `test/domain-runtime-semantic-router.test.ts` y `test/domain-runtime-embedding-providers.test.ts`; especificación: `docs/idr/SEMANTIC-ROUTER.md`.

El router combina coincidencia léxica determinista con embeddings opcionales, resuelve dependencias del grafo y aplica límites de riesgo/dominio/PII/retención/costo. El cableado de embeddings admite `none` (predeterminado, sin egreso de datos), `ollama` (local), `tei` (Text Embeddings Inference autoalojado) y `huggingface` (servicio alojado, token requerido y costo/cuota no garantizados). El proveedor remoto nunca se selecciona implícitamente; fallos o vectores inválidos degradan a ranking léxico sin relajar la política. Configuración: `.env.example`.

**Límite de seguridad:** este módulo planea; no monta dominios, invoca capacidades, emite mandatos, prueba firmas, genera pruebas ZK, mueve fondos ni acredita producción. La política del endpoint es del servidor y no se puede rebajar desde el cuerpo HTTP. Los estados `production: false` y `executionPerformed: false` son intencionales.

Verificación pendiente tras integrar: `pnpm exec vitest run test/domain-runtime-semantic-router.test.ts`, `pnpm typecheck`, lint, suite completa, assurance y despliegue preview. No se declara que esas comprobaciones hayan pasado hasta ejecutar CI.

## Arquitectura

### 14 capas Ω + 9 Fabrics (`src/infinity/architecture.ts`)
Capas: Ω-0 (Client Channels), Ω-0.5 (API Gateway), Ω-1 (Memory Mesh/YUN), Ω-2 (Digital Twin), Ω-3 (Knowledge Graph), Ω-5 (Science Engine), Ω-6 (Governance/CROWN), Ω-7 (EFM-CCI/BookPI), Ω-8 (Reasoning Mesh), Ω-9 (CM-ET), Ω-10 (Identity & Ethics/EOCT), Ω-12 (AA-CD), Ω-13 (IHEC), Ω-14 (Evolutionary Crisis Memory).

Fabrics: Cognition, Memory, Agent, Governance, Model, MCP, Evolution, Build, BookPI.

### Catálogo integral (`src/infinity/catalog.ts`)
- 10 skills nativas
- 18 tools (la tabla del canon enumera 18; su resumen dice 19 — se documenta la divergencia)
- 14 primitivas
- 12 servicios
- Total: 54 entradas, todas con madurez y evidencia; ninguna declara `production`.

### Constitución (`src/infinity/constitution.ts`)
```text
ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY
```
- `SUPPLANTAR`, `FRAUDE`, `ACCESO NO AUTORIZADO`, `DESTRUCCIÓN DE EVIDENCIA` → DENY siempre.
- `deploy` y `payment` exigen aprobación humana verificada en el servidor.
- Ingesta de 14 etapas → `ADMIT`, `REJECT` o `QUARANTINE`.
- `APRENDER ≠ COPIAR`, `≠ INGERIR SIN PERMISO`, `≠ ENTRENAR SIN LICENCIA`.
- `calculateTrust()` es asesor y devuelve `authorizes: false`.

## Gobernanza

- **CROWN** (`src/omega-runtime`, `src/nexus`): policy, risk, compliance.
- **BookPI** (`src/bookpi`): evidencia criptográfica append-only. Hash canónico: SHA-256 sobre JSON canónico con `prevHash`. Integridad ligada a secreto: SHA3-512(secreto || hash del evento). Ledger legacy: `VOLATILE_IN_MEMORY` (ver §Memoria y persistencia).
- **Blackout**: alcance `VOICE_SYNTHESIS` en `src/governance/blackout.ts`.
- **MCP fail-closed**: sin `MCP_SERVER_TOKEN` no se exponen herramientas.
- **MCP dual-protocol**: `/api/mcp` admite la ruta stateless `2026-07-28` (`server/discover`, `_meta`, `resultType`, metadata de servidor) y el handshake heredado `2025-11-25`; alphaXiv upstream permanece fijado a la revisión que anuncia su documentación.
- **MCP AlphaXiv default-deny**: herramientas de escritura, biblioteca privada y `discover_papers` tienen permisos separados, cerrados por defecto, con catálogo upstream validado antes de reenviar una llamada.
- **Profit Guard** (`src/economy/profit-guard.ts`): `minimumProfitablePrice(cost, marginBps)` = `cost * (1 + marginBps/10000)` redondeado a centavos. Nunca por debajo del costo.
- **Sandbox** (`src/agents/sandbox.ts`): `path.relative`, rechaza `..`, rutas absolutas, NUL y symlinks; límites de tamaño; SHA3-512.

## Memoria y persistencia

- **IKES** (`src/ikes`): hidratación hash-validada, fail-closed, auto-reparación con backoff exponencial (5 s → 60 s), timer `unref`.
- **Almacenes durables** (`src/security/isabella-api-keys.ts`, `src/federation/connectors.ts`): Postgres/Neon, escritura por fila, fallo visible (no silencioso), log `hydration recovered`.
- **Ledger legacy BookPI**: `VOLATILE_IN_MEMORY`, `/api/v1/readyz` = 503 hasta refactor asíncrono.

## Infraestructura

- **Vercel**: framework `null`, single function `api/index.js` → `dist/server.js`, `includeFiles: {dist/**, src/ui/**, src/assets/video/**}`, `maxDuration: 300`.
- **Postgres**: connect timeout 10 s por defecto.
- **IKES Supabase**: request timeout 10 s, readiness hydration 5 s, self-healing retry 30 s.

## Verificación

```bash
pnpm typecheck          # tsc --noEmit
pnpm typecheck:layers   # tsc -p tsconfig.layers.json
pnpm test               # vitest run (397 archivos / 2843 pruebas)
pnpm lint               # eslint src/** --max-warnings 0
pnpm build:dist         # tsc + esbuild + node --check
node scripts/repository-assurance.mjs  # 44/44 gates
```

## Avance medido

Un solo porcentaje, calculado por `scripts/production-progress.mjs` sobre cuatro ejes con peso declarado y evidencia sellada en `docs/status/production-progress-evidence.json`. Para reproducirlo: `node scripts/production-progress.mjs`; `--check` falla si la evidencia no corresponde al árbol actual.

- **21,7 % es avance ponderado, no aptitud.** Con las diez puertas de despliegue sin evidencia sellada el sistema **no es desplegable hoy**, y el número no afirma lo contrario.

## Evidencia actual

AVANCE_REAL_GLOBAL_PRODUCCION_DESPLIEGUE=21.7%

> Nota: esta cifra es la que calcula `scripts/production-progress.mjs` en este árbol. Es el output del instrumento (avance ponderado, no aptitud): con `health_readiness` sin evidencia y 0/10 puertas de despliegue cerradas, el sistema no es desplegable hoy.
Mientras no exista un denominador de requisitos ponderados y reproducible, una cifra agregada sería especulación y no se presenta como hecho.

- **416 archivos de prueba / 2999 pruebas verdes**.
- `tsc --noEmit` = 0, `tsc -p tsconfig.layers.json` = 0.
- ESLint 0 warnings, Prettier limpio en archivos nuevos.
- Build: 2.6 MB, `node --check` OK.
- Repository assurance: 44/44 gates PASS.
- Deploy Vercel: alias `isabella-terminus-v6-tamvonlinenetwork.vercel.app` (auto-deploy desde `main`).

## Bloqueadores conocidos (no ocultos)

- `PF-STRIPE-WEBHOOK-MISSING`, `PF-STRIPE-TEST-KEY` — requieren Stripe dashboard/live key.
- Dominio custom `isabella-ai.visitarealdelmonte.online` no resuelve ni está en el team.
- Migraciones Supabase/Neon con `grant ... to service_role` no aplicables en Neon.
- `OTEL_EXPORTER_OTLP_ENDPOINT` ausente → observabilidad degradada.
- Backup/restore, RLS bajo service role, concurrencia, rollback no demostrados.
- 4 vulnerabilidades moderadas de Dependabot.
- Ciclo completo fallo→recuperación de almacenes durables no observado en producción real.

## Estructura del repositorio

```
src/
  agents/          # Agent Mesh CERO + sandbox endurecido
  infinity/        # Master Consolidated fusion (14 capas, 9 fabrics, constitución, skills, media, build, evolution, design-tokens, i18n, a11y)
  routes/          # Superficies HTTP (agents-mesh, infinity, nexus, platform, ...)
  server.ts        # Composición del runtime
  economy/         # Profit Guard, revenue fabric
  health/          # Readiness, deploy-readiness, preflight
  ikes/            # Memoria verificada
  memory/          # Memory mesh
  nexus/           # Capa unificada de capacidades locales
  tamv/            # Kaos Audio System
  tools/           # Catálogo de herramientas allowlisted
  ui/              # Frontend (app.js)
docs/
  canon/           # Documentos canónicos importados con SHA-256
  infinity/        # Mapa operativo de la fusión Master Consolidated
  rfc/             # RFC-0001..0012
  api/             # Inventario de rutas (374)
tests/             # 397 archivos, 2843 pruebas
```

## Licencia

Propietaria, todos los derechos reservados. Ver [`LICENSE`](LICENSE) y [`NOTICE.md`](NOTICE.md). Los documentos canónicos importados conservan su procedencia y **no relicencian** este repositorio.

---

*Estado actualizado: 11 de noviembre de 2026. `engine-generated` — revisión humana pendiente.*


## Byte-level inference — investigación local, no producción

El endpoint `/api/v1/isabella/byte-runtime` es un adaptador experimental para un servidor local compatible con la API de vLLM. **No es un modelo fundacional entrenado por TAMV ni hay evidencia de que reduzca por sí mismo el costo de inferencia o funcione mejor en hardware modesto.** La capacidad está deshabilitada por defecto y `productionApproved` permanece en `false`.

### Controles obligatorios

- La autorización por solicitud usa el evaluador **CROWN V2 (seis factores)** y persiste primero la evidencia y después el veredicto en HAAL/PostgreSQL. Si falta evidencia, el veredicto no permite inferencia.
- Configura explícitamente `ISABELLA_BYTE_RUNTIME_TENANT_ID` y fija `ISABELLA_BYTE_RUNTIME_EXPECTED_MANIFEST_SHA256` al digest del manifiesto verificado. Sin tenant o sin pin, el endpoint rechaza la solicitud.
- Mantén `ISABELLA_BYTE_RUNTIME_ALLOWED_HOSTS` vacío. Esta ruta solo admite un servidor en loopback; no es un proxy de inferencia remota.
- La carpeta del modelo y todos sus archivos deben ser de solo lectura antes de iniciar el servidor. Genera y revisa el manifiesto primero; después elimina los permisos de escritura del snapshot. El runtime rechaza snapshots modificables para reducir el riesgo de sustitución entre verificación y carga.
- `--trust-remote-code` está desactivado por defecto. Si el modelo realmente lo necesita, revisa primero el código descargado y habilítalo solo con `ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE=true` y `ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE_ACK` igual al SHA-256 del manifiesto. Esto ejecuta código del repositorio del modelo y no convierte el runtime en producción.
- Usa un token aleatorio de al menos 32 caracteres; los valores de ejemplo o placeholders se rechazan. No guardes prompts sin procesar en HAAL.

### Activación aislada

1. Descarga el modelo desde una revisión exacta y genera el manifiesto desde ese snapshot.
2. Revisa el manifiesto, conserva su SHA-256 y vuelve el snapshot inmutable.
3. Configura el tenant, el pin del manifiesto, el token, `ISABELLA_BYTE_RUNTIME_POLICY_ACK=I_APPROVE_LOCAL_BYTE_INFERENCE` y la base de datos HAAL.
4. Solo en un entorno local aislado, configura `ISABELLA_BYTE_RUNTIME_ENABLED=true`; inicia el servidor con `services/isabella/scripts/start-byte-runtime.mjs`.
5. Ejecuta las pruebas de `services/isabella/test/inference/byte-level-runtime.test.ts`, typecheck, suite completa y pruebas de integración antes de considerar cualquier despliegue.

No hay todavía integración remota de este adaptador con BookPI/TOIP ni una certificación de producción. Esas ausencias no se infieren como implementadas por tener un registro HAAL o una decisión CROWN.

Consulta también [la revisión de evidencia, licenciamiento y límites de despliegue](../../docs/research/byte-level-inference-evidence.md) antes de activar el modelo.
