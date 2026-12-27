# TAMV Isabella Native ML — Master Integration v1.0

**Estado:** documentación incorporada a esta rama. Los componentes de código existentes se identifican por separado de los contratos y los gates pendientes. No implica que las migraciones estén aplicadas ni que el despliegue de producción esté habilitado.

## Propósito y límites

Consolidar en el repositorio principal TAMV Online Network el contrato de Isabella Native ML, procedencia TPG, gobierno MLOps, BookPI, memoria, federación y operación. Esta especificación complementa los módulos existentes; no crea una segunda implementación de CROWN, BookPI ni del registro MLOps.

Regla de estado: **SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DEPLOYED ≠ PRODUCTION**. Ningún artefacto se promociona por documentación, por un hash aislado o por una prueba estática.

## Inventario de implementación existente

- Runtime supervisado: `lib/isabella/native-ml.ts`; clasificación binaria por regresión logística normalizada, métricas de holdout y hashes de dataset/artefacto.
- API de entrenamiento, revisión e inferencia: `app/api/v1/isabella/ml/{train,predict}` y `app/api/v1/isabella/ml/models/[id]/approve`.
- MLOps gobernado: `lib/isabella/mlops-*`, `migrations/0055_isabella_mlops_governance.sql`, `migrations/0056_isabella_ml_native_artifact_link.sql`, y rutas `app/api/v1/isabella/ml`.
- Persistencia y esquema: `lib/db/schema/isabella-ml.ts`; BookPI tiene adaptadores y stores dedicados.
- Ingesta TPG/BookPI en Python: `isabella-foundation-core/canon/tpg_bookpi_ingestor.py`.
- Contrato de procedencia existente: `docs/architecture/provenance-record.schema.json`. El esquema TPG de este incremento es un manifiesto de dataset distinto, no un reemplazo de ese registro.

La documentación de runtime existente declara expresamente que el motor supervisado no genera texto ni sustituye el proveedor generativo del chat. No se debe afirmar que Isabella se reentrenó con conversaciones de usuarios.

## Arquitectura lógica y límites de responsabilidad

1. **Transporte/API:** autenticación, límites de tamaño, rate limit, validación y respuestas explícitas.
2. **CROWN/política:** autorización contextual, decisión de permitir/denegar, revisión humana y separación de privilegios.
3. **AEGIS/seguridad:** validación de límites, controles de seguridad y rechazo ante configuración incompleta.
4. **Orquestación Isabella:** coordina tareas; no concede consentimiento ni eleva por sí misma el estado de un modelo.
5. **Native ML:** entrenamiento tabular acotado, predicción, evaluación, explicación, calibración y monitorización cuando estén implementadas.
6. **Memoria/conocimiento:** recuperación con ACL, propósito, retención y procedencia.
7. **BookPI:** recibos verificables de acciones críticas; un hash local no equivale a un ledger distribuido.
8. **MLOps:** registro, AIBOM, evaluación, drift, quorum, promoción y rollback.
9. **Persistencia/operación:** PostgreSQL, migraciones verificadas, métricas, alertas, copias de seguridad y recuperación probada.

## Identificadores canónicos F1–F7

- **F1:** identidad y acceso.
- **F2:** política y gobernanza.
- **F3:** cómputo y seguridad.
- **F4:** conocimiento y memoria.
- **F5:** Isabella y cognición.
- **F6:** economía y red.
- **F7:** aplicaciones y evidencia.

Los nombres descriptivos son funciones lógicas. No reutilizar los IDs F1–F7 para una segunda taxonomía incompatible. Una firma de un nodo no demuestra por sí sola la salud del nodo ni un quorum válido; las claves privadas deben permanecer en el dominio que firma.

## Contrato de Native ML

Capacidades objetivo: `fit`, `predict`, `explain`, `evaluate`, `monitor`, `register_model`, `rollback`. Cada operación debe validar identidad, política, datos, procedencia, versión y estado del artefacto. No aceptar modelos no aprobados para inferencia de producción.

El runtime actualmente documentado implementa clasificación binaria con regresión logística, validación de matrices, métricas de holdout, hash SHA-256, revisión explícita y detección elemental de drift. Esto no acredita automáticamente fairness, causalidad, robustez adversarial, calibración ni cumplimiento normativo. No anunciar como disponibles capacidades que no estén conectadas a una implementación y pruebas.

### Estados MLOps

`DRAFT → TRAINED → EVALUATED → SIGNED → STAGED → CANARY/SHADOW → APPROVED → PRODUCTION → DEPRECATED`

El estado concreto debe corresponder al enum y a las transiciones efectivamente soportadas por el código y la base de datos. Rechazar transiciones no permitidas. CANARY, PRODUCTION y rollback deben respetar las firmas F1–F7 exigidas por la política existente. Drift crítico conduce a cuarentena o denegación, nunca a promoción automática.

## Consentimiento, datos y privacidad

- No entrenar automáticamente con conversaciones, perfiles ni memoria personal.
- La autorización del token del servicio no es prueba de consentimiento.
- El gate de entrenamiento debe verificar una concesión activa, no revocada, vigente y ligada al territorio, dataset, propósito y digest exacto.
- Licencia desconocida significa derechos no verificados, no permiso implícito.
- Retención, purga, acceso por rol y aislamiento de tenant deben verificarse en la persistencia real.
- Los datos de evaluación deben estar separados del entrenamiento para reducir fuga de datos.
- Las decisiones críticas deben registrar actor, razón, digest, hora y resultado verificable.

## TAMV Provenance Genome (TPG)

El manifiesto de dataset se valida con `schemas/tpg-dataset-manifest.schema.json`. JSON Schema valida estructura; **no** verifica que exista consentimiento real, que una firma sea auténtica, que una URI sea accesible o que un digest corresponda al contenido. Esas comprobaciones requieren lógica de aplicación, claves de confianza y evidencia externa.

- Los campos de firma y clave deben presentarse juntos.
- Los digest deben comprobarse contra bytes canónicos del dataset.
- `TAMV-SOVEREIGN-OWNED` es una declaración de licencia propia y no un identificador SPDX estándar; no tratarla como tal sin un registro/licencia documentados.
- `source_uri` requiere URI absoluta; `created_at_utc` debe ser fecha-hora RFC 3339 en UTC.
- No inventar una atestación de revisión por tener metadatos completos.

## BookPI y evidencia criptográfica

- La cadena local debe verificar secuencia, hash previo, digest de payload y firma, si aplica.
- SHA-256 (32 bytes) y SHA3-512 (64 bytes) no son intercambiables. Los tamaños de campos y contratos binarios deben coincidir con el algoritmo real.
- Calcular el digest después de fijar todos los campos canónicos, incluido el destino/interfaz de ruta.
- Verificar la firma sobre el payload canónico completo, no sólo almacenar un campo de firma.
- Persistir secuencia y hash previo de manera durable; el estado sólo en RAM no resiste reinicios.
- LittleFS no equivale a almacenamiento inmutable; CRC no sustituye autenticación criptográfica.
- APIs/ACK/DTLS descritos como futuros no se consideran implementados por mencionarlos en un diseño.
- No crear criptografía propia. Usar bibliotecas auditadas y estándares vigentes: ML-KEM (FIPS 203), ML-DSA (FIPS 204) y SLH-DSA (FIPS 205), tras revisar bibliotecas y perfiles soportados.

## API de referencia

Las rutas de la API deben descubrirse y verificarse contra el código antes de documentarlas como disponibles. Contratos de referencia para futuras integraciones: health/live, health/ready, predicción, evaluación, registro/promoción/rollback de modelos, eventos y verificación BookPI, y capacidades federadas. No crear alias públicos que eludan las rutas gobernadas existentes.

## Memoria

Capas lógicas propuestas: inmediata, contextual, semántica, episódica, institucional y estratégica. Cada entrada necesita origen, propietario/ámbito, propósito, ACL, retención y posibilidad de revocación/purga. La clasificación en seis capas es un modelo lógico; no implica que existan seis almacenes separados.

## MLOps y operación

- Ejecutar migraciones mediante el procedimiento versionado del proyecto y verificar el digest aplicado.
- Separar secretos de entrenamiento, revisión, worker, firma e inferencia; nunca publicarlos en cliente.
- Requerir llaves Ed25519 protegidas, rotación/revocación documentada y validación independiente de firmas.
- Registrar AIBOM, métricas, evaluación, aprobaciones, drift, promoción y rollback.
- Usar cola durable con leases y fencing tokens; comprobar idempotencia, recuperación de trabajos y dead-letter.
- Probar backup y restore; no declarar recuperabilidad sin una prueba de restauración.
- En edge/Zephyr, validar hardware real, memoria, almacenamiento, reinicios, conectividad intermitente y compatibilidad de API antes de producción.

## CI, criterios de aceptación y release gates

1. Tests unitarios, typecheck y build de producción en CI.
2. Rechazo de manifiestos con contenido/digest/clave/firma alterados.
3. Rechazo de consentimiento ausente, vencido, revocado o con ámbito/hash no coincidente.
4. Persistencia BookPI en base de datos de prueba y verificación tras reinicio.
5. Vinculación, rotación y revocación de claves.
6. Rechazo de inferencia con modelo no aprobado, digest distinto, AIBOM inválido o quorum/heartbeat/drift insuficiente.
7. Pruebas de rollback y transiciones de estado no permitidas.
8. Prueba de aislamiento de tenant y privilegio mínimo.
9. Evidencia de CI, migraciones y deployment asociada al commit exacto.

## Despliegue

Este cambio documental/código no aplica migraciones, no configura secretos de Vercel, no prueba recursos externos y no despliega producción por sí mismo. Antes de activar el servicio, verificar en staging variables de entorno, migraciones 0014/0031/0055/0056 según el camino utilizado, permisos, gates y observabilidad. Mantener el default deny si cualquier comprobación falla.

## Referencias del repositorio

- `docs/architecture/isabella-native-ml-runtime.md`
- `docs/architecture/isabella-mlops-governance.md`
- `docs/architecture/provenance-record.schema.json`
- `lib/isabella/native-ml.ts`
- `lib/isabella/mlops-policy.ts`
- `lib/isabella/mlops-store.ts`
- `lib/db/schema/isabella-ml.ts`
- `isabella-foundation-core/canon/tpg_bookpi_ingestor.py`
