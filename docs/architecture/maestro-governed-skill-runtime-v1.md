# Runtime gobernado de skills — Manual Maestro (v1)

**Estado:** implementado y probado localmente (`implemented / tested`). **Sin despliegue, sin producción, sin integraciones externas ejecutadas y sin verificación operativa** (`operationalVerification: "UNVERIFIED"`). El runtime **no concede autoridad** (`grantsAuthority: false`) y no sustituye aprobaciones humanas, credenciales, ni infraestructura.

Fuente: «Manual Maestro» de 57 páginas (23 de diciembre de 2026), Anexos A–F. El Anexo E se incorpora íntegro al catálogo canónico `config/maestro/controls.v1.json` (540 mejoras, 180 controles, 18 dominios).

## 1. Estructura del catálogo

- **18 dominios** (`D01`–`D18`) × **10 controles temáticos** (`MC-001`–`MC-180`) × **3 capas** (`P0` contrato, `P1` verificación automatizada, `P2` evidencia operativa) = **540 mejoras** (`IT-SK-001`–`IT-SK-540`).
- Cada mejora conserva su `statement` y `criterion` originales del Anexo E. La prioridad editorial del manual (`P0/P1/P2`) se conserva aparte de la capa del control; no se fuerza una equivalencia que el manual no declara.
- Los 10 dominios temáticos de cada dominio se asignan a uno de **10 perfiles de enforcement** reales implementados en `lib/maestro/runtime.ts`.

## 2. Código y comandos

| Pieza | Ruta |
|---|---|
| Catálogo canónico (540 mejoras) | `config/maestro/controls.v1.json` |
| Parser fail-closed, canonicalización segura, digest | `lib/maestro/catalog.ts` |
| Runtime: CROWN, perfiles, BookPI, pruebas exhaustivas | `lib/maestro/runtime.ts` |
| Carga validada del catálogo | `lib/maestro/catalog-loader.ts` |
| Ruta administrativa POST | `app/api/v1/maestro/verify/route.ts` |
| CLI de verificación | `scripts/check-maestro-controls.mjs` |
| Evidencia determinista | `data/maestro/control-evidence.v1.json` |
| Pruebas | `tests/maestro-governed-runtime.test.mjs` |

Comandos:

- `pnpm maestro:check` — recalcula las 540 pruebas positivas, negativas, fallos inducidos y evidencias, y compara contra `data/maestro/control-evidence.v1.json` (falla cerrado si difiere).
- `pnpm maestro:evidence` — regenera la evidencia comprometida.
- `POST /api/v1/maestro/verify` — evalúa una mejora con sesión admin (`requireFederationAdmin`), rate limit y `no-store`. Rechaza `humanApproval` y anclas de firma enviadas por el cuerpo; la identidad firmada la aporta la sesión de servidor. Solo POST (sin GET público).

## 3. Perfiles de enforcement

Cada control temático ejecuta una comprobación distinta y tiene prueba positiva, negativa y de fallo inducido:

| Perfil | Control real | Código negativo esperado | Fallo inducido esperado |
|---|---|---|---|
| `capability` | Alcances ⊆ capacidades, sin comodines ni `admin.*`, separación propuesta/aprobación | `MAESTRO_LEAST_PRIVILEGE_VIOLATION` | `MAESTRO_CROWN_REJECT` (revocación) |
| `manifest` | Manifiesto TamvSkill estricto, SemVer, campos desconocidos rechazados | `MAESTRO_MANIFEST_INVALID` | `MAESTRO_HOSTILE_JSON` |
| `integrity` | `sha256(contenido)` recalculado; `verified=true` no basta | `MAESTRO_DIGEST_MISMATCH` | `MAESTRO_FORGED_VERIFIED` |
| `signature` | Firma Ed25519 verificada con clave pública de confianza inyectada | `MAESTRO_SIGNATURE_INVALID` | `MAESTRO_SIGNATURE_MALFORMED` |
| `secret_boundary` | Patrones de secretos bloqueados sin eco en entrada, salida y BookPI | `MAESTRO_SECRET_DETECTED` | `MAESTRO_SECRET_DETECTED` |
| `budget` | Unidades, coste, timeout y cuota de operaciones acotados | `MAESTRO_BUDGET_EXCEEDED` | `MAESTRO_BUDGET_EXCEEDED` |
| `isolation` | Etiqueta de inquilino, frontera y destino permitido | `MAESTRO_BOUNDARY_VIOLATION` | `MAESTRO_ISOLATION_INVALID` |
| `determinism` | Plan canónico ordenado, digest, idempotencia y secuencia monótona | `MAESTRO_PLAN_DIGEST_MISMATCH` | `MAESTRO_SEQUENCE_OUT_OF_ORDER` |
| `resilience` | Circuit breaker, reintentos ≤ 3, deadline y `AbortSignal` | `MAESTRO_CIRCUIT_OPEN` | `MAESTRO_CIRCUIT_OPEN` |
| `evidence` | Correlación obligatoria, huella de fuentes y cadena BookPI | `MAESTRO_EVIDENCE_DIGEST_MISMATCH` | `MAESTRO_BOOKPI_TAMPERED` |

## 4. Anexo A — contratos normativos

| Contrato | Implementación verificable |
|---|---|
| **TamvSkill** | `evaluateMaestroControl` + perfil `manifest` + contrato compilado (`compileMaestroContract`): ID canónico, SemVer, dominio/federación, riesgo, `canRun` determinista, `inputSchema`/`outputSchema`, capacidades mínimas, procedencia, `reviewPolicy`, timeout y cuotas. |
| **SkillResult** | Unión cerrada `status`, `skillId === itemId`, `summary` saneado, `data` tipada en `null`/objeto, `evidence` con `id/provenance/locator/verifier/date`, `warnings`, `auditEvents` con `correlationId/eventId/timestamp/type/decision`, `requiresHumanReview`, `resultHash` vinculante y `errorCode` público estable. |
| **CROWN** | Reutiliza `evaluateCrown` (`TAMV-CROWN-V2-6F`): 6 factores (identidad firmada por servidor, autoridad por capacidad, política, evidencia, seguridad, vigencia), precedencia estricta, `REJECT`/`ESCALATE`; aprobación humana ligada al `requestHash` exacto y con marca temporal válida. |
| **BookPI** | `createMaestroBookPi`: cadena append-only SHA-256 con `prevEventHash`, `eventId`, `eventHash`, `verify()`, `readAfterWrite()`, exportación saneada y detección de alteración/secretos. |
| **HAAL / Hyper Core Turbo** | Presupuesto por contrato y runtime (`maxCalls`, `maxOperations`, `maxCostUsd`), plan determinista ordenado, idempotencia con detección de conflicto, cancelación cooperativa y circuit breaker. |

## 5. Anexo B — skills nombradas

| Skill | Estado real |
|---|---|
| Secret Boundary | Implementado como perfil `secret_boundary` y `secretFinding`; prueba adversarial en `tests/maestro-governed-runtime.test.mjs`. |
| Evidence Gate | Implementado como perfil `evidence` + verificación BookPI y digest de fuentes. |
| Readiness Scorecard | Implementado como `runMaestroVerification` (informe determinista por dominio y perfil; sin inflar estados). |
| Presentation Outline | Solo contrato y evidencia; la presentación ejecutiva existente se regenera por separado (`pnpm presentation:build`). |
| ORION | Búsqueda local de corpus en F4 (`knowledgeMemoryLookup`), con procedencia declarada y vacíos explícitos. |
| SOPHIA | Solo contrato/gates; no hay motor de síntesis extractiva verificado. |
| ARGUS | Solo contrato/gates; no hay simulador de riesgos verificado. |
| MNEMOS | Contrato BookPI en memoria; **no** hay durabilidad persistente verificada. |
| LUMEN | Gates de autorización; **no** se arroga autoridad de ejecución (`grantsAuthority: false`). |
| Nanolize | Contrato de manifiesto/evidencia; **no** certifica equivalencia automática por reducción de tokens. |

## 6. Anexo C — amenazas T01–T15

`MAESTRO_THREAT_CONTROLS` en `lib/maestro/runtime.ts` enumera las 15 amenazas y su control. Casos verificados: permiso ausente, secreto en salida, `toJSON`/getter hostil, cancelación, `verified=true` falsificado, URI fuera de frontera, evento mutable, mutación de contrato por versión, estado falso, confusión de dominios, no equivalencia automática, sin éxito verificado externo, sin durabilidad declarada, citas con procedencia y dependencias inventariadas en manifiesto.

## 7. Anexo D — procedimientos

1. **Alta:** manifiesto tipado + firma/huella + capacidad concedida + identidad de sesión + (riesgo alto) aprobación humana exacta.
2. **Ejecución:** autenticar → CROWN → `canRun`/validación estricta → presupuesto y cancelación → verificación del perfil → puerta de secretos → BookPI + `resultHash`.
3. **Incidente sensible:** bloqueo sin eco, decisión `DENY` en BookPI, correlación conservada.
4. **Rollback:** revocación de capacidad → `MAESTRO_CROWN_REJECT`; el `contractDigest` permanece ligado a la versión del catálogo.

## 8. Anexo F — límites honestos

- **Implementado/probado localmente:** catálogo de 540 mejoras, runtime determinista, 540 pruebas positivas, 540 negativas, 540 fallos inducidos, 540 evidencias y 0 fugas de secretos (`data/maestro/control-evidence.v1.json`). El suite completo del repositorio se ejecuta aparte.
- **No verificado / no ejecutado:** despliegue, producción, PostgreSQL/migraciones, CI remoto, Vercel, AKS/Kubernetes, Hugging Face Hub/CLI real, automatización de navegador real, inferencia con modelos externos, RAG durable, canales de voz/CLI externos, almacenamiento BookPI persistente y certificaciones.
- Las mejoras del manual que dependen de esas infraestructuras quedan representadas y verificadas **como controles locales de contrato, prueba y evidencia**, no como integraciones operativas.
- Este documento y el runtime no certifican que el sistema esté terminado ni afirman cumplimiento normativo.
