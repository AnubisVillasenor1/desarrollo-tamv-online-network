# TOIP 0.3 — compuertas de cierre y evidencia

**Estado general:** en desarrollo; no aprobado para producción.  
**Regla de promoción:** `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION`.  
**Línea base TAMV:** permanece en 77 % hasta una reevaluación global con la misma rúbrica.

## Matriz de compuertas

| Compuerta | Estado verificable en esta rama | Evidencia necesaria para cerrarla |
|---|---|---|
| Pruebas unitarias TOIP | Se añadieron pruebas para firma, sustitución de clave, digest, contenido manipulado, genealogía y referencias semánticas. Ejecución todavía no acreditada en esta revisión. | CI verde para el SHA exacto de la rama; conservar logs y resumen de ejecución. |
| Typecheck y build | No acreditados; el último estado consultado de CI estaba en cola. | Jobs de typecheck y build de producción completados con conclusión `success`. |
| Rechazo de contenido/firma/clave/genealogía manipulados | Se incorporó validación de firma del envelope en cada registro de la genealogía y pruebas negativas. | Ejecución de pruebas y revisión de casos límite; demostrar rechazo en CI. |
| Persistencia BookPI/PostgreSQL | Existe adaptador PostgreSQL de BookPI en el proyecto. Se añadió una prueba de integración TOIP→BookPI protegida por `TAMV_TOIP_BOOKPI_INTEGRATION=1` y `DATABASE_URL`; comprueba que una firma inválida no escribe, que el registro válido se puede resolver tras persistir y que un conflicto de ID no reemplaza el registro. No demuestra persistencia real hasta ejecutarse contra una base desechable de pruebas con la migración `migrations/0065_bookpi_evidence_registry.sql` aplicada. | Ejecutar contra DB de pruebas aislada; verificar escritura, lectura posterior, conflicto de ID y ausencia de escritura cuando la firma/contenido no validan. No usar producción como fixture. |
| Identidad del emisor y ciclo de vida de claves | Parcial: se añadieron migración `0066_toip_issuer_key_lifecycle.sql`, registro PostgreSQL con operaciones de alta/rotación/revocación y verificación F1 inyectada obligatoria. Pruebas unitarias añadidas para rechazo de autorización, fallo del verificador y huella incorrecta. No se ha ejecutado CI ni PostgreSQL; la autoridad F1 real no está conectada. | Conectar el verificador autoritativo F1, probar migración y concurrencia en DB aislada, validar rotación/revocación y validez histórica, y ejecutar pruebas en CI. Nunca aceptar una clave por autodeclaración. |
| Anclaje de compromisos en MSR | No implementado ni verificado. La raíz Merkle local no equivale a un recibo MSR. | Adaptador contra contrato real de MSR, transacción/outbox durable, receipt verificable, prueba de reintento/idempotencia y lectura de prueba del anclaje. |
| Evaluación semántica independiente | Parcial en el contrato, no independiente todavía. TOIP almacena un estado semántico declarado y referencias; no prueba que el emisor sea independiente ni que la evaluación sea correcta. | Evaluación firmada por un evaluador distinto del emisor, referencias verificables a fuente y salida, comparación explícita de contenido conservado/modificado/omitido/contradicho y revisión humana cuando el resultado sea indeterminado. |
| Revisión de seguridad y jurídica | Pendiente. | Revisión de amenazas, límites de payload, manejo de claves/secretos, abuso de API, dependencias, titularidad de código y contribuciones, licencias previas y aprobación jurídica documentada. |

## Controles añadidos en la rama

- El endpoint `POST /api/v1/toip/verify` consume el cuerpo con `readLimitedText` antes de parsear JSON; el límite se aplica al cuerpo completo, no solamente al campo `content`.
- La genealogía valida el envelope criptográfico de cada registro, además de comprobar padres, digests y ciclos.
- Una evaluación semántica distinta de `not_assessed` requiere evaluador y al menos una referencia de evidencia.
- El registro de claves falla cerrada si el verificador F1 rechaza la autorización o lanza error; el callback debe conectarse a la autoridad F1 real antes de uso operativo.
- La migración `0066_toip_issuer_key_lifecycle.sql` crea historial de claves y un índice único para una sola clave activa por emisor. No se debe aplicar en producción sin plan de migración aprobado.
- La prueba PostgreSQL de integración se omite por defecto. Un test omitido no cuenta como prueba superada. Los casos cubren rechazo antes de escritura, lectura posterior y conflicto de ID, pero aún requieren ejecución real contra PostgreSQL aislado.
- El puente BookPI usa el registro existente y su adaptador de persistencia configurado; el puente por sí mismo no demuestra que el adaptador utilizado sea durable.

## Uso del PDF de servicios de desarrollo e integración

El documento de referencia describe categorías comerciales de servicios —IA generativa, aprendizaje profundo, predicción, asistentes conversacionales, visión por computadora, APIs de terceros, RPA, reconocimiento documental, monitoreo y mantenimiento—. Se utiliza como catálogo de dominios potenciales para los que TOIP podría registrar procedencia, transformación, salida de herramientas y evidencia de ejecución.

No constituye especificación de TOIP, auditoría de proveedor, evidencia de rendimiento ni prueba de que TAMV tenga esas integraciones operativas. Cada integración futura debe documentar proveedor, versión/modelo, configuración no secreta, entrada/salida digestadas, permisos autorizados, errores, evidencia de ejecución y política de retención. No almacenar secretos, tokens ni datos personales innecesarios en el payload firmado.

## Criterio de cierre

No marcar TOIP 0.3 como cerrado, ni promover la madurez a `TESTED` o `PRODUCTION`, hasta que cada compuerta obligatoria tenga evidencia asociada al commit exacto. La ausencia de configuración de prueba se reporta como **bloqueo/no ejecutado**, nunca como éxito.
