# Isabella ML gobernado y soberano — documento público

> Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.

## 1. Estado honesto (diciembre 2026)

`ESPECIFICADO ≠ IMPLEMENTADO ≠ INTEGRADO ≠ PROBADO ≠ OPERATIVO EN PRODUCCIÓN`.

| Nivel | Qué significa aquí |
| --- | --- |
| **Especificado** | El diseño describe gobernanza, AIBOM firmado, SVP Gate, marcas de agua, drift y latidos heptafederados. |
| **Implementado en el árbol** | Existen módulos TypeScript nativos, migraciones SQL y rutas API compilables. |
| **Integrado en el árbol** | Los módulos se importan entre sí y las rutas `app/api/v2/msr/isabella/*` usan la capa de gobernanza. |
| **Probado con lógica pura** | Arnés Node y tests unitarios con dobles en memoria; sin PostgreSQL vivo en esta entrega. |
| **Probado contra PostgreSQL real** | Script entregado; **no ejecutado aquí**. Requiere `TEST_DATABASE_URL` desechable. |
| **Aplicado en base compartida/producción** | **No.** Las migraciones 0054/0055 solo se validaron por contrato estático. |
| **Operativo en producción** | **No.** No hay despliegue, auditoría externa, benchmarks reproducibles ni federación en vivo. |

### Límites explícitos

- **Entrenamiento, inferencia y fallback**: `TrainerPort`, `InferencePort` y `ExtractiveFallbackPort` son interfaces. No se entrega código de entrenamiento ni modelo entrenado; sin puertos registrados, los trabajos fallan de forma explícita y no se inventan datos.
- **AHP, federación y producción**: no se declaran operativos. `FederationCoordinator` por federación no se entregó; el estado de malla depende de latidos firmados y de las 7 federaciones registradas.
- **Post-cuántica**: no incluida; las firmas usadas son Ed25519.
- **Equivalencias taxonómicas**: no se afirman.
- **RFC 8785**: `canonicalize()` es un canonicalizador propio determinista, **no** una implementación completa de JCS/RFC 8785.
- **Mapa de fallos**: se entrega en JSON neutral (nodos/aristas). El adaptador del visor HCU queda pendiente del formato que indique el usuario; los nombres de eventos BookPI son una suposición explícita.
- **SVP en streaming**: no implementado; el SVP actual recibe el bundle completo en memoria.
- **Entregables no recibidos**: `docs/ISABELLA_ML_BLUEPRINT.md` y Sección 6 no fueron entregados y no se inventan.
- **Recibos**: append-only por trigger, pero aún sin encadenamiento `prev_receipt_hash` ni anclaje Merkle periódico (hallazgo 7).
- **Grants**: viven en variable de entorno (`ISABELLA_GRANTS_JSON`); revocar exige redeploy (hallazgo 10).
- **Drift**: sin línea base persistente el estado es `UNKNOWN` y se deniega la inferencia; no hay caducidad de medición (hallazgo 8).
- **Lease**: si vence durante un entrenamiento largo, otro worker puede reclamar el trabajo; no hay renovación de lease (hallazgo 9).
- **Evaluación para promoción**: `evaluation` no tiene aún fuente persistente; la promoción a producción queda bloqueada hasta definirla (Sección 4/5).
- **Auditoría externa**: no realizada.

## 2. Núcleo implementado

- `lib/isabella/aibom-generator.ts`: manifiestos SPDX 3.0.1 JSON-LD deterministas, Ed25519, verificación de pesos y `svp=<digest>` en el comment del `ai_AIPackage`.
- `lib/isabella/policy-evaluator.ts`: `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`, fail-closed; TTL máximo de assertion 10 min; drift acotado a `INFERENCE` y `PROMOTE_PRODUCTION`.
- `lib/isabella/static-audit.ts`: auditoría AST y de contenido; emojis compuestos (ZWJ/ZWNJ) no bloquean, invisibles/bidi sí.
- `lib/isabella/svp-gate.ts`: SVP de scratchpad + gate de bundles (safetensors, npy, GGUF, ONNX) fail-closed; omite heurísticas ELF/MZ/pickle en `.safetensors` estructurado.
- `lib/isabella/drift-detector.ts`: KS, PSI y MMD con semilla fija; señal estadística, no prueba de seguridad ni justicia.
- `lib/isabella/document-watermark.ts`: marca cifrada AES-256-GCM con firma Ed25519 y verificación de integridad.
- `lib/isabella/failure-flow-map.ts`: mapa neutral de fallos con `classifyFailure()` y prefijos por defecto.
- `lib/isabella/governance-service.ts`: `buildPolicyInput`, `decide`, `authorize`, `recordReceipt`, `reasonCodes`; el ID del recibo y `msrTransactionId` son coherentes.
- `lib/isabella/db-util.ts`, `store.ts`, `schemas.ts`, `runtime.ts`, `ports.ts`, `heartbeat.ts`: acceso SQL, validación Zod, configuración de entorno, puertos y máquina de latidos.
- `migrations/0054_isabella_mlops_governance.sql` y `migrations/0055_isabella_runtime_state.sql` + espejos Drizzle en `lib/db/schema/isabella-ml.ts` e `isabella-runtime.ts`.
- `services/isabella/worker-mlops.ts`: cola con `FOR UPDATE SKIP LOCKED`, lease, backoff, `RETRAIN`/`EVALUATE`/`ROLLBACK`; el recibo `AIBOM_REGISTER` ALLOW se registra contra el modelo nuevo dentro de la misma transacción que inserta modelo y manifiesto.
- `services/isabella/heartbeat-integration.ts`: emisor con timeout, abort y cierre limpio.
- `app/api/v2/msr/isabella/route.ts`, `aibom/route.ts`, `drift/route.ts`, `heartbeat/route.ts`: API de inferencia/estado, registro AIBOM, drift y latidos. No están cubiertas por test de ruta con Next.js levantado.

## 3. Flujo crítico de fallo criptográfico y gobernanza

```text
Solicitud
 → F1 IDENTITY: firma Ed25519, clave confiable, audiencia, TTL ≤ 10 min, nonce único
 → F2 AUTHORITY/POLICY: grant vigente, aprobación independiente, modelo no aislado, ejecución federada activa
 → F4 EVIDENCE: AIBOM (hash canónico + firma + firmante confiable + pesos == modelo) + recibo MSR de registro
 → F5 SAFETY: prompt sin inyección, evidencia SVP (svp=) en el AIBOM, drift = OK cuando aplica
 → F6 SAFETY: las 7 federaciones con latido ≤ 120 s
 → ALLOW = I×A×P×E×S
     1 → recibo firmado (ALLOW) → inferencia
     0 → recibo firmado (DENY) → breakers → operational=false → fallback local → 403
 Cualquier excepción interna → DENY, operational=false, fallback local
```

Hallazgos de la revisión del flujo:

| # | Hallazgo | Riesgo | Estado |
| --- | --- | --- | --- |
| 1 | El recibo de registro del modelo nuevo apuntaba al modelo base. | El modelo nuevo no podría pasar EVIDENCE. | Corregido en `worker-mlops.ts` (transacción modelo + manifiesto + recibo). |
| 2 | El `msrTransactionId` del override no coincidía con el recibo guardado. | Evidencia inconsistente. | Corregido con `decide`/`authorize` y `receiptId`. |
| 3 | El drift crítico bloqueaba también el reentrenamiento. | El remedio quedaba prohibido. | Corregido: drift solo aplica a `INFERENCE` y `PROMOTE_PRODUCTION`. |
| 4 | Las assertions no tenían TTL máximo. | Credencial de larga vida. | Corregido: `MAX_ASSERTION_TTL_MS = 600000` (`IDENTITY_WINDOW_TOO_LONG`). |
| 5 | Los emojis compuestos se bloqueaban como "invisibles". | Falsos positivos. | Corregido en `static-audit.ts`. |
| 6 | El SVP rechazaba safetensors válidos por heurísticas de pickle o MZ. | Falsos positivos. | Corregido en `svp-gate.ts`. |
| 7 | Los recibos no están encadenados por hash. | Un superusuario de BD podría borrar un recibo sin que se note. | Pendiente (recomendado `prev_receipt_hash` + anclaje Merkle periódico). |
| 8 | Sin línea base de drift el estado es `UNKNOWN` y se niega la inferencia; sin caducidad de medición. | Hay que ingerir una línea base antes de producción. | Pendiente (decisión de operación). |
| 9 | Si el lease vence antes de terminar un entrenamiento largo, otro worker lo reclama. | Doble ejecución. | Pendiente (lease mayor o renovación). |
| 10 | Los grants viven en variable de entorno, sin revocación inmediata. | Revocar exige redeploy. | Pendiente (mover a tabla). |
| 11 | Se exigen las 7 federaciones para cualquier inferencia. | Una federación caída detiene todo. | Decisión del diseño original; puede parametrizarse `required`. |

## 4. Heartbeat y worker

- **Heartbeat**: sobre firmado Ed25519 con `federation`, `nodeId`, `seq`, `timestamp`, `nonce` y firma sobre JSON canónico. Verificación de federación conocida, nonce ≥ 16 caracteres, ventana ±30 s y firma de 64 bytes. Anti-replay por PK `(scope, nonce)`; UPSERT de estado solo si `last_seq < seq`; la vigencia usa la hora del servidor; dos latidos simultáneos se resuelven por la PK del nonce y la condición de secuencia. `getMeshStatus` exige las 7 federaciones con latido ≤ 120 s y `operational=true`.
- **Worker**: reclama con `FOR UPDATE SKIP LOCKED`, aplica lease y backoff `min(3600, 5·2^intentos)`, pasa a `DEAD` al agotar `max_attempts`, firma una assertion por trabajo y autoriza antes de actuar. `ROLLBACK` valida origen/destino, familia, origen activo en `PRODUCTION` y destino `DEPRECATED` inactivo, y solo después ejecuta el intercambio transaccional. Un fallo de gobernanza deja recibo DENY y no muta el estado.

## 5. Entorno y evaluación

### Bootstrap local

```bash
node --experimental-strip-types scripts/isabella-ml-bootstrap.ts
```

Genera `.isabella-local/tamv-heptafederation-ml.env.local` (permisos 0600, ignorado por git) y `manifests/isabella-ml-aibom.template.json` firmado y verificado. No toca la base de datos.

Las variables coinciden con `lib/isabella/runtime.ts` y con `manifests/tamv-heptafederation-ml.env.example`:

- `TAMV_ISABELLA_FEDERATED_EXECUTION`, `DATABASE_URL`, `ISABELLA_AUDIENCE`
- `ISABELLA_GRANTS_JSON`, `ISABELLA_PROHIBITED_OPERATIONS`
- `ISABELLA_AIBOM_PRIVATE_KEY_B64`, `ISABELLA_AIBOM_PUBLIC_KEY_B64`
- `TAMV_PASS_PRIVATE_KEY_B64`, `TAMV_PASS_PUBLIC_KEY_B64`
- `MSR_V2_SIGNING_PRIVATE_KEY_B64`, `MSR_V2_SIGNING_PUBLIC_KEY_B64`
- `ISABELLA_WATERMARK_MASTER_SECRET_B64` (32 bytes), `ISABELLA_WATERMARK_PRIVATE_KEY_B64`, `ISABELLA_WATERMARK_PUBLIC_KEY_B64`
- `TAMV_F1_NODE_*` … `TAMV_F7_NODE_*` (`PRIVATE_KEY_B64`/`PUBLIC_KEY_B64`)

El worker usa `actorId=svc:f3-worker` y la clave privada de F3; el servidor solo necesita las públicas de nodo.

### Evaluación

No hay `tsx` instalado en este entorno; los scripts se ejecutan con Node y `--experimental-strip-types`:

```bash
# Lógica pura: núcleo criptográfico y gobernanza (sección 2)
node --experimental-strip-types scripts/isabella-ml-eval-core.ts

# Lógica pura: runtime, API, esquemas, latidos y parches (secciones 3 y 4)
node --experimental-strip-types scripts/isabella-ml-eval-s34.ts

# Integración PostgreSQL + worker extremo a extremo (requiere base desechable)
TEST_DATABASE_URL=postgres://user:pass@host:5432/test_db \
  node --experimental-strip-types scripts/isabella-ml-eval-db.ts

# Ejecutor conjunto: si falta TEST_DATABASE_URL marca la suite DB como OMITIDA
# y devuelve código distinto de cero (omitida ≠ aprobada)
node --experimental-strip-types scripts/isabella-ml-eval-all.ts
```

Equivalencias en `package.json`: `isabella:ml-eval:core`, `isabella:ml-eval:s34`, `isabella:ml-eval:db`, `isabella:ml-eval:total` (y sus alias `isabella:mlops:eval`, `isabella:mlops:eval:s34`, `isabella:mlops:eval:db`, `isabella:mlops:eval:total` / `isabella:mlops:eval:all`). El script `isabella:ml-eval` existente se conserva y encadena el arnés `.mjs --check` con `isabella-ml-eval-core.ts`.

La suite PostgreSQL crea un esquema temporal aleatorio con `search_path` limitado a ese esquema (nunca `public`), reubica en memoria las referencias `public.` de las migraciones canónicas sin modificar los archivos del repositorio, comprueba que nada de `isabella_*` cambió en `public`, verifica que las tablas/columnas que exige el runtime existen y se detiene si faltan. Además rechaza bases cuyo nombre no parezca de pruebas salvo `ISABELLA_EVAL_ALLOW_ANY_DB=1`. No debe apuntarse a producción.

Cobertura de la suite DB: idempotencia de 0054/0055 (aplicadas dos veces en el esquema temporal), aislamiento de `public`, esquema requerido, restricciones de modelo/hash/activo único/versión única, coherencia y append-only de recibos, RESTRICT al borrar modelo con recibos, concurrencia `SKIP LOCKED` (8 workers/8 trabajos), prioridad, reclaim de lease vencido, `DEAD` por intentos agotados, unicidad de idempotencia, nonces concurrentes (1 de 10 gana), latidos de 7 federaciones, replay, secuencia no monótona, vencimiento >120 s, sweep y recuperación, frontera 120 s/120.001 s, y `ROLLBACK` extremo a extremo con recibo ALLOW (malla sana) y DENY fail-closed con recibo DENY y estado intacto (latido perdido).

Límites de la suite DB: el recibo de registro del modelo B se inserta como fixture; no cubre el flujo `RETRAIN` completo porque requiere un `TrainerPort` real. Las rutas HTTP no se prueban con Next.js levantado.

Comandos de verificación del repositorio:

```bash
npx tsc --noEmit
node --experimental-strip-types --test tests/isabella-native-mlops.test.mjs
node --experimental-strip-types --test tests/isabella-mlops-runtime.test.mjs
node scripts/check-env-example.mjs --strict
node scripts/check-evolution-registry.mjs
node --experimental-strip-types scripts/check-federation-registry.mjs
node scripts/build-isabella-corpus.mjs --check
node scripts/check-isabella-drift.mjs
```

## 6. Posicionamiento (tabla completa)

> "No documentado" significa que no aparece en las fuentes consultadas, no que no exista. Las cifras de mercado/comunidad son las declaradas en la entrega y no fueron verificadas de forma independiente en este repositorio.

| Sistema | Categoría | Aprendizaje federado | Privacidad avanzada | Gobernanza y AIBOM firmado integrados | Madurez y adopción | Nivel |
| --- | --- | --- | --- | --- | --- | --- |
| PyTorch | Framework de deep learning | Mediante ecosistema | No documentado | No documentado | Estimado ~75% del mercado profesional en 2026 (artículo de blog) | Establecido |
| TensorFlow / TFF | Framework y FL | TFF; sin entrenamiento en dispositivos | DP | No documentado | ~15% | Establecido, en nicho legado |
| JAX | Cálculo de alto rendimiento | No documentado | No documentado | No documentado | ~8% | Nicho de investigación |
| scikit-learn | ML clásico | No | No | No documentado | Nº 1 en descargas PyPI entre 11 frameworks (28-nov-2026) | Establecido |
| Flower | Framework de FL | Sí; apto para dispositivos | PATE (FedPATE) | No documentado | ~7.2 mil estrellas; 82/100 en un comparador | Emergente consolidado |
| NVIDIA FLARE | Plataforma de FL empresarial | Sí; sin entrenamiento en dispositivos | HE, percentile privacy, DP | No documentado | Enfoque en salud, Apache 2.0; 80/100 | Emergente consolidado |
| FATE | Plataforma de FL industrial | Sí; apto para cross-device | No listado en esa comparación | No documentado | Comunidad amplia en FL | Establecido en nicho |
| PySyft | FL con privacidad | Sí; apto para dispositivos | SMC, HE | No documentado | Comunidad de investigación | Emergente |
| Isabella ML | ML gobernado y soberano | Diseñado, sin implementar | No incluida aún | Sí, núcleo del diseño | Prototipo; sin comunidad ni benchmarks | Prototipo |

Lectura: Isabella no compite en escala, adopción ni privacidad avanzada. Su aporte es tratar gobernanza, AIBOM firmado y recibos verificables como parte del núcleo. Para subir de nivel necesita FL real con privacidad diferencial, benchmarks reproducibles y una auditoría externa.
