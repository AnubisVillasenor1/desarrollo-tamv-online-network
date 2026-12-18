# Auditoría técnica integral TAMV — corte 2026-12-17

**Repositorio auditado:** AnubisVillasenor1/desarrollo-tamv-online-network  
**Línea base:** main al inicio de la auditoría; la implementación inicial está en audit/total-functional-hardening-2026-12-17.  
**Estado:** auditoría incremental; no es certificación de seguridad ni declaración de producción.

## 1. Regla de evidencia

Cada capacidad se clasifica por separado: documentada, implementada, probada, integrada, desplegada y verificada externamente. Una ruta, migración, prueba estática, modelo de datos o documento no acredita por sí solo operación productiva. Los estados desconocidos no se elevan a completados.

## 2. Hallazgos de máxima prioridad

| ID | Severidad | Hallazgo comprobado en el código/documentación | Acción |
|---|---|---|---|
| MSR-001 | Alta | La API de emisión de recibos en app/api/v2/msr/receipts/issue/route.ts declara que no evalúa la política referenciada; los recibos permanecen en MANUAL_REVIEW. | Mantener fail-closed. Implementar un registro de políticas confiable, resolución por versión/digest y evaluación del lado servidor antes de permitir decisiones de negocio. |
| MSR-002 | Alta | La documentación de MSR v2 indicaba que el outbox se encolaba en la transacción, pero no se entregaba a un destino operativo. | Primera corrección implementada en esta rama: worker opt-in con leases, HMAC, timeout, reintentos y deduplicación requerida en receptor. Pendiente probar contra PostgreSQL y un receptor real. |
| MSR-003 | Alta | La documentación indica que lib/msr/v2/canonical.ts implementa un subconjunto de RFC 8785 y no declara conformidad formal. | No presentar el formato como certificado RFC 8785; añadir vectores oficiales, casos Unicode/números/objetos no planos y pruebas cruzadas antes de elevar la afirmación. |
| MSR-004 | Alta | No consta un trabajador automático de retención/borrado para recibos ni respuestas idempotentes; expires_at por sí solo no elimina datos. | Definir política de retención y excepciones legales, implementar borrado transaccional/auditable y probar solicitudes de acceso/exportación/eliminación antes de habilitar TTL. |
| MSR-005 | Alta | No consta un registro de claves públicas confiable con rotación y revocación operativas. | Crear manifiesto versionado, procedimiento de rotación, revocación y pruebas de verificación con claves antiguas/nuevas. |
| MSR-006 | Alta | La documentación exige una prueba real de concurrencia de 50 solicitudes sobre PostgreSQL; las pruebas estáticas no demuestran el comportamiento de carrera. | Añadir suite de integración con PostgreSQL desechable para idempotencia, rollback, aislamiento por propietario y concurrencia. |
| FED-001 | Alta | El modelo F1–F7 no prueba siete redes independientes; la documentación identifica gossip, anclaje externo y consenso distribuido como capacidades no demostradas en producción. | Mantener las declaraciones limitadas al código y pruebas existentes; diseñar pruebas de nodo independiente, partición, recuperación y quórum antes de declarar federación productiva. |
| REL-001 | Alta | Los archivos de readiness y deployment advierten que evidencia local no confirma que el entorno remoto sirva el commit candidato actual. | Verificar build, SHA desplegado, health/readiness, migraciones y rollback por ambiente antes de producción. |
| SEC-001 | Alta | El pipeline contiene puertas de calidad y seguridad, pero cada commit requiere su propio resultado remoto; el estado de un commit anterior no certifica al siguiente. | Exigir CI verde sobre el SHA exacto que se va a integrar y revisar alertas de dependencias/secretos. |
| DOC-001 | Media | La matriz de investigación a implementación delimita capacidades y evidencias; algunos frentes necesitan pruebas explícitas que unan requisito, código, test y resultado. | Añadir identificadores de requisitos, cobertura de pruebas y criterios de aceptación; bloquear la promoción de una capacidad si falta evidencia. |

## 3. Primera implementación realizada en esta rama

- migrations/0046_msr_outbox_delivery_leases.sql: añade campos para recuperar leases abandonados y registrar códigos de fallo acotados.
- lib/db/schema/msr-v2.ts: alinea el esquema Drizzle con la migración.
- scripts/msr-outbox-dispatch.mjs: worker de una ejecución con reclamación transaccional FOR UPDATE SKIP LOCKED, recuperación de leases, límite de lote/reintentos, timeout y entrega HTTPS firmada con HMAC-SHA-256.
- tests/msr-outbox-dispatch.test.mjs: pruebas unitarias de configuración, URL HTTPS, integridad de firma y rechazo de alteraciones.
- package.json: comando pnpm msr:outbox:dispatch.
- .env.example: configuración opcional del worker sin secretos reales.
- docs/architecture/msr-v2-transactional-api.md: garantías, límites y puertas de producción.

### Garantías y límites de la implementación

La entrega es **at-least-once**, no exactly-once. El receptor debe validar el HMAC, imponer una ventana de frescura del timestamp y deduplicar X-TAMV-Event-Id. Un fallo de base de datos después de una entrega remota puede producir una repetición; no debe descartarse esa posibilidad.

El worker no se ejecuta automáticamente, no configura un destino productivo y no implica que exista una integración externa activa. La migración debe aplicarse con el gestor de migraciones del proyecto y probarse primero en una base de datos de staging.

## 4. Puertas de aceptación antes de integrar

1. Confirmar que pnpm install --frozen-lockfile termina sin errores.
2. Ejecutar el test específico del worker y la suite completa.
3. Ejecutar pnpm typecheck, pnpm audit:gaps --strict, pnpm env:check, pnpm readiness:scorecard:check y pnpm build.
4. Aplicar la migración 0037 solo en PostgreSQL desechable/staging y verificar el esquema.
5. Probar al menos dos workers concurrentes, recuperación tras caída, entrega duplicada, timeout, respuesta HTTP no exitosa, agotamiento de reintentos y fallo de actualización local.
6. Verificar el contrato HMAC y la protección contra replay en el receptor real.
7. Revisar los checks remotos asociados al SHA exacto de la PR.
8. Integrar únicamente cuando CI, revisión de seguridad y migraciones estén aprobadas.

## 5. Próximas fases de reducción de deuda técnica

### Fase A — Seguridad de decisiones y políticas
- Registro confiable de políticas con digest calculado en servidor.
- Resolver políticas por ID y versión; nunca confiar en una política enviada solo por el cliente.
- Pruebas negativas de identidad, autoridad, política, evidencia y seguridad.
- Mantener DEFAULT=DENY ante ausencia, timeout, error, ambigüedad o discrepancia de digest.

### Fase B — Evidencia MSR
- Conformidad de canonicalización y vectores cruzados.
- Registro de claves públicas, rotación y revocación.
- Retención, exportación y borrado con trazabilidad.
- Integración de checkpoints y worker con pruebas de recuperación PostgreSQL.
- Separar claramente integridad local, firma, inclusión Merkle, testigos externos y consenso.

### Fase C — Isabella y runtime
- Mapear cada función declarada en el registro de capacidades a módulo, ruta, prueba y resultado.
- Probar fallos del proveedor, timeouts, prompt injection, aislamiento multiusuario y ausencia de secretos.
- Aplicar cuotas y límites de gasto antes de llamadas costosas.
- No declarar skills como operativas solo por aparecer en un catálogo.

### Fase D — Datos, APIs y federación
- Comparar rutas reales con OpenAPI y contratos.
- Validar autorización por propietario/tenant en cada superficie sensible.
- Probar persistencia, migraciones, idempotencia y concurrencia contra PostgreSQL.
- Tratar F1–F7 como arquitectura documentada hasta contar con pruebas de operación independiente.

### Fase E — Entrega y producción
- Reparar las causas raíz de cualquier CI/CodeQL/secret scanning/dependency audit fallido.
- Hacer que los checks obligatorios protejan main.
- Validar variables de entorno, migraciones, health/readiness, SHA desplegado y rollback.
- Conservar evidencia reproducible por commit y ambiente.

## 6. Estado de esta auditoría

| Dimensión | Estado al corte |
|---|---|
| Revisión de documentación y contratos seleccionados | Parcial; hallazgos documentados arriba |
| Corrección de outbox MSR | Implementada en rama, pendiente de CI e integración PostgreSQL |
| Pruebas unitarias nuevas | Añadidas; ejecución remota pendiente de confirmación |
| Prueba de concurrencia PostgreSQL | No acreditada |
| Aplicación de migración en staging/producción | No acreditada |
| Receptor HMAC productivo | No configurado ni acreditado |
| Política MSR evaluada de extremo a extremo | No implementada en esta entrega |
| Conformidad RFC 8785 | No acreditada |
| Consenso federado/operadores independientes | No acreditado |
| Despliegue de producción del SHA de esta rama | No acreditado |

**Conclusión:** esta entrega cierra una brecha de implementación concreta del outbox y establece un registro de hallazgos accionables. No cierra toda la deuda técnica de TAMV. La siguiente prioridad de código es un registro confiable de políticas y una evaluación fail-closed integrada con los puntos de decisión, seguida por las pruebas PostgreSQL de concurrencia y los controles de retención.


### Corrección posterior de migración — 2026-12-17

La integración con `main` reveló una colisión de secuencia: `0037_msr_outbox_delivery_leases.sql` compartía el número `0037` con `0037_msr_v2_hwm_attestation_index.sql`. El bootstrap de PostgreSQL detuvo el proceso antes de aplicar migraciones. Se renumeró la migración de leases a `0046_msr_outbox_delivery_leases.sql` y se eliminó el nombre duplicado de la rama, conservando el contenido y su historial Git. El bootstrap debe volver a ejecutarse en CI sobre el nuevo HEAD para acreditar la corrección; no se declara resuelta hasta que esa ejecución pase.

### Actualización de implementación — registro de políticas y retención (2026-12-17)

- **MSR-001 (avance de código):** se añadió `lib/msr/v2/policy-registry.ts`, un registro confiable propiedad del servidor (`MSR-POLICY-REGISTRY-V2`) con manifiesto de claves y políticas firmadas. El digest se recalcula en el servidor; un registro inválido, duplicado, ilegible o manipulado se rechaza completo; la resolución exige `policy_id` + versión exacta + digest; la evaluación delega en `evaluatePolicy` y mantiene DEFAULT=DENY. `POST /api/v2/msr/receipts/issue` lo usa cuando `MSR_V2_POLICY_REGISTRY_FILE` está configurado: registro inválido → 503, política ausente/discrepante → 422, `ALLOW` → `AUTHORIZED`, `DENY` → `REJECTED`, otras acciones → `MANUAL_REVIEW`; el recibo firmado incluye un resumen acotado `policy_evaluation`. Sin registro configurado se conserva `MANUAL_REVIEW` + `policy_evaluated: false`. Migración `0052_msr_receipts_authorized_state.sql` amplía el CHECK de `evidence_state` con `AUTHORIZED`.
- **MSR-004 (avance de código):** se añadió `scripts/msr-retention.mjs` (`pnpm msr:retention`), dry-run por defecto en transacción `READ ONLY`, sin escrituras. Solo con `--apply` y `MSR_RETENTION_DAYS` explícito borra outbox despachado vencido y respuestas idempotentes completadas; los recibos solo se borran si además se define `MSR_RETENTION_RECEIPT_DAYS` y no queda outbox dependiente. Cada aplicación registra cortes, conteos y actor en `public.msr_retention_runs` (migración `0053_msr_retention_audit.sql`) dentro de la misma transacción.
- **Pruebas añadidas:** `tests/msr-v2-policy-registry.test.mjs` y `tests/msr-retention.test.mjs`; contrato de emisión actualizado en `tests/msr-v2-transactional-contract.test.mjs`.
- **Límites no acreditados:** no se ejecutaron migraciones 0052/0053 ni pruebas de concurrencia/rollback contra PostgreSQL real; no hay programador automático, API de administración/rotación caliente de políticas, retención legal, endpoints de acceso/exportación ni verificación de respaldos. `verifyReceipt` HTTP sigue aceptando manifiesto de claves aportado por el solicitante.
