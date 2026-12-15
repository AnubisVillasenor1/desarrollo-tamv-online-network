# MSR-F v2 — hardening e runtime consolidado

## Alcance implementado

Se conservó el historial de migraciones: los números históricos 0029 y 0030 ya estaban ocupados. La ampliación usa 0035 (cabezas HWM) y 0036 (semántica de carriles). La migración 0032 ya definía épocas, validadores, votos, certificados, aristas y atestaciones.

El runtime incorporado en `lib/msr/v2/federation-runtime.ts` conecta ese esquema con PostgreSQL mediante transacciones SERIALIZABLE, consultas parametrizadas y comprobación criptográfica en aplicación:

- `recordFederatedVote`: exige época sellada, validador registrado, Ed25519 permitido y firma válida del cuerpo canónico. La clave primaria del voto bloquea un segundo hijo del mismo validador para la misma federación/época/padre/slot. Un voto contradictorio produce `MSR_F_EQUIVOCATION`.
- `certifyFederatedVotes`: recupera votos persistidos, verifica el quórum estricto de la membresía sellada, usa bloqueo asesor por carril/padre/slot y escribe certificado y arista dentro de la misma transacción.
- `recordWatermarkHead`: comprueba la firma de atestación y la existencia del certificado apuntado; deriva el `state_hash` del cuerpo firmado (no acepta un hash arbitrario del cliente), aplica monotonicidad y rechaza retroceso o conflicto en igual altura con códigos N5.
- `readFederationRuntimeStatus`: agrega recuentos por federación y última época sellada. La respuesta no se debe interpretar como prueba de disponibilidad de nodos externos.

## Endpoints

Todos los endpoints de escritura requieren sesión autenticada, mismo origen, JSON acotado, rate limit y respuestas `no-store`. La sesión protege la superficie HTTP; **la autoridad del validador procede de la firma Ed25519**, no de un ID enviado por el navegador.

| Método y ruta | Función |
|---|---|
| `POST /api/v2/msr/federation/votes` | Registrar un voto firmado. |
| `POST /api/v2/msr/federation/certificates` | Certificar el conjunto de votos persistidos al alcanzar quórum. |
| `POST /api/v2/msr/federation/watermarks` | Registrar una cabeza HWM atestiguada. |
| `GET /api/v2/msr/federation/status` | Estado agregado autenticado de F1–F7. |

## Semántica y límites de confianza

- `strong_k1`: una sola cabeza certificada por `(federación, época, padre, slot)`; un slot distinto es válido.
- `eventual_kn`: conserva la posibilidad de certificados alternativos; el índice de la arista sigue impidiendo reutilizar el mismo hash de hijo con otra arista.
- PostgreSQL aporta atomicidad, restricciones únicas y bloqueos. No demuestra firmas por sí solo; el runtime verifica Ed25519 antes de escribir.
- Las firmas ML-DSA/SLH-DSA no están operativas. La agilidad declarada no equivale a implementación poscuántica.
- La cabeza HWM en la misma base no basta para detectar la restauración completa de esa misma base. N5 fuerte requiere comparar contra quorum autenticado o anclaje monotónico fuera del almacén restaurable.
- El runtime no implementa gossip, descubrimiento de pares ni consenso distribuido en red. F1–F7 en este corte son identidades federativas persistidas y políticas de carril, no siete clústeres independientes demostrados.
- El WAL C de borde es POSIX/host-oriented. El comportamiento de flash, cortes de alimentación y wear leveling debe verificarse en cada MCU antes de certificar durabilidad de hardware.

## Validación requerida antes de producción

1. Ejecutar migraciones 0032, 0035 y 0036 en PostgreSQL desechable y validar replay/idempotencia.
2. Probar concurrencia con votos dobles, dos hijos strong_k1 simultáneos, certificados eventual_kn alternativos y reintentos idempotentes.
3. Ejecutar pruebas de rollback HWM, firma inválida, epoch no sellada y certificado sin votos.
4. Compilar el WAL con `-Wall -Wextra -Werror`, ASan y UBSan, e inyectar corrupción, truncamiento y power loss.
5. Conectar un almacén de HWM remoto/aislado y una capa de gossip autenticado antes de declarar N5 distribuido.
6. Completar CI, typecheck, build y pruebas E2E contra un PostgreSQL real. La creación de archivos o la presencia de endpoints no equivale a una validación de producción.
