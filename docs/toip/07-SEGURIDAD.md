# 07 · Seguridad y límites

## Amenazas
| Amenaza | Efecto | Control en el prototipo | Pendiente para producción |
| --- | --- | --- | --- |
| Modificar el contenido | Hash distinto | SHA-256, SHA-512 y longitud | — |
| Modificar metadatos de un registro | Firma inválida | Firma sobre payload canónico | — |
| Suplantar a un emisor | Registro rechazado | Clave registrada y nombre ligado a clave | Acreditación y verificación de identidad |
| Reemplazar un antecedente | Hash del antecedente distinto | `record_hash` del padre en el derivado | — |
| Derivado que reclama autoridad | Rechazo | PNSAO en admisión y en verificación | — |
| Reescribir el log | Cadena rota o raíz distinta | Cadena de hashes, Merkle, triggers, `integrity()` | Anclaje externo, réplicas, auditores |
| Operador que oculta registros | No detectable solo con el log | Puntos de control firmados | Anclaje y monitores independientes |
| Robo de clave | Firmas legítimas falsas | — | Rotación, revocación, HSM, sello de tiempo de tercero |
| Registro previo de un texto ajeno | Origen disputado | Estado CONTESTED_ORIGIN | Proceso de disputa y acreditación |
| Ataque de resubmisión | Duplicado | `record_id` único | — |
| Denegación de servicio | Saturación | Límite de cuerpo de 5 MB | Límites de tasa, autenticación |
| Juicio semántico erróneo | Falsa conclusión | Línea base conservadora; nunca certifica verdad | Revisión humana de juicios probabilísticos |
| Fuga por contenido almacenado | Privacidad | El contenido es opcional | Cifrado, retención y borrado |

## Límites que no se pueden eliminar
- Una firma prueba control de una clave, no veracidad ni identidad civil.
- Ningún protocolo impide copiar un texto o quitar sus metadatos fuera del ecosistema.
- La fidelidad semántica no es decidible de forma determinista en general.
- El orden de registro no prueba autoría.

## Criptografía
Ed25519 para firmas, SHA-256 y SHA-512 para huellas. SHA-512 no es una firma; Ed25519 usa SHA-512 internamente. No se implementó ninguna primitiva propia: se usa la biblioteca `cryptography`. El perfil poscuántico (ML-DSA, FIPS 204) queda propuesto para la versión 0.3 mediante `security/pqc-bridge`.

## Requisitos para producción
Autenticación y autorización de la API; TLS; claves del operador en KMS o HSM; rotación y revocación; anclaje externo y sello de tiempo de un tercero; auditoría independiente del código; revisión legal de licencia y protección de datos.
