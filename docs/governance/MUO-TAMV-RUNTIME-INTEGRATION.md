# M.U.O.-TAMV — integración de runtime

## Ruta integrada

- `GET /api/v1/governance/muo-tamv`: sesión autenticada y rol de moderación requerido; muestra únicamente estado de configuración.
- `POST /api/v1/governance/muo-tamv`: comprueba origen, rate limit, sesión y rol; valida el esquema estricto; resuelve evidencia desde BookPI bajo el actor de sesión; verifica consentimiento de política versionada; aplica F/L/P, alcance por rol y allowlist del operador; exige TIME UP y ausencia de emergencia; registra decisión y evento BookPI dentro de una única transacción PostgreSQL.
- La cabecera `Idempotency-Key` es obligatoria. Los reintentos del mismo actor con la misma clave y el mismo fingerprint de solicitud devuelven el resultado almacenado; reutilizar una clave con otro contenido devuelve HTTP 409.
- Los eventos se escriben en `bookpi_events` y `muo_tamv_decisions` dentro de la misma transacción. El registro dedicado es append-only y enlaza hashes anteriores. El endpoint devuelve 503 si la persistencia falla.
- Las decisiones ALLOW y REJECT se auditan. Una decisión ALLOW **no ejecuta** la acción solicitada: es un gate para que un adaptador explícito ejecute posteriormente la acción con sus propias comprobaciones.

## Configuración

Configurar desde el gestor de secretos de despliegue: `MUO_POLICY_VERSION`, `MUO_ADMIN_SCOPES`, `MUO_MEMBER_SCOPES`, `MUO_ACCEPTED_LICENSES`, `TIME_UP_STATUS`, `TAMV_EMERGENCY_HALT` y `BOOKPI_INTEGRITY_SECRET` (mínimo 32 caracteres). La identidad procede de Better Auth y el rol de la tabla `user`; el consentimiento se verifica en `account_policy_consents` para `policy_key=tamv-governance:<license>` y la versión exacta. El consentimiento se registra mediante `POST /api/v1/governance/muo-tamv/consent`, con la versión vigente y la licencia aceptadas explícitamente.

Antes de adjudicar, la ruta verifica íntegramente la cadena BookPI del actor con `bookpi_validate_actor_chain`. La evidencia se resuelve únicamente contra eventos BookPI visibles para el actor autenticado (`actor_id = human:<userId>`). Referencias ausentes o ajenas a ese actor causan REJECT. En Modo Isla no se permite publicar.

## Migración

Aplicar `0045_muo_tamv_runtime.sql` con el procedimiento habitual de migraciones y un backup probado. No ejecutar la ruta en producción antes de aplicar la migración y configurar la clave de integridad. La tabla no es un sustituto de copias de seguridad, testigos externos ni anclaje WORM.

## Límites explícitos

Este commit integra adjudicación y auditoría transaccional. No integra liquidación real 75/25, publicación externa, entrenamiento de modelos, sincronización offline ni despliegue automático; esas acciones requieren adaptadores registrados, permisos específicos y sus propias pruebas de extremo a extremo.
