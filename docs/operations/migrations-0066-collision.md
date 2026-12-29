# Migraciones 0066: compatibilidad sin reescritura de historial

**Estado:** corrección de contrato y pruebas; pendiente de ejecución contra una base PostgreSQL real.

## Problema

La rama principal contiene dos archivos con el mismo prefijo numérico:

- `migrations/0066_toip_issuer_key_lifecycle.sql`
- `migrations/0066_toip_provenance_log.sql`

El contrato del migrador rechaza números repetidos salvo pares exactos documentados. Renombrar un archivo ya publicado no es una corrección segura: el ledger puede registrar el nombre y el SHA-256 históricos.

## Cambio aplicado

El contrato documenta el par exacto `0066` y mantiene estas invariantes:

1. Los nombres completos siguen siendo claves distintas en el ledger.
2. El hash SHA-256 de cada migración se verifica antes de planificar la aplicación.
3. Un tercer archivo `0066_*.sql` continúa bloqueado.
4. No se modifica el SQL de las migraciones ni se registra como aplicada ninguna migración automáticamente.

## Verificación requerida antes de producción

En un entorno de prueba con PostgreSQL:

1. Ejecutar `pnpm test` y `pnpm typecheck`.
2. Ejecutar `pnpm db:migrate:plan` con una configuración de prueba y revisar los estados `applied` y `pending`.
3. Confirmar que el ledger conserva los nombres y hashes que ya fueron aplicados.
4. Ejecutar bootstrap/replay safety en una base desechable y comprobar que repetir el plan no vuelve a ejecutar migraciones aplicadas.
5. Antes de cualquier despliegue, verificar el ledger de cada base destino mediante el procedimiento operativo autorizado. No ejecutar `--apply` en producción como prueba.

## Límite

Esta corrección elimina el rechazo por colisión de secuencia para este par conocido. **No demuestra por sí sola** que el bootstrap PostgreSQL, todos los checks de CI o la producción estén sanos. Los errores de corpus, presentación, cuarentena y pruebas generales requieren diagnóstico separado.
