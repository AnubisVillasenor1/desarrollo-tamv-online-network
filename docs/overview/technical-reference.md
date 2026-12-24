# TAMV Online Network — referencia técnica detallada

> **Ubicación reorganizada.** Este archivo conserva la referencia técnica detallada que antes ocupaba el `README.md` raíz. Para inicio rápido, navegación canónica y políticas de autoridad documental, consulta [`README.md`](../../README.md) y [`docs/README.md`](../README.md). Los estados y las métricas deben contrastarse con el commit auditado y sus pruebas; los documentos fechados son snapshots históricos.

**Tecnología Avanzada Mexicana Versátil · Territorio Autónomo de Memoria Viva**

TAMV Online Network es una iniciativa mexicana independiente de tecnología, investigación, memoria territorial, gobernanza digital y sistemas de evidencia. Este repositorio contiene la aplicación web institucional, sus contratos API, la capa de gobernanza y evidencia, pruebas, migraciones y documentación técnica.

- **Repositorio:** [OsoPanda1/desarrollo-tamv-online-network](https://github.com/OsoPanda1/desarrollo-tamv-online-network)
- **Vista de referencia:** [desarrollo-tamv-online-network.vercel.app](https://desarrollo-tamv-online-network.vercel.app/)
- **Rama principal:** `main`
- **Licencia del código:** Apache-2.0 en [LICENSE](../../LICENSE), con el alcance descrito en [LICENSES.md](../../LICENSES.md).

> Este README describe el código de una revisión concreta. No es una certificación de seguridad, una declaración de cumplimiento legal, una acreditación externa ni una garantía de que el despliegue visible corresponda al último commit.

## Cómo leer este repositorio

Cada afirmación sobre el proyecto debe ubicarse en uno de estos estados. No se mezclan:

1. **Declarado:** intención editorial, metadatos o documentación.
2. **Implementado:** código o configuración presentes en el árbol.
3. **Probado:** comportamiento respaldado por una ejecución reproducible.
4. **Desplegado:** versión disponible en un entorno identificado.
5. **Verificado externamente:** resultado emitido o confirmado por un tercero.

Una ruta, un catálogo, un hash, un DOI o una puntuación interna no prueban por sí solos producción, integración remota, revisión por pares, titularidad ni certificación. Cuando falta evidencia, el estado correcto es **desconocido** o **ausente**, no "pendiente de confirmar" ni "casi listo".

## Qué es hoy

Una plataforma Next.js bilingüe (ES/EN) con navegación por audiencias y un conjunto de capas nativas en TypeScript:

- **Experiencia institucional:** portada, guía de inicio, investigación, atlas territorial, HCU, portal de propuestas, gobernanza, formación, membresías y hub de soberanía digital.
- **Investigación y participación:** proyectos, publicaciones, perfiles opt-in, propuestas, consentimiento, evidencias, apelaciones y moderación con controles de servidor.
- **Gobernanza ejecutable:** LATAMV 2.0, runtime de agentes gobernados, guardia de afirmaciones, ledger LGS y recibos internos.
- **Evidencia verificable (MSR v2):** biblioteca de recibos Ed25519, verificador determinista, emisión autenticada, consulta del propietario, idempotencia y persistencia de recibo/outbox en una transacción. También existen endpoints de checkpoint Merkle local y prueba de inclusión. Las migraciones 0013 y 0015 están versionadas, pero su aplicación en un entorno de staging/producción no está verificada. La secuencia 0014 se reserva para `0014_isabella_native_ml_registry.sql`. No hay evidencia de anclaje EVM patrocinado, testigos independientes, consenso distribuido ni despliegue de producción de esta revisión. **No** se presenta como una blockchain descentralizada.
- **Capa cognitiva local (ISA-API v.GENESIS):** ORION, SOPHIA, ARGUS, MNEMOS y LUMEN como módulos deterministas, sin LLM externo ni red.
- **API pública y federación:** salud, investigación, HCU, exportaciones, ecosistema, procedencia, evidencia y metadatos, con contrato OpenAPI.

La presencia de una superficie no demuestra que sus proveedores, secretos, migraciones o permisos estén configurados en un entorno productivo. Marca institucional: **TAMV ONLINE NETWORK**.

## Arquitectura y stack

| Capa | Implementación actual |
|---|---|
| Framework | Next.js 16.5.2, App Router y Turbopack |
| UI | React y React DOM 19.3.1 |
| Lenguaje | TypeScript 7.0.2 |
| Paquetes | pnpm 12.16.1 y `pnpm-lock.yaml` |
| Persistencia | PostgreSQL con `pg` y Drizzle ORM |
| Autenticación | Better Auth, email/password y sesiones |
| Validación | Zod y validación de límites en el servidor |
| IA | AI SDK 7 y `@ai-sdk/react` |
| Criptografía | `jose`, `node:crypto` y utilidades propias de evidencia |
| API | Route Handlers de Next.js y contrato OpenAPI |
| Pruebas | `node:test` con TypeScript directo y `pytest` en el arnés Python |
| Observabilidad web | Vercel Analytics y Speed Insights, sólo en producción |
| Estilos | CSS por superficie, PostCSS y Tailwind 4 |

Los conteos de páginas, rutas, pruebas y migraciones deben generarse desde el commit auditado; no se mantienen aquí como cifras permanentes. La cifra histórica de 668 pruebas aprobadas corresponde a una ejecución local anterior y no demuestra que la suite actual pase. Las migraciones `0013_msr_v2_transactional.sql` y `0015_msr_gasless_checkpoints.sql` requieren revisión del plan y pruebas contra PostgreSQL de staging antes de cualquier promoción.

### Organización del código

- `app/`: páginas, layouts, metadatos, sitemap y Route Handlers.
- `components/`: shell institucional, navegación, visualizaciones e investigación.
- `lib/governance/`: LATAMV, unificación operativa, runtime de agentes y guardia de afirmaciones.
- `lib/isabella/`: ISA-API determinista (ORION, SOPHIA, ARGUS, MNEMOS, LUMEN).
- `lib/msr/`: nodo MSR piloto y capa MSR v2 en `lib/msr/v2/`.
- `lib/skills/`: registro y ejecutor de skills nativas.
- `lib/evidence/` y `lib/proofs/`: recibos CEV y TPVA.
- `govcard_unified/`: arnés Python de referencia, separado del runtime Next.js.
- `migrations/`: esquema numerado.
- `public/`: recursos, OpenAPI, bibliografía y evidencia de build.
- `scripts/`: generación determinista, migraciones, preflight y verificación.
- `tests/`: contratos, seguridad, gobernanza, navegación y regresiones.
- `docs/`: arquitectura, operaciones, investigación, seguridad, legal y hoja de ruta.

## Superficies de la aplicación

| Área | Rutas representativas |
|---|---|
| Inicio y guía | `/`, `/guia`, `/atlas`, `/hcu`, `/portal/hcu` |
| Identidad y territorio | `/quienes-somos`, `/origenes`, `/logros`, `/utamv`, `/isabella` |
| Investigación | `/investigacion`, `/investigacion/publicaciones`, `/investigadores`, `/fuentes`, `/proyectos` |
| Gobernanza | `/gobernanza`, `/soberania-digital`, `/estandar`, `/auditoria-creator` |
| Ecosistema técnico | `/arquitectura`, `/arquitectura/cuantica`, `/ecosistema`, `/desarrolladores` |
| Formación y participación | `/formacion`, `/comunidad`, `/membresias`, `/apoyar`, `/unete` |
| Portal y cuenta | `/portal`, `/portal/perfil`, `/portal/propuestas`, `/cuenta`, `/sign-in`, `/sign-up` |
| Institucional | `/institucionalizacion`, `/excelencia`, `/privacidad`, `/membresias/condiciones` |

Las rutas protegidas requieren sesión y autorización. Una URL accesible o un enlace de navegación no concede permisos.

## HCU y visualización territorial

El Observatorio HCU ofrece una única exploración 3D que fusiona el grafo público de PostgreSQL con el perfil de simulación de siete federaciones, usando espacios de nombres separados para preservar procedencia y evitar colisiones. El `graph.js` del sitio institucional sigue siendo un corpus documental independiente y no se sincroniza automáticamente con la aplicación. Las posiciones y métricas son codificaciones descriptivas: no son predicciones causales ni validación científica independiente. Especificaciones: [HCU Observatory v2](../../docs/architecture/hcu-observatory-v2.md) y [HCU Unified 3D Observatory v1](../../docs/architecture/hcu-unified-3d-observatory-v1.md).

## Isabella — ISA-API v.GENESIS

[`lib/isabella/`](../../lib/isabella/) implementa una capa cognitiva **local y determinista**. No llama a proveedores de modelos, no usa red y no guarda memoria durable.

| Módulo | Función | Archivo |
|---|---|---|
| ORION | Recuperación sobre corpus versionado con citas y vacíos declarados | `lib/isabella/orion.ts` |
| SOPHIA | Síntesis extractiva que separa hechos, interpretaciones y especulación | `lib/isabella/sophia.ts` |
| ARGUS | Simulación heurística de impacto, no predicción | `lib/isabella/argus.ts` |
| MNEMOS | Memoria canónica con hash; efímera en proceso | `lib/isabella/mnemos.ts` |
| LUMEN | Gobernanza fail-closed sobre datos, riesgo y consentimiento | `lib/isabella/lumen.ts` |

- API interna en `app/api/v1/isabella/[...path]/route.ts`; exige `TAMV_INTERNAL_API_TOKEN`.
- Corpus reproducible en `data/isabella/corpus.json` (12 documentos) generado con `pnpm isabella:corpus`; `pnpm isabella:corpus:check` falla si queda desactualizado.
- Skills expuestas por `lib/skills/packs/isabella.ts` y cubiertas por `tests/isabella-skills.test.mjs`.

Límites de la ISA-API determinista: la síntesis es extractiva y no sustituye revisión humana; MNEMOS no es duradero; la API no se ha ejercitado con tráfico real; el corpus sólo indexa documentos versionados. Por separado, la guía web usa `lib/isabella-agent.ts`, un modelo generativo mediante Vercel AI Gateway y dos herramientas de solo lectura. Su modelo se configura con `TAMV_ISABELLA_MODEL`; la autenticación depende de `AI_GATEWAY_API_KEY` en entornos no-Vercel o de OIDC en despliegues configurados. Guía: [`docs/development/ai-gateway-coding-agents.md`](../../docs/development/ai-gateway-coding-agents.md). La configuración de entorno, el uso de claves y los requests efectivos deben comprobarse en el runtime que se quiera declarar operativo.

## MSR — recibos verificables y gobernanza ejecutable

### Nodo piloto (`lib/msr/`)

Nodo de un solo operador con cadena de hashes SHA-256, reloj de Lamport, firmas Ed25519, Quantum-Split, reglas de guardia, reparación 2-de-3 y BookPI con épocas Merkle. Expone `/v3/*` y métricas Prometheus mediante `pnpm msr:node`. No es una red descentralizada, no implementa ML-DSA ni ZK-STARK, no tiene auditoría externa y no debe custodiar valor real.

### MSR v2 (`lib/msr/v2/`)

Biblioteca y superficie HTTP de evidencia verificable. La implementación incluye `POST /api/v2/msr/receipts/issue`, `GET /api/v2/msr/receipts/:id`, `POST /api/v2/msr/receipts/verify`, `POST/GET /api/v2/msr/checkpoints` y `GET /api/v2/msr/checkpoints/:id/proof`. La emisión exige claves Ed25519 de servidor; sin registro confiable de políticas configurado conserva el estado `MANUAL_REVIEW` y declara que no evalúa la política, y con `MSR_V2_POLICY_REGISTRY_FILE` resuelve y evalúa la política firmada en el servidor en modo fail-closed (`AUTHORIZED` solo con `ALLOW`, `REJECTED` con `DENY`). La verificación con manifiesto de claves aportado por el solicitante no equivale a identidad institucional autoritativa. Los checkpoints son locales: no crean transacciones EVM ni afirman finalidad externa. La ruta, la migración y los tests que existen en Git no sustituyen pruebas de integración ni evidencia de despliegue.

| Capacidad | Archivo | Prueba |
|---|---|---|
| Canonicalización JCS y separación de dominio | `lib/msr/v2/canonical.ts` | `tests/msr-v2-primitives.test.mjs` |
| Firmas Ed25519 y conjuntos de firmas | `lib/msr/v2/crypto.ts` | `tests/msr-v2-primitives.test.mjs` |
| Merkle y checkpoints firmados | `lib/msr/v2/merkle.ts` | `tests/msr-v2-primitives.test.mjs` |
| Recibos `MSR-RECEIPT-V2` | `lib/msr/v2/receipts.ts` | `tests/msr-v2-receipts.test.mjs` |
| Verificador determinista sin red | `lib/msr/v2/verifier.ts` | `tests/msr-v2-receipts.test.mjs` |
| Políticas versionadas y firmadas | `lib/msr/v2/policy.ts` | `tests/msr-v2-governance.test.mjs` |
| Máquina de estados con evidencia | `lib/msr/v2/state.ts` | `tests/msr-v2-governance.test.mjs` |
| Idempotencia single-process | `lib/msr/v2/idempotency.ts` | `tests/msr-v2-governance.test.mjs` |
| Errores RFC 9457 | `lib/msr/v2/errors.ts` | `tests/msr-v2-primitives.test.mjs` |
| Vectores reproducibles | `docs/specs/msr-v2-test-vectors/` | `tests/msr-v2-vectors.test.mjs` |
| Checkpoints Merkle locales y pruebas de inclusión | `lib/msr/v2/checkpoints.ts`, `app/api/v2/msr/checkpoints/` | `tests/msr-gasless-checkpoints.test.mjs` y `tests/msr-gasless-checkpoints-contract.test.mjs` |

```bash
pnpm msr:v2:vectors        # regenera los vectores
pnpm msr:v2:vectors:check  # falla si un vector cambió sin regenerarse
pnpm msr:v2:verify docs/specs/msr-v2-test-vectors/valid.json
```

Un recibo declara operación, política, checkpoint, estado y finalidad, y permite que un tercero verifique digest, firmas y prueba Merkle sin consultar la base de datos. Las claves de los vectores se derivan de semillas públicas y son sólo de prueba.

**Límites actuales:** los endpoints de emisión/consulta/checkpoints existen en el árbol y las migraciones definen idempotencia durable por clave compuesta y outbox transaccional; su garantía real en concurrencia depende de aplicar el esquema y ejecutar pruebas contra PostgreSQL. `lib/msr/v2/idempotency.ts` sigue siendo un helper en memoria, distinto del endpoint transaccional. No existe todavía un worker operacional de outbox, una API completa de operaciones con reconciliación de proveedor, testigos con firmas verificadas, anclaje RFC 3161, soporte implementado de ML-DSA/SLH-DSA ni consenso distribuido. No se afirma despliegue ni aprobación de producción sin evidencias del commit, entorno, pruebas y revisión independiente.

## Soberanía digital y gobernanza de IA

La ruta [`/soberania-digital`](../../app/soberania-digital/page.tsx) unifica el marco **TAMV-SD-AI v1.0**, declarado como **borrador público**, no como ley, reglamento ni certificación.

Incluye ocho principios soberanos, cinco capas de análisis, ciclo operativo (gobernar, mapear, medir y gestionar), ocho métodos, ocho controles de gobernanza de IA, seis compromisos decoloniales, nueve pasos de auditoría, glosario, limitaciones y bibliografía bilingüe con búsqueda y paginación local.

### Bibliografía y procedencia

Fuente pública: [`public/research/soberania-digital/search-papers.bib`](../../public/research/soberania-digital/search-papers.bib).

- **364 registros BibTeX** y **100 646 bytes**.
- **SHA-256:** `366fdc0e2ac88fdd5766965d0ee031378919fa7d26170b5b50aaad5003d23eed`.
- Cobertura declarada 2014–2026; 352 registros con DOI; 212 de 2024–2026.

El generador conserva la fuente exacta, rechaza duplicados y proyecta sólo URL HTTPS sin credenciales. Los temas son inferencia editorial, no palabras clave de autores ni validación científica.

```bash
node scripts/build-sovereignty-bibliography.mjs --check
```

### Auditoría externa: límite operativo

El hub genera un borrador local de solicitud de auditoría. Permite copiarlo o descargarlo y abre un correo con **sólo el asunto**. No envía datos, no abre casos, no asigna auditores, no concede permisos ni persiste el formulario. **No existen hoy rol de auditor externo, gestión de casos, acceso a anexos ni cierre auditado.**

## Gobernanza, procedencia y evidencia

El documento de estado es [Unificación operacional de gobernanza, evidencia y descubrimiento público](../../docs/governance/operational-unification.md). Separa especificación, código, prueba y superficie visible.

### Unificación nativa

`lib/governance/` contiene la capa TypeScript del runtime:

- `unified-card.ts`: tarjeta validada y acotada con `rule_id` único y posturas `prototype`, `production`, `enterprise`.
- `unified-policy.ts`: compone LATAMV 2.0 con reglas de la tarjeta. LATAMV es el suelo **default-deny**.
- `claim-guard.ts`: bloquea afirmaciones prematuras de verificación, certificación o cumplimiento.
- `decision-log.ts`: reutiliza la cadena LGS; `REQUIRE_APPROVAL` se registra como `denied` con `pendingApproval: true`.
- `decision-receipt.ts`: recibo interno con hash SHA-256 canónico y `signature: "not-integrated"`.
- `unified.ts`: orquestador en memoria que evalúa antes del efecto.

Esta capa no firma, no persiste, no llama a red, no crea `/api/v1/proofs`, no concede autorización productiva y no implementa PQC.

### Runtime de agentes gobernados

`lib/governance/agent-runtime/` implementa controles nativos:

- `capability-contract.ts`: contratos estrictos con herramientas, rutas, límites y referencias de credenciales.
- `intent-router.ts`: router determinista local; lo no clasificado se deniega.
- `kill-switch.ts`: parada explícita que empieza detenida.
- `credential-broker.ts`: resuelve referencias sólo con proveedor inyectado; nunca serializa el material.
- `budget-meter.ts`: reserva llamadas y costo estimado; no factura ni paga.
- `redaction.ts`: redacción heurística; no es DLP certificado.
- `governed-tool-runner.ts`: gatea antes del efecto, reutiliza LATAMV y LGS y ejecuta sólo con veredicto `ALLOW`.

El gate nunca convierte un `DENY` en `ALLOW`. No hay herramientas, conectores ni efectos incorporados; el runtime no trae red, shell, lectura de `process.env`, firmas ni persistencia. Pruebas: `tests/agent-governance-runtime.test.mjs`.

### Continuidad de sesiones de agente

`lib/agent-session/` añade un contrato nativo inspirado en el Agent Host Protocol (AHP), sin declarar compatibilidad con AHP: intención inmutable con criterios de aceptación, canales URI `tamv://agent-session/<id>/<canal>`, acciones ordenadas con versión esperada, reductores deterministas, replay idempotente por `action_id`, cadena de digests por evento y cursor de reanudación. La persistencia vive en `agent_sessions`/`agent_session_events` (migración `0051_agent_sessions.sql`) y se expone en `/api/v2/agent-sessions/*` con autenticación de propietario. Límites: no es AHP, no hay transporte WebSocket/SSE ni federación, los digests no están firmados y la migración no se verificó contra PostgreSQL vivo en este entorno. Detalle en [`docs/architecture/tamv-agent-session-continuity.md`](../../docs/architecture/tamv-agent-session-continuity.md) y pruebas en `tests/agent-session-continuity.test.mjs`.

### LATAMV 2.0

[`lib/governance/latamv-v2.ts`](../../lib/governance/latamv-v2.ts) es un evaluador local determinista documentado en [`docs/governance/latamv-v2-specification.md`](../../docs/governance/latamv-v2-specification.md). Límites: `requiredApprovals()` calcula cantidades pero no verifica identidades ni firmas; `signatureMetadata` es declarativo; `verifyRuntimeProvenance()` no está integrado. No se presentan como implementados ZK, quórum criptográfico, auto-sanación, pasaporte soberano ni cumplimiento legal.

### TPVA, CEV y estándar de integridad

- **TPVA Fase 1:** contrato de recibo, esquema JSON, canonicalización, SHA-256, validación y verificador offline fail-closed. [Contrato](../../docs/specs/tpva-receipt-v1.md), [esquema](../../docs/specs/tpva-receipt-v1.schema.json), [blueprint](../../docs/security-review/TPVA_MASTER_BLUEPRINT.md). Los estados `VERIFIED`, `WITH NOTES`, `FAILED`, `UNVERIFIED` y `REVOKED` son de evidencia interna, no sellos externos.
- **CEV v1:** verifica forma e integridad de un sobre portable en `POST /api/v1/evidence/receipts/verify`; no firma, no descarga URLs ni persiste.
- **Estándar:** `/estandar` y sus endpoints exponen el estándar TAMV y su evaluador. Una evaluación automatizada no sustituye revisión jurídica ni auditoría independiente.

### `govcard_unified`

[`govcard_unified/`](../../govcard_unified/) es una librería Python sin dependencias de runtime y sin conexión al build de Next.js. Evalúa antes del efecto, mantiene un ledger SHA-256 encadenado, emite recibos offline, aplica `ClaimGuard` y exporta Markdown, JSON y SARIF. No es un servicio, no llama red, no ejecuta inferencia, no usa Ed25519, KMS/HSM ni PQC y no emite certificaciones.

## API pública y federación

Contrato machine-readable: [`public/openapi.yaml`](../../public/openapi.yaml). Guía: [`docs/api/public-api-quickstart.md`](../../docs/api/public-api-quickstart.md).

| Método y ruta | Alcance |
|---|---|
| `GET /api/health` | Liveness, independiente de PostgreSQL |
| `GET /api/health/ready` | Readiness con PostgreSQL; 503 si falta la dependencia |
| `GET /api/v1/research/topics` | Catálogo público de temas |
| `GET /api/v1/research/projects` | Proyectos públicos |
| `GET /api/v1/researchers` | Perfiles opt-in |
| `GET /api/v1/hcu/graph` | Grafo declarativo HCU |
| `GET /api/v1/exports/research` | Exportaciones JSON-LD/CSV |
| `GET /api/v1/ecosystem` | Catálogo de sistemas |
| `GET /api/v1/ecosystem/metadata` | Metadatos públicos de GitHub con dominio fijo |
| `GET /api/v1/huggingface` | Snapshots locales; sin llamadas al Hub en runtime |
| `POST /api/v1/provenance/validate` | Validación de envelope; no prueba autoría |
| `POST /api/v1/evidence/receipts/verify` | Verificación stateless de forma e integridad CEV |
| `POST /api/v1/research/federated` | Puente institucional, deshabilitado sin URL HTTPS |

El perfil operativo `tamv-hepta-operational-v2` se fija en un registro versionado F1–F7 consumido por el runtime y el bootstrap; las taxonomías divergentes se catalogan aparte y, sin decisión explícita, resuelven `UNMAPPED`. Contrato, adaptadores y validador: [registro federativo canónico v2](../../docs/architecture/federation-canonical-registry-v2.md) y `pnpm federation:registry:check`. El registro no acredita migración aplicada, nodos vivos ni despliegue.

Los estados del catálogo separan `catalogued`, `contracted`, `adapter_implemented` y `verified`. Un sistema catalogado no es un sistema integrado o verificado.

### Snapshots de Hugging Face

El snapshot general se genera con `pnpm hf:snapshot`; el catálogo de gobernanza con `pnpm hf:governance-snapshot`. Ambos se sirven bajo la misma ruta y se validan localmente. El catálogo congela las páginas `p=3` a `p=7` de `sort=trending&search=governance`: **63 identificadores únicos** (30 + 30 + 3 + 0 + 0), con 62 repositorios públicos y uno `gated-manual` sin contenido descargado. No guardan tokens, repositorios privados, descripciones, filas, pesos ni embeddings. Un listado público no demuestra evaluación, adopción ni revisión externa. Detalles en [docs/evidence/README.md](../../docs/evidence/README.md).

## Base de datos y operaciones

- PostgreSQL es la persistencia documentada; Drizzle ORM administra el acceso.
- `PG_POOL_MAX` admite enteros de 1 a 20; por defecto 3.
- `pnpm db:preflight` es de sólo lectura.
- `pnpm db:migrate:plan` genera un plan de sólo lectura; `pnpm db:migrate:apply --plan-digest DIGEST` aplica lo pendiente con las comprobaciones del runner.
- Si el almacén de rate limits no está disponible, el limitador responde 503 fail-closed.
- No ejecutes migraciones contra producción como validación local. No compartas cadenas de conexión, tokens ni datos personales.

## Desarrollo local

### Requisitos

- Node.js compatible con Next.js 16.5.2 y el lockfile.
- pnpm 12.16.1.
- PostgreSQL de desarrollo para rutas que requieren persistencia.
- Python ≥ 3.10 sólo para `govcard_unified/`.

### Instalación y comandos

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm dev
```

Comandos adicionales:

```bash
pnpm db:preflight
pnpm db:migrate:plan
pnpm standard:check -- examples/standard-declaration.json --reference-date 2026-12-04
pnpm hf:snapshot
pnpm hf:governance-snapshot
pnpm isabella:corpus:check
pnpm msr:v2:vectors:check
pnpm env:check
node scripts/build-sovereignty-bibliography.mjs --check
```

Arnés Python:

```powershell
cd govcard_unified
python -m pytest -v
python demo_end_to_end.py
```

El build ejecuta `write-build-evidence.mjs --clear && next build && write-build-evidence.mjs`. El archivo generado `public/build-evidence.json` está ignorado por Git y contiene un SHA-512 sobre los bytes de `BUILD_ID` y manifiestos seleccionados. No es un digest del despliegue completo ni una firma.

### Variables de entorno

Copia [`.env.example`](../../.env.example) a `.env.local` y sustituye los placeholders sólo en local. Nunca subas archivos `.env` reales.

Mínimo para una revisión con base de datos y autenticación:

- `DATABASE_URL`, `PG_POOL_MAX`
- `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `APP_URL`
- `TAMV_RATE_LIMIT_ENABLED` y `TAMV_RATE_LIMIT_SALT` cuando el limitador esté habilitado

Opcionales y deshabilitadas por defecto: TAMV Pass, Stripe y webhook de membresías, URL de donación, puente de investigación institucional, acceso de fundador y especificación privada LGS. `pnpm env:check` contrasta la plantilla con las variables que el código lee y falla si alguna queda indocumentada.

En producción, `BETTER_AUTH_URL` y `BETTER_AUTH_SECRET` deben vivir en un gestor de secretos. Una advertencia local no es autenticación productiva validada.

## Colaboración gobernada

El marco está implementado y documentado en [`docs/collaboration/README.md`](../../docs/collaboration/README.md): identidad interna, CLA versionado, concesiones por rutas y vigencia, revisiones independientes, escaneo heurístico, webhook GitHub y evidencia de migración y promoción.

**Estado real:** `migrations/0008_collaboration_governance.sql` existe pero **no está aplicada**. Los nueve proyectos sólo se siembran al ejecutarla. El webhook debe instalarse fuera del repositorio y no está instalado. No hay aceptaciones CLA autenticadas de personas reales. Las APIs de migración y promoción sólo registran evidencia; no ejecutan SQL ni despliegues. `did:tamv:collab` es un identificador interno, no un método DID registrado. La hash-chain LGS aporta integridad dentro de la secuencia consultada, no autoría ni anclaje externo.

## Seguridad y preparación para producción

Los controles se organizan en tres planos:

1. **Datos y criptografía:** TLS, hashes, minimización, rotación y recuperación según entorno.
2. **Aplicación e identidad:** autorización deny-by-default, validación server-side, sesiones, límites de cuerpo, same-origin, rate limits y redirecciones seguras.
3. **Gobernanza y operación:** consentimiento, retención, moderación, apelaciones, aprobaciones e incidentes.

Documentos principales: [Triple hardening](../../docs/security/triple-hardening.md), [controles](../../docs/security/triple-hardening-controls.md), [release readiness](../../docs/security/release-readiness.md), [runbook de rate limits](../../docs/OPERATIONS-0004-PUBLIC-RATE-LIMITS.md), [runbook de membresías](../../docs/production/membership-billing-runbook.md) y [matriz de cierre modular](../../docs/roadmap/module-completion-matrix-2026-11.md).

Antes de una liberación productiva debe verificarse, como mínimo:

- Secretos y orígenes canónicos fuera del repositorio.
- Instalación congelada, pruebas, typecheck, build, auditoría de dependencias, CodeQL y secret scan sobre el SHA candidato.
- Migraciones y rate limits demostrados en staging.
- Backup y restauración ensayados.
- Autorización, aislamiento, privacidad, consentimiento, retirada y apelación probados con sesiones de prueba.
- Billing en sandbox, conciliación e idempotencia verificadas antes de cobrar.
- Smoke tests de liveness/readiness y flujos críticos en el despliegue candidato.
- Observabilidad sin secretos ni datos personales innecesarios.
- Revisión jurídica de privacidad, términos, marca y titularidad.
- Estado real del despliegue y métricas observadas; no declarar métricas sin tráfico medido.

No se declara que el sistema esté al 100 % en producción, ni seguridad absoluta, no-repudio, cumplimiento normativo, PQC efectivo o certificación externa.

## Validación local histórica — no corresponde al head actual

Resultados registrados localmente el **30 de noviembre de 2026** sobre un commit anterior. No deben atribuirse a commits posteriores ni usarse como prueba del estado actual:

| Comprobación | Resultado |
|---|---|
| `npm test` | **668 pruebas, 668 aprobadas, 0 fallos** |
| `npm run typecheck` | Correcto |
| `npm run build` | Correcto; evidencia de build recalculada |
| `npm run governance:audit-check` | 10 hallazgos con estado declarado |
| `npm run audit:gaps -- --strict` | Sin brechas de enlaces, assets ni rutas GET sin clasificar |
| `npm run security:secrets` | Sin credenciales de alta confianza en archivos versionados |
| `npm run governance:ledger-check -- --self-test` | Acepta el caso válido y rechaza el corrupto |
| `python -B -m pytest -p no:cacheprovider -q` en `govcard_unified/` | 12 pruebas aprobadas |
| `npm run readiness:scorecard:check` | 65 % verificado en repositorio, 80 % techo condicional |
| `npm run env:check` | 0 variables usadas sin documentar; 0 documentadas sin uso |
| `npm run deploy:verify:check` | Evidencia válida: 11/11 comprobaciones sobre el commit desplegado |
| `npm run presentation:check` | Guion ejecutivo sincronizado con los artefactos |
| `pnpm isabella:corpus:check` | Corpus reproducible |
| `pnpm msr:v2:vectors:check` | Vectores MSR v2 reproducibles |

Estos resultados son históricos y locales sobre un commit concreto; no sustituyen CI, staging, producción ni verificación externa. Las últimas ejecuciones consultables para el head anterior `16fae861c274061a7a763aeeb2f67d6c83dc5c92` muestran CI, CodeQL, secret scanning y evidencia de release fallidos; la descarga de sus logs devuelve `BlobNotFound`, por lo que no se puede confirmar la causa técnica. Para el head más reciente, aún no hay una ejecución correspondiente visible en la consulta. Vercel reportó el límite diario de más de 100 deployments, así que no hay evidencia de build ni despliegue exitoso para el head actual.

### Marcador de preparación

[`docs/production/readiness-scorecard.md`](../../docs/production/readiness-scorecard.md) publica un marcador reproducible sobre 100 puntos alineados con los gates de [`docs/security/release-readiness.md`](../../docs/security/release-readiness.md). Separa **verificado en repositorio**, **declarado** y **desconocido**. Se regenera con `pnpm readiness:scorecard` y CI falla si queda desactualizado.

El porcentaje verificado no es una certificación ni una promesa de disponibilidad. Un 100 % exigiría CI verde, migraciones aplicadas con preflight limpio, restauración probada, alertas probadas, smoke tests en staging y producción, y aprobaciones legales firmadas.

### Verificación de despliegue

[`scripts/verify-deployment.mjs`](../../scripts/verify-deployment.mjs) compara la evidencia de build servida con el commit esperado, comprueba liveness, readiness y ocho superficies públicas, y puede persistir el resultado.

```bash
pnpm deploy:verify        # comprobación en vivo
pnpm deploy:verify:write  # sella la evidencia si todo pasa
pnpm deploy:verify:check  # valida la evidencia versionada sin red
```

La evidencia es una observación puntual: declara URL, commit y fecha, y no se re-ejecuta en cada build.

### Capa nativa de skills

[`lib/skills/`](../../lib/skills/) implementa un registro determinista con contratos de evidencia, riesgo y auditoría. El ejecutor es fail-closed: sin evidencia verificada no hay éxito, el riesgo alto exige revisión humana y cualquier credencial detectada bloquea el resultado.

| Skill | Federación | Función |
|---|---|---|
| `governance.readiness-scorecard` | SOVEREIGNTY | Traduce el marcador a porcentajes verificados y bloqueos |
| `governance.evidence-gate` | ETHICS | Exige fuente verificada y localizable |
| `security.secret-boundary` | SOVEREIGNTY | Detecta credenciales sin reexponer el valor |
| `communication.presentation-outline` | EDUCATION | Convierte hechos con fuente en un guion |
| `skill.orion`, `skill.sophia`, `skill.argus`, `skill.mnemos`, `skill.lumen` | SOVEREIGNTY / ETHICS | Capa ISA-API local |

La adopción se documenta en [`docs/production/adopted-capabilities.md`](../../docs/production/adopted-capabilities.md). No se copiaron binarios, paquetes ni registros de sesión de terceros.

### Superficies cableadas en esta revisión

- `GET /api/v1/governance/provenance` devuelve siempre `verified: false` y `status: "not-integrated"`: no hay firma, anclaje, sello de tiempo de confianza ni PQC.
- `GET /api/v1/hcu/seed` expone conteos, digest y limitaciones del catálogo semilla; no aplica la hipótesis a la base de datos.
- `POST /api/v1/tamv-pass/verify` valida un bearer contra un JWKS público configurado en servidor, sin red; no es certificación externa.
- `pnpm evidence:pack` genera un manifiesto local TPVA con digests y estados `not_available`; no firma ni sube artefactos.
- El vínculo OAuth de GitHub usa PKCE S256; el verificador viaja en cookie HttpOnly ligada a `state_hash`.
- `public/openapi.yaml` cubre los GET públicos y una prueba rechaza cualquier ruta GET sin clasificar.
- `GET /api/v1/governance/operations/{id}` y `.../by-idempotency-key/{key}` son lectores internos que exigen `TAMV_EVOLUTION_API_TOKEN` y `DATABASE_URL`.
- `lib/governance/ambiguous-write.ts` y `migrations/0009_ambiguous_write_recovery.sql` definen digest canónico, replay, máquina de estados y ledger append-only; sus pruebas son de referencia, sin base viva.

La verificación visual e interactiva en navegador —teclado, reduced-motion, 320 px, filtros, copia, descarga y mailto— sigue pendiente cuando el viewport nativo no está disponible.

## Membresías y pagos

- Plan individual documentado: **MXN 229/mes por usuario**.
- Plan business documentado: **MXN 699/mes por organización**.
- Formación: cinco módulos prácticos con progreso para usuarios autenticados.
- El plan business está ligado al usuario contratante y al nombre de organización; no se declaran seats ni transferencia de acceso.
- `/apoyar` muestra un estado transparente cuando no hay proveedor; no simula pagos ni solicita datos bancarios. El apoyo institucional se documenta por separado del billing.
- ROR es una meta institucional futura; un ROR no equivale a constitución legal ni verificación criptográfica.

Antes de activar cobros, revisa el [runbook de membresías](../../docs/production/membership-billing-runbook.md).

## Pruebas visuales

La integración con Meticulous está preparada como complemento para regresiones visuales/DOM. No sustituye tests, typecheck, seguridad ni validación de despliegue. Guía: [`docs/qa/METICULOUS-INTEGRATION.md`](../../docs/qa/METICULOUS-INTEGRATION.md). No se afirma que esté conectado ni que exista una ejecución satisfactoria.

## Licenciamiento híbrido y derechos

| Capa | Instrumento | Estado |
|---|---|---|
| Software original público | Apache-2.0 | `LICENSE` existe; alcance por activo requiere revisión |
| Documentación narrativa original | CC BY 4.0 | No cubre código, datasets, imágenes ni material de terceros |
| Datasets públicos seleccionados | ODbL 1.0 | Reservada para datasets revisados |
| Activos privados enumerados | Borrador de licencia privada | No aprobado ni firmado |
| Marca y afiliación | Política separada | Borrador pendiente de verificación |
| Datos personales | Avisos y contratos | No los resuelve una licencia de software |

Referencias: [mapa de licencias](../../LICENSES/README.md), [estado de licenciamiento](../../docs/governance/licensing-status.md), [plan](../../docs/legal/LICENSING-IMPLEMENTATION-PLAN.md) y [registro de activos](../../docs/legal/asset-register.csv).

El registro inicial está `UNREVIEWED` y no prueba titularidad. La licencia privada no revoca derechos ya concedidos bajo Apache-2.0. CC BY no debe usarse para software. ODbL no autoriza por sí sola divulgar datos personales. El CLA `TAMV-CLA-1.0.0` ofrece código bajo Apache-2.0 y documentación narrativa bajo CC BY 4.0; los datasets requieren revisión específica. No hay evidencia para afirmar AGPL en el core ni aceptaciones CLA autenticadas.

**Revisión profesional pendiente:** política final, cadena de titularidad, contratos de contribución, protección de datos, condiciones de membresía y derechos de marca requieren asesoría jurídica cualificada en México antes de adoptarse como vinculantes.

## Limitaciones conocidas

- La validación CI, el despliegue productivo y las operaciones externas no se dan por verificados.
- GitHub Actions está bloqueado por facturación; no hay evidencia remota verde.
- La configuración productiva de Better Auth, secretos, cookies y orígenes requiere evidencia del entorno.
- Migraciones, backup/restauración, rate limits y billing requieren staging y configuración autorizados.
- HCU y Atlas no son modelos causales validados ni un gemelo territorial productivo.
- TPVA Fase 1 no equivale a certificación externa.
- MSR v2 incluye emisión, consulta y verificación de recibos, un esquema de idempotencia/outbox transaccional definido en la migración 0013 y preparación/pruebas de inclusión de checkpoints locales en la migración 0014. En esta revisión, la aplicación de las migraciones y la integración contra PostgreSQL aún no están verificadas. Tampoco se implementan un worker operativo de outbox, firma del checkpoint, testigos independientes verificados, anclaje RFC 3161, ML-DSA/SLH-DSA ni consenso distribuido.
- `lib/isabella/` es determinista y local; MNEMOS no es durable y la API no se ha probado con tráfico real.
- Los listados de Hugging Face son descubrimiento: no evalúan, adoptan ni licencian repositorios.
- Los patrones de terceros se implementan como módulos propios, no como productos adoptados.
- No se declaran seats empresariales, comunidad multiusuario persistente, memoria durable de IA ni agentes en producción.
- Las métricas de rendimiento y uso no se declaran sin observación real.
- La revisión visual e interactiva completa sigue pendiente.
- Las referencias privadas a Isabella, Horizon y activos no públicos se omiten de este repositorio.

Hoja de ruta y dependencias de cierre: [`docs/roadmap/module-completion-matrix-2026-11.md`](../../docs/roadmap/module-completion-matrix-2026-11.md).

## Seguridad de secretos y activos visuales

La auditoría de límites de secretos del 28 de noviembre de 2026 documenta evidencia y controles observados. La lectura de variables de Vercel no estuvo disponible; no se afirma ni una filtración confirmada ni ausencia de filtraciones.

- [Auditoría de límites de secretos y activos](../../docs/audit/2026-11-28-secret-boundary-and-assets-audit.md)
- [Workflow de escaneo histórico](../../.github/workflows/secret-scan.yml)
- [Inventario de imágenes del hub](../../docs/audit/hub-images-mapping.md)

![Diagrama accesible de límites de confianza: navegador público, rutas de servidor, gestor de secretos y servicios externos. Es un esquema conceptual, no evidencia de la configuración desplegada.](../../public/security/tamv-secret-boundaries.svg)

**Regla operativa:** no guardar valores reales en Git, `NEXT_PUBLIC_*`, documentación, capturas ni logs. Si una credencial pudo exponerse, rótala en el proveedor, revoca la anterior, actualiza consumidores y revisa actividad.

## Contribuir

Consulta [`CONTRIBUTING.md`](../../CONTRIBUTING.md) antes de abrir un pull request.

- Explica problema, reproducción y criterio de aceptación.
- Añade pruebas y reporta sólo resultados ejecutados.
- Documenta cambios de API, migraciones, variables de entorno y riesgos.
- Identifica origen, licencia y versión de materiales externos.
- No subas secretos, credenciales, datos personales ni activos sin autorización.
- No afirmes certificación, afiliación, titularidad ni cumplimiento sin evidencia.
- Mantén alineadas las versiones ES/EN cuando ambas existan.

## Investigación, contacto y seguridad

Conserva URL canónica, identificador, fecha de consulta, versión inspeccionada, licencia y estado de revisión para cada fuente. Distingue títulos localizados de textos completos revisados.

No publiques vulnerabilidades explotables, tokens, datos personales ni registros privados en issues públicos. Usa el reporte privado de GitHub si está habilitado o un canal institucional verificado. No asumas que un reporte fue recibido sin confirmación explícita.

Las descripciones, estados, integraciones, licencias y métricas deben interpretarse respecto del commit, el entorno y la evidencia concreta. Este README no sustituye contratos, licencias completas, avisos de privacidad ni una auditoría independiente.

**Proyecto impulsado con colaboración de tecnología latinoamericana TAMV ONLINE NETWORK. Orgullosamente Realmontenses.**


> **Ubicación reorganizada.** Este archivo conserva la referencia técnica detallada que antes ocupaba el `README.md` raíz. Para inicio rápido, navegación canónica y políticas de autoridad documental, consulta [`README.md`](../../README.md) y [`docs/README.md`](../README.md). Los estados y las métricas deben contrastarse con el commit auditado y sus pruebas; los documentos fechados son snapshots históricos.
