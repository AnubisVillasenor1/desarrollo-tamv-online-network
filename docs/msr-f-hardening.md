# MSR-F v2 — hardening, carriles y runtime PostgreSQL

## Alcance implementado en el repositorio

Se preservó el historial: las migraciones 0029 y 0030 ya estaban asignadas a otras funciones. MSR-F se amplía de forma aditiva mediante 0032 y las sucesoras 0035–0038:

| Migración | Responsabilidad |
|---|---|
| `0032_msr_federated_quorum.sql` | F1–F7, épocas selladas, validadores Ed25519, votos, certificados, aristas y atestaciones HWM. |
| `0035_msr_v2_hwm_heads.sql` | Cabeza HWM monotónica por validador; rechaza retroceso y conflicto en la misma altura. |
| `0036_msr_v2_lane_semantics.sql` | Un certificado `strong_k1` por federación/época/padre/slot; elimina la restricción heredada slot=0. |
| `0037_msr_v2_hwm_attestation_index.sql` | Índice para buscar atestaciones por federación y época. |
| `0038_msr_v2_lane_bound_votes.sql` | Almacena el carril del voto; bloquea el doble voto en `strong_k1` y conserva candidatos distintos en `eventual_kn`. |
| `0039_msr_f_bookpi_outbox.sql` | Outbox transaccional inmutable y funciones de leasing, ack y retry con `SKIP LOCKED`. |
| `0040_bookpi_actor_scoped_ledger.sql` | Sink BookPI compatible con Isabella: cadena por actor, canonical obligatorio, SHA-256, sello SHA3-512, RLS y append-only. |
| `0041_bookpi_actor_scoped_chain_validation.sql` | Verificación de integridad por actor con predicado SQL explícito y comprobación de `app.actor_id`, incluso si el rol de conexión puede omitir RLS. |
| `0042_msr_f_bookpi_outbox_crash_recovery.sql` | Refuerza la consistencia de la concesión y pone en `dead_letter` leases expirados que ya alcanzaron el máximo de intentos, incluso si el worker murió antes de reportar el fallo. |
| `0043_bookpi_actor_chain_sequence_canonical_validation.sql` | Exige secuencia de actor continua desde 1 y comprueba que id/tipo/secuencia/hash anterior/timestamp/actor/cabecera/payload/schema/meta canónicos coincidan con las columnas persistidas. |
| `0044_msr_v2_persist_certificate_body.sql` | Conserva el cuerpo exacto firmado de los nuevos certificados, incluido el HLC; los reintentos deben coincidir con ese cuerpo y el hash persistido. |

## Runtime transaccional

`lib/msr/v2/federation-runtime.ts` conecta PostgreSQL con el verificador de firmas. Las escrituras usan transacciones SERIALIZABLE, consultas parametrizadas, límites de tiempo y rollback al fallar:

- `recordFederatedVote`: carga la membresía sellada, valida Ed25519 y persiste el voto con carril. La escritura del voto comparte el bloqueo transaccional con la certificación. En `strong_k1`, el índice único parcial bloquea el doble voto del validador y, una vez certificado un hijo, cualquier voto rival devuelve `MSR_F_STRONG_LANE_CONFLICT`; un voto contradictorio previo a la finalización devuelve `MSR_F_EQUIVOCATION`. En `eventual_kn`, los candidatos alternativos permanecen separados.
- `certifyFederatedVotes`: recupera votos del candidato **y del mismo carril**, vuelve a verificar las firmas y exige el quórum estricto configurado. Usa bloqueo asesor transaccional para serializar voto y certificación por padre/slot/carril. El primer certificado válido queda como decisión durable: un reintento vuelve a verificar el cuerpo firmado persistido, el hash canónico, la lista de firmantes y las firmas almacenadas y devuelve el mismo hash, aunque lleguen votos adicionales después. El cuerpo exacto (incluido `hlc.p`, `hlc.l` y `hlc.node`) se persiste desde la migración 0044; los certificados históricos que no tienen ese cuerpo aceptan solo una repetición cuyo hash y firmas coincidan con la envoltura recibida. Un cuerpo alternativo produce conflicto, mientras que una discrepancia en el cuerpo/hash almacenados produce estado de integridad no disponible. La arista y el outbox se comprueban/reparan idempotentemente dentro de la misma transacción.
- `recordWatermarkHead`: valida la atestación firmada, confirma que el certificado existe, registra la declaración en la tabla append-only `msr_v2_hwm_attestations` y actualiza la cabeza monotónica. La misma identidad/época/altura no puede registrar dos cabezas distintas.
- `assessFederationWatermark`: no acepta del navegador la altura local ni una época elegida. Lee la cabeza local de PostgreSQL, selecciona la última época sellada y compara contra la última atestación persistida de cada par de esa época, evitando que una sola identidad llene el límite con historial. Devuelve `watermarkClear` y `n5Required`; **no concede autoridad de firma ni una decisión de política**. El endpoint que registra atestaciones no declara que N5 esté despejado.
- `readFederationRuntimeStatus`: presenta recuentos y última época sellada. No demuestra que haya nodos remotos conectados ni que existan siete clústeres en operación.
- `enqueueBookPiOutbox`: agrega el evento de certificación/HWM en la misma transacción que la evidencia MSR-F; el payload es canónico y su digest no puede cambiarse en una repetición.
- `leaseBookPiOutbox`, `ackBookPiOutbox` y `failBookPiOutbox`: exponen leasing por worker, expiración, confirmación ligada al propietario y reintentos con estado `dead_letter` tras doce concesiones. La migración 0042 también convierte a `dead_letter` un lease que expiró en su intento 12 aunque el worker haya terminado abruptamente sin ejecutar `fail`.
- `dispatchBookPiOutboxBatch`: inserta el evento en `public.bookpi_events` con el protocolo de Isabella (`canonical` SHA-256 y `integrity = SHA3-512(secret:eventHash)`), y actualiza el outbox a `dispatched` en la misma transacción. Deduplica por `meta.source_event_id`; si la concesión expira, el insert y el ack revierten juntos.
- La integridad del sink se comprueba mediante `bookpi_validate_actor_chain(actor_id, secret)`, que filtra explícitamente por actor y exige coincidencia con `current_setting('app.actor_id', true)`. No depende únicamente de RLS, porque los roles PostgreSQL privilegiados pueden omitir esa política. La migración 0043 verifica además secuencia continua desde 1 y correspondencia entre el JSON canónico (todos los campos del evento) y la fila, no solo el digest del texto.
- BookPI usa el actor RLS `system:msr-f-federation` con cadena propia. La unicidad de secuencia queda acotada a `(actor_id, sequence)`, coherente con el aislamiento de lectura/escritura por actor.

El punto de entrada `lib/msr/v2/index.ts` exporta el runtime y sus tipos públicos.

## Endpoints

Las rutas mutables requieren sesión, mismo origen, JSON limitado, rate limit y respuestas `no-store`. La sesión controla el acceso HTTP; la autoridad del voto procede de la clave registrada en la época sellada y de la firma Ed25519 verificada. Los errores de rollback/equivocación exponen `n5Required`, `signingMustRemainBlocked` y `operatorReviewRequired`; el cliente no debe interpretar una respuesta 2xx de ingestión como autorización para firmar.

| Método y ruta | Función |
|---|---|
| `POST /api/v2/msr/federation/votes` | Registrar voto firmado con carril. |
| `POST /api/v2/msr/federation/certificates` | Certificar votos persistidos al alcanzar quórum. |
| `POST /api/v2/msr/federation/watermarks` | Registrar atestación HWM firmada. |
| `POST /api/v2/msr/federation/watermarks/assess` | Evaluar N5 contra cabeza local y atestaciones persistidas. |
| `GET /api/v2/msr/federation/status` | Estado agregado autenticado de F1–F7. |
| `POST /api/v2/msr/federation/bookpi/outbox/lease` | Reclamar eventos pendientes/expirados. |
| `POST /api/v2/msr/federation/bookpi/outbox/ack` | Confirmación de una concesión propiedad del worker. |
| `POST /api/v2/msr/federation/bookpi/outbox/fail` | Fallar y programar retry/dead-letter de una concesión. |
| `POST /api/v2/msr/federation/bookpi/outbox/dispatch` | Despachar a BookPI y confirmar en una transacción PostgreSQL. |
 
Las rutas de outbox requieren el bearer token interno `TAMV_BOOKPI_OUTBOX_TOKEN`; el despacho requiere además `BOOKPI_INTEGRITY_SECRET` (mínimo 32 caracteres). No deben exponerse al navegador ni configurarse como variables `NEXT_PUBLIC_*`.

## Semántica de los carriles y límites

- `strong_k1`: la base de datos impide dos votos de un mismo validador para el mismo padre/slot y limita a un certificado hijo por federación/época/padre/slot. Los slots distintos de cero son válidos.
- `eventual_kn`: permite que un validador conserve votos para más de un hijo, y la certificación solo consume votos del mismo carril. Esto hace persistibles ramas alternativas; **no** constituye por sí mismo un protocolo de consenso eventual ni garantiza convergencia.
- Ambos carriles usan el quórum estricto de la época actual. Dos certificados mayoritarios en ramas distintas implican firmas repetidas en la intersección de sus conjuntos de firmantes; el sistema conserva esas declaraciones, pero no convierte ese comportamiento en seguridad BFT.
- La regla de mayoría estricta no basta para afirmar tolerancia bizantina. Para un modelo BFT se deben definir y aplicar condiciones como `n >= 3f + 1` y `q >= 2f + 1`, junto con supuestos de red y validadores.
- PostgreSQL garantiza atomicidad, restricciones y bloqueos; el código verifica las firmas antes de escribir. Los constraints SQL por sí solos no prueban autenticidad criptográfica.
- El HWM de la misma base no detecta una restauración completa de esa base. La protección N5 contra restore necesita atestaciones autenticadas de pares consultadas desde un almacén no restaurable, un ancla monotónica protegida o ambos.
- El runtime no implementa gossip, descubrimiento de pares ni consenso de red entre procesos. F1–F7 son identidades federativas persistidas, no siete redes independientes demostradas.
- ML-DSA/SLH-DSA no están implementados en este runtime. La declaración de agilidad no equivale a criptografía poscuántica operativa.
- `edge/msr-f/msr_edge_log.c` implementa un WAL de host POSIX de 156 bytes con CRC-32/IEEE, hash SHA-256 encadenado, lectura/escritura completa, `fsync`, exclusión de escritor y recuperación cerrada. Las pruebas de host están conectadas a CI con compilación estricta y ASan/UBSan. No equivale a validación Zephyr, flash MCU ni pruebas físicas de pérdida de alimentación.

## Validación y gates de producción

1. Ejecutar 0032 y 0035–0038 desde una base vacía en PostgreSQL y repetir el plan para demostrar cero migraciones pendientes.
2. Probar votos fuertes concurrentes del mismo validador, votos `eventual_kn` para hijos alternativos, votos rivales posteriores a la finalización, repetición de certificación con votos adicionales, estabilidad del hash del primer certificado y rechazo de un replay con HLC diferente.
3. Probar firma inválida, época sin sellar, clave no registrada, quórum insuficiente, atestación repetida contradictoria, rollback HWM y ausencia de quórum de pares.
4. Compilar ambos diarios C con `-Wall -Wextra -Werror`; correr ASan/UBSan e inyectar cola truncada, corrupción intermedia, fallo de sync y escritor concurrente.
5. Ejecutar migraciones 0039–0043 y verificar hash/integridad BookPI, filtro explícito por actor aunque RLS se omita, secuencia sin huecos, correspondencia canonical/fila, idempotencia por `source_event_id`, rollback conjunto de append + ack y dead-letter después del máximo de leases.
6. Configurar `TAMV_BOOKPI_OUTBOX_TOKEN` y `BOOKPI_INTEGRITY_SECRET` en el gestor de secretos; probar leases simultáneos, expiración y recuperación de dead-letter con dos workers.
7. Conectar una fuente de atestaciones remotas autenticada y un ancla protegida contra restauración antes de afirmar N5 distribuido.
8. Completar typecheck, build, CI y E2E PostgreSQL sobre el commit final. La presencia de archivos y endpoints no acredita por sí sola operación en producción.

## Estado

La rama de trabajo está aislada en el PR #10. Las migraciones no se han aplicado a la base remota de producción, el PR no está fusionado y no se ha realizado un despliegue de producción. Las pruebas locales/CI y la evidencia de producción se reportan por separado.
