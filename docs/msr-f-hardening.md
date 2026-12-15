# MSR-F v2 — hardening y runtime consolidado

## Alcance implementado

Se conservó el historial de migraciones: los números históricos 0029 y 0030 ya estaban ocupados. La ampliación usa 0035 (cabezas HWM) y 0036 (semántica de carriles). La migración 0032 ya define épocas, validadores, votos, certificados, aristas y atestaciones.

El runtime de `lib/msr/v2/federation-runtime.ts` conecta ese esquema con PostgreSQL mediante transacciones SERIALIZABLE, consultas parametrizadas y comprobación criptográfica en aplicación:

- `recordFederatedVote`: exige época sellada, validador registrado, Ed25519 permitido y firma válida del cuerpo canónico. La clave primaria bloquea un segundo hijo del mismo validador para la misma federación/época/padre/slot. Un voto contradictorio produce `MSR_F_EQUIVOCATION`.
- `certifyFederatedVotes`: recupera votos persistidos y revalida las firmas del cuerpo canónico incluso en reintentos. Solo emite el certificado después de verificar el quórum de la membresía sellada; certificado y arista se escriben dentro de la misma transacción.
- `recordWatermarkHead`: comprueba la firma de atestación y la existencia del certificado apuntado; deriva el `state_hash` del cuerpo firmado, aplica monotonicidad y rechaza retroceso o conflicto en igual altura.
- `assessFederationWatermark`: verifica atestaciones de pares contra una época sellada y devuelve `signingAllowed`, `n5Required` y el veredicto `OK`, `ROLLBACK_DETECTED`, `EQUIVOCATION_DETECTED`, `NO_QUORUM_EVIDENCE` o `INVALID_MEMBERSHIP`.
- `readFederationRuntimeStatus`: agrega recuentos por federación y última época sellada; no demuestra disponibilidad de nodos externos.

## Endpoints

Las escrituras requieren sesión autenticada, mismo origen, JSON acotado, rate limit y respuestas `no-store`. La sesión protege la superficie HTTP; la autoridad de validador procede de la firma Ed25519.

| Método y ruta | Función |
|---|---|
| `POST /api/v2/msr/federation/votes` | Registrar un voto firmado. |
| `POST /api/v2/msr/federation/certificates` | Certificar votos persistidos al alcanzar quórum. |
| `POST /api/v2/msr/federation/watermarks` | Registrar una cabeza HWM atestiguada. |
| `POST /api/v2/msr/federation/watermarks/assess` | Comparar cabeza local con atestaciones de pares y determinar N5. |
| `GET /api/v2/msr/federation/status` | Estado agregado autenticado de F1–F7. |

## Semántica y límites de confianza

- `strong_k1`: una sola cabeza certificada por `(federación, época, padre, slot)`; los slots no están limitados a cero.
- `eventual_kn`: el esquema permite certificados alternativos; con la regla de mayoría estricta del verificador y el bloqueo por validador, dos quórums contradictorios no pueden formarse bajo la misma membresía sin evidencia de equívoco. La tolerancia a ramas requiere una especificación adicional de quórum eventual antes de afirmarla como propiedad operacional.
- PostgreSQL aporta atomicidad, restricciones únicas y bloqueos. No demuestra firmas por sí solo; el runtime verifica Ed25519 antes de escribir.
- La membresía BFT no queda garantizada por mayoría simple: si el modelo incluye validadores bizantinos, deben fijarse las condiciones `n >= 3f + 1` y `q >= 2f + 1` en la política de época.
- ML-DSA/SLH-DSA no están operativos. La agilidad declarada no equivale a criptografía poscuántica implementada.
- La cabeza HWM de la misma base no detecta por sí sola una restauración completa de esa base. N5 fuerte requiere comparar con atestaciones autenticadas de pares o un anclaje monotónico fuera del almacén restaurable.
- El runtime no implementa gossip ni consenso distribuido en red. F1–F7 son identidades federativas persistidas y políticas de carril, no siete clústeres independientes demostrados.
- El WAL C de borde es POSIX/host-oriented. Flash, cortes de alimentación y wear leveling requieren validación por MCU antes de certificar durabilidad de hardware.

## Validación requerida antes de producción

1. Ejecutar migraciones 0032, 0035 y 0036 en PostgreSQL desechable y validar replay/idempotencia.
2. Probar concurrencia con votos dobles, dos hijos `strong_k1` simultáneos, ramas `eventual_kn` y reintentos idempotentes.
3. Ejecutar pruebas de firma inválida, época no sellada, quórum insuficiente, retroceso HWM y atestación contradictoria.
4. Compilar WAL con `-Wall -Wextra -Werror`, ASan y UBSan e inyectar corrupción, truncamiento y power loss.
5. Conectar un almacén HWM remoto/aislado y una capa de gossip autenticado antes de declarar N5 distribuido.
6. Completar CI, typecheck, build y pruebas E2E contra PostgreSQL real. La presencia de rutas y archivos no equivale a validación de producción.
