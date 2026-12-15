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

## Runtime transaccional

`lib/msr/v2/federation-runtime.ts` conecta PostgreSQL con el verificador de firmas. Las escrituras usan transacciones SERIALIZABLE, consultas parametrizadas, límites de tiempo y rollback al fallar:

- `recordFederatedVote`: carga la membresía sellada, valida Ed25519 y persiste el voto con carril. En `strong_k1`, el índice único parcial bloquea que el mismo validador firme otro hijo para el mismo padre/slot. En `eventual_kn`, cada candidato se conserva de forma separada. Los reintentos exactos son idempotentes; un intento fuerte contradictorio produce `MSR_F_EQUIVOCATION`.
- `certifyFederatedVotes`: recupera votos del candidato **y del mismo carril**, vuelve a verificar las firmas y exige el quórum estricto configurado. Usa bloqueo asesor transaccional para serializar la certificación del padre/slot/carril y escribe certificado y arista en una misma transacción.
- `recordWatermarkHead`: valida la atestación firmada, confirma que el certificado existe, registra la declaración en la tabla append-only `msr_v2_hwm_attestations` y actualiza la cabeza monotónica. La misma identidad/época/altura no puede registrar dos cabezas distintas.
- `assessFederationWatermark`: no acepta del navegador la altura local ni una época elegida. Lee la cabeza local de PostgreSQL, selecciona la última época sellada y compara contra atestaciones persistidas de esa época. Devuelve `watermarkClear` y `n5Required`; **no concede autoridad de firma ni una decisión de política**.
- `readFederationRuntimeStatus`: presenta recuentos y última época sellada. No demuestra que haya nodos remotos conectados ni que existan siete clústeres en operación.

El punto de entrada `lib/msr/v2/index.ts` exporta el runtime y sus tipos públicos.

## Endpoints

Las rutas mutables requieren sesión, mismo origen, JSON limitado, rate limit y respuestas `no-store`. La sesión controla el acceso HTTP; la autoridad del voto procede de la clave registrada en la época sellada y de la firma Ed25519 verificada.

| Método y ruta | Función |
|---|---|
| `POST /api/v2/msr/federation/votes` | Registrar voto firmado con carril. |
| `POST /api/v2/msr/federation/certificates` | Certificar votos persistidos al alcanzar quórum. |
| `POST /api/v2/msr/federation/watermarks` | Registrar atestación HWM firmada. |
| `POST /api/v2/msr/federation/watermarks/assess` | Evaluar N5 contra cabeza local y atestaciones persistidas. |
| `GET /api/v2/msr/federation/status` | Estado agregado autenticado de F1–F7. |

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
2. Probar votos fuertes concurrentes del mismo validador, votos `eventual_kn` para hijos alternativos, certificados de carril cruzado rechazados y colisiones concurrentes en certificado/arista.
3. Probar firma inválida, época sin sellar, clave no registrada, quórum insuficiente, atestación repetida contradictoria, rollback HWM y ausencia de quórum de pares.
4. Compilar ambos diarios C con `-Wall -Wextra -Werror`; correr ASan/UBSan e inyectar cola truncada, corrupción intermedia, fallo de sync y escritor concurrente.
5. Conectar una fuente de atestaciones remotas autenticada y un ancla protegida contra restauración antes de afirmar N5 distribuido.
6. Completar typecheck, build, CI y E2E PostgreSQL sobre el commit final. La presencia de archivos y endpoints no acredita por sí sola operación en producción.

## Estado

La rama de trabajo está aislada en el PR #10. Las migraciones no se han aplicado a la base remota de producción, el PR no está fusionado y no se ha realizado un despliegue de producción. Las pruebas locales/CI y la evidencia de producción se reportan por separado.
