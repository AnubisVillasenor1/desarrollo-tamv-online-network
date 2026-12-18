# MSR v2 — evidencia verificable y gobernanza ejecutable

**Estado:** implementación parcial. La biblioteca incluye pruebas unitarias y de contrato; la revisión actual no debe considerarse aprobada hasta que CI y las pruebas de integración del commit correspondiente se ejecuten. No es producción, no es una red descentralizada y no cuenta con auditoría externa.

Este documento describe lo que el repositorio implementa hoy en
`lib/msr/v2/`, qué queda fuera y cómo se comprueba. La especificación objetivo
completa (recibos, verificador, gobernanza, testigos, consenso y PQC) se
mantiene como dirección; aquí sólo se declara lo que tiene código y prueba.

## 1. Qué se implementó

| Capacidad | Archivo | Prueba | Estado |
|---|---|---|---|
| Canonicalización JSON determinista | `lib/msr/v2/canonical.ts` | `tests/msr-v2-primitives.test.mjs` | Implementado y probado |
| Separación de dominio para digests y firmas | `lib/msr/v2/canonical.ts` | `tests/msr-v2-primitives.test.mjs` | Implementado y probado |
| Firmas Ed25519 y conjuntos de firmas | `lib/msr/v2/crypto.ts` | `tests/msr-v2-primitives.test.mjs` | Implementado y probado |
| Merkle con hojas/nodos separados | `lib/msr/v2/merkle.ts` | `tests/msr-v2-primitives.test.mjs` | Implementado y probado |
| Checkpoints firmados | `lib/msr/v2/merkle.ts` | `tests/msr-v2-receipts.test.mjs` | Implementado y probado |
| Recibos verificables `MSR-RECEIPT-V2` | `lib/msr/v2/receipts.ts` | `tests/msr-v2-receipts.test.mjs` | Implementado y probado |
| Verificador determinista | `lib/msr/v2/verifier.ts` | `tests/msr-v2-receipts.test.mjs` | Implementado y probado |
| Certificados federados, HLC y prueba Merkle federada | `lib/msr/v2/receipt.ts` | `tests/msr-v2-federated.test.mjs` y vectores Python | Implementado; suite enfocada pasa |
| Oráculo local de tokens y reservas de fork | `lib/msr/v2/token-oracle.ts`, migración 0033 | `tests/msr-v2-token-oracle.test.mjs` | Lógica probada en memoria; adaptador PostgreSQL sin ejecutar |
| Marcas de agua atestiguadas (anti-rollback) | `lib/msr/v2/watermark.ts`, tabla de 0032 | `tests/msr-v2-watermark.test.mjs` | Verificación probada; persistencia real sin ejecutar |
| Diario del borde con CRC y cadena SHA-256 | `edge/msr-f/` | Prueba de host C ejecutada con Zig 0.14.1 y `-Werror` | Host probado; Zephyr y hardware pendientes |
| Políticas versionadas y firmadas | `lib/msr/v2/policy.ts` | `tests/msr-v2-governance.test.mjs` | Implementado y probado |
| Motor de reglas determinista | `lib/msr/v2/policy.ts` | `tests/msr-v2-governance.test.mjs` | Implementado y probado |
| Máquina de estados con evidencia por transición | `lib/msr/v2/state.ts` | `tests/msr-v2-governance.test.mjs` | Implementado y probado |
| Idempotencia en un proceso | `lib/msr/v2/idempotency.ts` | `tests/msr-v2-governance.test.mjs` | Implementado y probado (single-process) |
| Errores RFC 9457 | `lib/msr/v2/errors.ts` | `tests/msr-v2-primitives.test.mjs` | Implementado y probado |
| Vectores reproducibles | `docs/specs/msr-v2-test-vectors/` | `tests/msr-v2-vectors.test.mjs` | Implementado y probado |
| Emisión HTTP con idempotencia y outbox transaccional | `app/api/v2/msr/receipts/issue/route.ts`, migración 0013 | `tests/msr-v2-transactional-contract.test.mjs` | Código presente; integración PostgreSQL pendiente |
| Registro confiable de políticas y evaluación en emisión | `lib/msr/v2/policy-registry.ts`, `migrations/0049_msr_receipts_authorized_state.sql`, `app/api/v2/msr/receipts/issue/route.ts` | `tests/msr-v2-policy-registry.test.mjs` | Implementado y probado unitariamente; sin PostgreSQL real |
| Retención auditable opt-in | `scripts/msr-retention.mjs`, `migrations/0050_msr_retention_audit.sql` | `tests/msr-retention.test.mjs` | Implementado con dry-run por defecto; sin ejecución PostgreSQL |
| Checkpoints Merkle locales y pruebas de inclusión | `lib/msr/v2/checkpoints.ts`, `app/api/v2/msr/checkpoints/` | `tests/msr-gasless-checkpoints.test.mjs` | Código y pruebas añadidos; ejecución CI pendiente |
| Verificador CLI | `scripts/msr-v2-verify.mjs` | `pnpm msr:v2:verify <bundle.json>` | Implementado |

Comandos:

```bash
pnpm msr:v2:vectors        # regenera los vectores
pnpm msr:v2:vectors:check  # falla si el vector cambió sin regenerarse
pnpm msr:v2:verify docs/specs/msr-v2-test-vectors/valid.json
```

## 2. Recibo verificable

Un recibo es un sobre firmado, exportable y sin datos personales. Declara
estado y finalidad, referencia la política y el checkpoint, y permite que un
tercero verifique digest, firmas y prueba Merkle sin consultar la base de datos
de TAMV.

```json
{
  "receipt_version": "MSR-RECEIPT-V2",
  "receipt_id": "receipt-1",
  "operation_id": "op-1",
  "tenant_reference": "tenant-opaque",
  "principal_reference": "principal-opaque",
  "operation_type": "REGISTER_RECORD",
  "request_digest": "sha256:…",
  "canonicalization": "RFC8785-JCS",
  "domain_separator": "TAMV-MSR-V2",
  "policy": {
    "policy_id": "MSR-POLICY-OPERATIONS",
    "policy_version": "2.0.0",
    "policy_digest": "sha256:…"
  },
  "state": "FINALIZED",
  "finality_level": "FINALIZED",
  "chain_id": "sha256:…",
  "event_root": "sha256:…",
  "checkpoint": {
    "checkpoint_id": "cp-1",
    "partition_id": "p1",
    "sequence_from": 1,
    "sequence_to": 3,
    "merkle_root": "sha256:…",
    "issued_at": "2026-11-30T11:59:30.000Z"
  },
  "issued_at": "2026-11-30T12:00:00.000Z",
  "expires_at": null,
  "signature_set": [
    {
      "scheme": "Ed25519",
      "key_id": "issuer-1",
      "context": "RECEIPT_SIGNATURE",
      "signature": "base64url"
    }
  ],
  "verification": {
    "receipt_digest": "sha256:…",
    "proof_url": "/api/v2/msr/proofs/evt-1",
    "checkpoint_url": "/api/v2/msr/checkpoints/cp-1",
    "public_verification": true
  }
}
```

El digest se calcula sobre el recibo sin `signature_set` ni
`verification.receipt_digest`. La firma cubre el recibo sin `signature_set` e
incluye el digest. Cambiar cualquier campo del cuerpo rompe ambos.

### Niveles de finalidad

| Nivel | Significado | No significa |
|---|---|---|
| `LOCAL_DURABLE` | Persistencia local declarada | Compromiso remoto |
| `PROVIDER_SUBMITTED` | Envío al proveedor | Ejecución confirmada |
| `PROVIDER_COMMITTED` | El proveedor confirmó | Finalidad definitiva |
| `FINALIZED` | Se cumplió la regla de finalidad | Verdad del contenido |
| `WITNESSED` | Corroboración de testigo declarada | Independencia demostrada por sí sola |
| `ANCHORED` | Referencia externa declarada | Veracidad del contenido |

Una respuesta HTTP 201/202 nunca se interpreta como compromiso ni finalidad.

## 3. Verificador determinista

`verifyReceipt(receipt, { keys, now, proof, checkpoint, policy, acceptance })`
devuelve un informe con checks ordenados y uno de estos resultados:

`VALID`, `VALID_WITH_WARNINGS`, `INVALID`, `EXPIRED`, `KEY_REVOKED`,
`CHECKPOINT_STALE`, `WITNESS_DIVERGENCE`, `CHAIN_MISMATCH`,
`POLICY_SUPERSEDED`, `UNSUPPORTED_ALGORITHM`.

Comprueba, en orden:

1. Forma y versión del recibo.
2. Canonicalización declarada.
3. Ausencia de campos y valores prohibidos (correo, teléfono, tokens, etc.).
4. Digest recalculado.
5. Conjunto de firmas, vigencia y revocación de claves.
6. `chain_id` esperado.
7. Finalidad mínima.
8. Checkpoint firmado, referencia y antigüedad.
9. Prueba Merkle recalculada contra checkpoint y `event_root`.
10. Política referenciada: digest, estado, vigencia y firma.
11. Testigos declarados y requisito de testigo.
12. Anclaje externo declarado y requisito de anclaje.
13. Caducidad del recibo.

Límites:

- Las attestaciones de testigos se comprueban por forma y resultado declarado;
  no se verifica una firma externa del testigo.
- El anclaje externo se comprueba por forma y digest declarado; no se consulta
  el servicio de sellado.
- `now` forma parte de la entrada. Dos verificadores con el mismo `now`
  obtienen el mismo informe.

## 4. Gobernanza ejecutable

Una política tiene `policy_id`, `version`, `status`, `decision_class`, `scope`,
`requires`, `default_action`, `rules`, `content_digest` y `signature_set`.

El motor:

- valida digest y firma;
- exige estado `ACTIVE` y ventana de vigencia;
- aplica sólo políticas cuyo `scope` cubre tenant y tipo de operación;
- evalúa reglas ordenadas por prioridad y `rule_id`;
- agrega las acciones coincidentes con precedencia conservadora
  (`DENY` > `ESCALATE_GOVERNANCE` > `REQUIRE_COMPENSATION` >
  `BLOCK_AUTOMATIC_RETRY` > `REQUIRE_HUMAN_APPROVAL` >
  `REQUIRE_ADDITIONAL_SIGNATURE` > `REQUIRE_MANUAL_REVIEW` > `ALLOW`);
- eleva a `REQUIRE_HUMAN_APPROVAL` toda decisión D2/D3;
- rechaza autoaprobación (`proposed_by` presente en `approved_by`);
- exige segundo aprobador y quórum cuando la política lo declara;
- exige expiración, ventana máxima y doble control en emergencias.

El DSL de condiciones no evalúa código: sólo `all`, `any`, `not` y
comparaciones `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `exists`,
`contains` sobre rutas como `operation.risk_score`.

## 5. Máquina de estados

```text
RECEIVED -> VALIDATING -> AUTHORIZED -> PERSISTED -> SUBMITTED
  -> PROVIDER_PENDING -> COMMITTED -> FINALIZED -> WITNESSED -> ANCHORED
```

Estados alternativos: `REJECTED`, `RETRY_WAIT`, `MANUAL_REVIEW`,
`CANCEL_REQUESTED`, `CANCELLED`, `COMPENSATION_REQUIRED`, `INTEGRITY_HOLD`.

Reglas aplicadas:

- `RECONCILING -> COMMITTED` exige evidencia.
- `COMMITTED -> FINALIZED` exige evidencia.
- `FINALIZED -> WITNESSED` exige una referencia `witness:<id>`.
- `WITNESSED -> ANCHORED` exige una referencia `anchor:<id>`.
- Cada transición encadena `previous_event_digest` y su propio `event_digest`.
- Una transición ilegal lanza un problema, no se corrige en silencio.

## 6. Idempotencia

`IdempotencyRegistry` implementa:

- misma clave y mismo digest → `replay` con el valor original;
- misma clave y digest distinto → `conflict` sin sobrescribir;
- clave nueva → `created`.

**Límite:** la garantía es de un solo proceso. La garantía institucional exige
una restricción en base de datos:

```sql
UNIQUE (tenant_id, principal_id, idempotency_scope, idempotency_key)
```

Sin esa restricción, dos procesos pueden crear dos operaciones válidas a la vez.
En la capa HTTP transaccional, `migrations/0013_msr_v2_transactional.sql` define esa clave única y un outbox vinculado al recibo; la ruta de emisión escribe idempotencia, recibo, outbox y respuesta cacheada dentro de una transacción. `lib/msr/v2/idempotency.ts` sigue siendo un helper en memoria y no debe confundirse con esa ruta persistente. Estas garantías requieren que la migración esté aplicada y validada en PostgreSQL: la existencia del SQL no demuestra un despliegue ni concurrencia real.

## 6.1 API transaccional y checkpoints locales

La capa HTTP actualmente incluye emisión autenticada de recibos, lectura del recibo por su propietario, verificación criptográfica autocontenida y preparación de checkpoints locales (`POST/GET /api/v2/msr/checkpoints`) con pruebas de inclusión (`GET /api/v2/msr/checkpoints/:id/proof`). Las migraciones `0013_msr_v2_transactional.sql` y `0015_msr_gasless_checkpoints.sql` declaran el esquema correspondiente.

Los checkpoints usan SHA-256 y Merkle con separación de dominio; `PREPARED` significa persistencia local y **no** implica envío de transacción, finalidad EVM, testigo independiente ni firma del checkpoint. La prueba de inclusión se valida contra el recibo persistido y sus metadatos de árbol. La revisión de rendimiento reemplaza actualizaciones secuenciales por recibo con una actualización SQL por conjunto. Todo ello debe verificarse en CI y contra PostgreSQL de staging antes de declararlo probado en integración o producción.

No hay aún un worker de outbox que complete de forma duradera entregas externas, reconciliación de operaciones de proveedor, testigos independientes con firmas verificadas, anclaje RFC 3161 ni consenso distribuido.

## 7. Errores RFC 9457

Los errores usan `application/problem+json` con `type`, `title`, `status`,
`detail`, `instance` y `code`. No incluyen stack traces, cuerpos del proveedor
ni credenciales. Códigos implementados: `IDEMPOTENCY_CONFLICT`,
`PROOF_INVALID`, `CHAIN_MISMATCH`, `KEY_REVOKED`, `POLICY_REJECTED`,
`MANUAL_REVIEW_REQUIRED`, `INTEGRITY_HOLD`, `WITNESS_DIVERGENCE`,
`CHECKPOINT_STALE`, `RECEIPT_INVALID`, `SIGNATURE_SET_INVALID`,
`POLICY_SUPERSEDED`, `GOVERNANCE_QUORUM_NOT_MET`, `EMERGENCY_EXPIRED`,
`TENANT_ISOLATION_VIOLATION`, `PROVIDER_REFERENCE_UNKNOWN`, entre otros.

## 8. MSR-F v2 federado (incremento integrado)

`lib/msr/v2/receipt.ts` añade verificación offline de certificados Ed25519 con quórum de mayoría estricta, validación de miembros/época/algoritmos, prueba Merkle y HLC; se exporta desde `lib/msr/v2/index.ts`. Los siete vectores de referencia y las pruebas ejecutables están en `tests/msr/v2/conformance/` y `tests/msr-v2-federated.test.mjs`.

La migración aditiva `migrations/0032_msr_federated_quorum.sql` define federaciones, épocas sellables, validadores, votos bloqueados, certificados, aristas, nonces y atestaciones de marca de agua. No se ejecutó contra PostgreSQL. Este incremento no añade transporte entre nodos, firma/votación, autoridad para configurar épocas, almacenamiento externo anti-rollback ni un servicio de consenso. Un certificado verificado offline no acredita que el estado local esté actualizado ni que haya una red de validadores operativa.

## 9. Lo que no está implementado

- Integración PostgreSQL de la migración federada `0032` y pruebas de concurrencia sobre la base real.
- Outbox/inbox federado, worker, conciliación entre nodos y recuperación de ACK perdido.
- API federada de propuesta/votación/commit: los endpoints de recibos y checkpoints existentes no implementan esta red.
- Testigos independientes con firma, dominios de fallo y divergencia real.
- Anclaje externo RFC 3161 y verificación del servicio.
- ML-DSA, SLH-DSA y firmas híbridas reales.
- Consenso distribuido, validadores y red multioperador.
- SBOM, procedencia SLSA, despliegue firmado y auditoría independiente.
- Restauración de backup probada, alertas probadas y staging acreditado.

Ninguna de estas ausencias se compensa con documentación: quedan como gates
abiertos.

## 10. Gates de salida

| Gate | Criterio | Estado |
|---|---|---|
| G0 | Contrato, estados y amenazas aprobados | Parcial: contrato y estados en código; modelo de amenazas pendiente |
| G1 | Idempotencia durable y recuperación | No: sólo single-process |
| G2 | Evidencia criptográfica válida | Parcial: Ed25519, Merkle y vectores; sin PQC ni testigos |
| G3 | Privacidad y seguridad revisadas | Parcial: escaneo heurístico; sin revisión independiente |
| G4 | Recuperación probada | No |
| G5 | Testigos independientes | No |
| G6 | Consenso justificado | No |
| G7 | Producción controlada | No |
| G8 | Soberanía institucional | No |

## 11. Referencias

- RFC 8785 — JSON Canonicalization Scheme.
- RFC 9457 — Problem Details for HTTP APIs.
- RFC 3161 — Time-Stamp Protocol (no implementado).
- NIST FIPS 204 / FIPS 205 (no implementados en este repositorio).
- Código: `lib/msr/v2/`, `scripts/msr-v2-*.mjs`, `tests/msr-v2-*.test.mjs`.
