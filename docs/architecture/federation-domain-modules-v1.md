# Módulos de dominio federado y contrato de eventos (v1)

**Estado:** implementado y probado localmente (`observed / implemented / tested`), **sin evidencia de despliegue, nodos vivos, migraciones aplicadas ni producción**. Complementa `config/federations/registry.v2.json` y `docs/architecture/federation-canonical-registry-v2.md`; no cambia el perfil operativo v2 ni declara equivalencias entre taxonomías.

## Contrato transversal: eventos federados (`FED-INTEROP-001`)

`lib/federation/events.ts` implementa `tamv-federation-event/v1`: versión de esquema, emisor del perfil F1–F7, tipo registrado, asunto, `idempotencyKey`, `sequence`, sello ISO-8601, procedencia (`sourcePath`, `sourceSha256` `sha256:<hex>`, `policyVersion`), payload canónico acotado y digests `payloadSha256`/`eventId` verificados en tiempo constante.

- `createFederationEvent`, `verifyFederationEvent` (rechaza esquema desconocido, manipulación y ventanas temporales fuera de rango).
- `replayFederationEvents` (deduplicación por `idempotencyKey`, conflicto de clave, secuencia estrictamente creciente por emisor, aislamiento de eventos corruptos en el lote).
- `adaptLegacyFederationEvent` (rechaza por defecto todo elemento sin decisión `MAPPED` registrada).
- Ruta: `GET/POST /api/v1/federation/events` (sesión/admin, rate limit, replay en memoria; no persiste ni acredita entrega).

## Módulos por federación

`lib/federation/domains.ts` expone `FEDERATION_DOMAIN_METADATA` y `evaluateFederationDomain` para los siete códigos canónicos. Todos devuelven `grantsAuthority: false` y `operationalVerification: "UNVERIFIED"`.

| Código | Handler | Capacidad local implementada | Límite explícito |
|---|---|---|---|
| F1 | `identitySovereignty` | Attestation Ed25519 local y separación de campos personales | No implementa OIDC federado ni autoridad de identidad compartida |
| F2 | `governancePolicy` | Políticas versionadas RBAC/ABAC, deny precedence, expiración y default-deny | Motor local; sin persistencia ni enforcement transversal verificado |
| F3 | `computeInfrastructure` | Validación de `allowedTasks` del registro, cupos y etiqueta de aislamiento | Sin scheduler distribuido, GPU ni cuotas en PostgreSQL verificadas |
| F4 | `knowledgeMemory` | Ejecutor `knowledge.lookup` sobre `data/isabella/corpus.json` con procedencia y resultados acotados; ruta `POST /api/v1/federation/knowledge/lookup` con token Bearer de servicio | Índice local reproducible, no RAG durable; `grantsAuthority: false` |
| F5 | `cognitiveSystems` | Preflight de consentimiento, aprobación humana, modelo y configuración del gateway | No invoca el modelo ni acredita inferencia externa (`inferenceVerified: false`) |
| F6 | `networkEconomy` | Recibo canónico idempotente de bandeja de salida | Sin mensajería entregada ni liquidación económica (`settlementVerified: false`) |
| F7 | `applicationsInteraction` | Normalización acotada, control de caracteres, consentimiento y alcances default-deny | Sin canales de voz/CLI externos integrados |

Ruta de evaluación: `GET/POST /api/v1/federation/domains` (consulta de metadatos con sesión; evaluación con rol admin y rate limit).

## Pruebas

`tests/federation-domains-events.test.mjs` cubre los siete dominios, firmas Ed25519, políticas, cupos, consultas al corpus real, preflight, recibos, normalización, integridad de eventos, replay/failure-injection y rechazo de mapeos divergentes. `tests/public-api-openapi.test.mjs` clasifica las dos nuevas rutas GET privadas.

## Configuración del ejecutor F4

`TAMV_KNOWLEDGE_EXECUTOR_URL` puede apuntar a `https://<host-verificado>/api/v1/federation/knowledge/lookup` y `TAMV_KNOWLEDGE_EXECUTOR_TOKEN` debe contener un secreto server-only de 32+ caracteres (ver `.env.example`). Sin esa configuración, el ejecutor falla cerrado.
