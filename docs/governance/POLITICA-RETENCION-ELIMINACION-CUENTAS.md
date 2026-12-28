# Política de retención y eliminación de cuentas · TAMV Online Network

Versión: 1.0.0 · Estado: propuesta técnica sujeta a aprobación del responsable del tratamiento (Edwin Oswaldo Castillo Trejo) y revisión jurídica.
Implementación: `lib/account-erasure.ts`, `migrations/0070_account_erasure.sql`, `DELETE /api/account/delete`.

## 1. Objeto

Definir qué datos de una cuenta propia se **borran físicamente**, cuáles se **anonimizan** y cuáles se
**retienen** para cumplir obligaciones de auditoría, evidencia y seguridad, cuando la persona titular ejerce
la baja desde `DELETE /api/account/delete`.

## 2. Categorías y tratamiento

| Categoría | Tablas (referencia) | Tratamiento | Motivo |
| --- | --- | --- | --- |
| Credenciales y sesiones | `session`, `account`, `verification` | Borrado físico | Sin ellos no hay acceso ni riesgo de reutilización |
| Suscripciones Web Push | `web_push_subscriptions` | Borrado físico | Endpoint y claves son datos personales del dispositivo |
| Preferencias de notificación | `notification_preferences` | Borrado físico | Preferencias personales sin valor legal |
| Identidad de la cuenta | `user` | Anonimización (nombre, correo seudónimo irreversible, imagen, rol, verificación) | Se conserva el `id` como seudónimo para no romper evidencia con retención |
| Avisos del foro dirigidos a la persona | `forum_notifications` | Retención con seudónimo | Trazabilidad de moderación ya informada al destinatario |
| Contenido de comunidad (temas, respuestas) | `forum_topics`, `forum_replies`, etc. | Retención con seudónimo | Integridad del hilo público; la autoría queda como «Cuenta eliminada» |
| Auditoría LGS, moderación, PAT, MUO, colaboración | `lgs_audit_events` y tablas con FK `RESTRICT` hacia `user` | Retención con seudónimo | Obligaciones de auditoría, seguridad y evidencia |
| Evidencia TOIP / BookPI | `toip_*`, `bookpi_*` | Retención inmutable | Append-only por diseño; ya está firmada y anclada |

## 3. Anonimización

- `user.name` → «Cuenta eliminada».
- `user.email` → `deleted+<sha256(tamv-erased-account:<userId>)[0..31]>@deleted.invalid` (seudónimo determinista, no reversible, único por cuenta).
- `user.image` → `NULL`; `user.role` → `member`; `emailVerified` → `false`.
- `user.deleted_at` y `user.erasure_requested_at` se fijan en la misma transacción.

## 4. Resolución de claves foráneas

La migración `0070_account_erasure.sql` convierte a `ON DELETE SET NULL` las FK `RESTRICT`/`NO ACTION`
hacia `public."user"(id)` que son **anulables y de una sola columna**. Las FK `RESTRICT` sobre columnas
`NOT NULL` de auditoría se conservan a propósito: el borrado es lógico y seudonimizado, no físico.

## 5. Activación

La baja real permanece desactivada por defecto. Se habilita cuando:

1. este documento es aprobado por el responsable del tratamiento con revisión jurídica;
2. la migración `0070` está aplicada y verificada contra el catálogo real de PostgreSQL;
3. existe prueba e2e en staging con restauración;
4. el entorno define `TAMV_ACCOUNT_ERASURE_ENABLED=true`.

Sin la variable, `DELETE /api/account/delete` responde `409` con los bloqueos exactos y no borra nada.

## 6. Plazos y trazabilidad

- La baja se ejecuta en la misma petición autenticada y transacción.
- Cada baja registra `account_erasure_log` (sin PII: `user_id` seudónimo, versión de política, resultado).
- No sustituye a copias de seguridad: las copias se rotan según la política de respaldo del operador.
