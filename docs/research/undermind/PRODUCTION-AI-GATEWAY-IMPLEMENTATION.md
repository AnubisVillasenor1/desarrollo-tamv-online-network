# TAMV Native AI Gateway — investigación Undermind a requisitos de implementación

**Estado:** arquitectura objetivo y criterios de aceptación; no es prueba de que todos los controles estén implementados.
**Fuente:** [Undermind — Production-grade AI Gateway systems and native TAMV gateway architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FProduction-grade%20AI%20Gateway%20systems%20and%20native%20TAMV%20gateway%20architecture)
**Invariante:** `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`.

## Hallazgos transferibles

La búsqueda profunda se completó el 18 de diciembre de 2026. Evalúa patrones de gateway de modelos, herramientas MCP, identidad de agentes, evidencia y federación. Los estudios no avalan TAMV; sus resultados son dependientes de los entornos de evaluación.

1. Separar control plane (identidad, política, catálogo, presupuesto y configuración versionada) de data plane (tráfico, traducción de protocolos, streaming y medición).
2. Derivar identidad de usuario, workload y tenant desde fuentes confiables del servidor.
3. Restringir rutas/fallbacks por clase de datos, región, presupuesto, proveedor y política.
4. Mantener credenciales en un broker de mínimo privilegio; los agentes no deben disponer de credenciales directas de mutación si el efecto puede mediarse.
5. Tratar llamadas de herramientas como propuestas no confiables: canonicalizar argumentos y validar recurso, efecto, autoridad, procedencia y presupuesto.
6. Vincular aprobación de acciones sensibles a una llamada canónica exacta, con alcance, expiración, consumo único cuando corresponda, idempotencia y recuperación de resultado ambiguo.
7. Persistir evidencia durable antes de devolver ALLOW para operaciones protegidas; si no se confirma el commit, fallar cerrado.
8. Separar telemetría de evidencia de gobernanza: el muestreo de trazas no puede eliminar el registro requerido.
9. Inventariar todas las rutas de inferencia, herramientas, secretos, efectos externos y bypasses para comprobar mediación completa.
10. Aplicar aislamiento, egress restringido, defensa frente a prompt injection, separación de instrucciones/datos, límites de payload y prevención de exfiltración.
11. Federar con autoridad, claves, políticas y revocación explícitas; la pérdida de autoridad no debe habilitar efectos privilegiados.
12. Promover gradualmente: shadow mode, pruebas adversariales/fault injection, enforcement limitado y promoción revisada y firmada.

## Arquitectura objetivo

```text
Client / Isabella / Agent
        |
Trusted Identity + Tenant Context
        |
CROWN Policy Decision (F1)
        |---- deny / quarantine / human approval
        v
Canonical Request + Capability Gate
        |---- Model Router / Provider Registry
        |       |---- approved provider / policy-compatible fallback
        |       |---- budget, cost, rate and data-class limits
        |
        |---- MCP / Tool Effect Gateway
        |       |---- schema + argument canonicalization
        |       |---- resource and side-effect authorization
        |       |---- sandbox + egress controls
        |       |---- durable authorization-intent commit (BookPI / MSR)
        |       |       |---- if commit is not confirmed: deny / fail closed
        |       |---- sandbox + constrained egress
        |       |---- idempotent execution + recovery
        |       |---- durable result commit (BookPI / MSR)
        v
Response + receipt + usage/cost event
        |
Reconciliation, metrics and alerts
```

Este es un objetivo arquitectónico, no un diagrama de componentes ya operativos.

## Mapa investigación → código

| Requisito | Superficies a inspeccionar | Aceptación |
|---|---|---|
| Política fail-closed | `lib/isabella/`, `app/api/isabella-cero/`, CROWN | Ausencia de contexto/evidencia deniega; cada efecto tiene decisión explícita |
| Identidad/tenant | Better Auth, middleware, helpers de sesión | Usuario, tenant y workload provienen de contexto confiable |
| Mediación completa | `app/api/`, servicios Isabella, inventarios de agentes | Cada efecto externo tiene un punto de control y pruebas de bypass |
| Router/proveedores | Adaptadores de inferencia y runtime config | Registro versionado, allowlist, restricciones de datos y fallback compatible |
| Efectos MCP | Adaptadores de herramientas y endpoints mutables | La aprobación se vincula a la llamada exacta; sin credenciales de mutación expuestas al agente |
| BookPI/MSR | `lib/toip/`, MSR, ledger/evidence services | Commit durable, recibo verificable, replay y reconciliación |
| Presupuesto/uso | metering, observabilidad y límites de tenant | Eventos idempotentes, atribución de costo y cuota antes de ejecutar |
| Federación F1–F7 | registros, políticas, claves y revocación | Autoridad local explícita, permisos acotados, revocación probada |
| Corpus Undermind | `scripts/sync-undermind-live.mjs`, `data/isabella/research-corpus.jsonl` | Procedencia preservada; sincronización desactivada sin endpoint real verificado |
| Release | CI, scorecard, smoke tests y runbooks | Tests unitarios/integración/E2E, recuperación y SLO medidos |

## Plan de ejecución

### P0 — Inventario y contención

- Enumerar todas las rutas de inferencia, adaptadores, servidores MCP, herramientas, secretos, efectos laterales y bypasses.
- Capturar baseline de pruebas antes de cambiar comportamiento.
- Denegar efectos privilegiados que no prueben identidad, autoridad, política y evidencia.
- No habilitar herramientas de escritura, proveedores o fallbacks nuevos hasta probarlos.

### P1 — Control plane

- Versionar contratos canónicos de actor, tenant, solicitud, acción, recurso, presupuesto y evidencia.
- Derivar sesión/workload en servidor.
- Centralizar registro de proveedores, políticas de enrutamiento, credenciales y cuotas.
- Añadir pruebas de cross-tenant, privilegio excesivo y configuración ausente.

### P2 — Evidencia durable

- Vincular autorización con commit durable BookPI/MSR.
- Definir estados de commit, retry, duplicado, timeout y resultado ambiguo.
- Probar fallo de base de datos, reinicio, replay, eventos fuera de orden y desconexión.
- Reconciliar recibos confirmados contra solicitudes observadas.
- Aplicar minimización de datos, retención y revisión de cardinalidad.

### P3 — Gateway de efectos

- Eliminar credenciales directas de mutación de agentes.
- Canonicalizar argumentos antes de autorización y ejecución.
- Vincular permiso al hash/cuerpo canónico, recurso, expiración y presupuesto.
- Usar idempotencia y recuperación de estado ambiguo.
- Tratar salida de herramientas como dato no confiable; aplicar sandbox y egress restringido.

### P4 — Federación/fallback

- Definir autoridad local, claves y políticas versionadas por federación.
- Probar revocación y pérdida de conectividad.
- Fallback solo si mantiene la misma clase de datos y envolvente de autorización.
- Denegar efectos protegidos cuando autoridad o evidencia no puedan confirmarse.

### P5 — Validación/promoción

- Probar prompt injection, exfiltración, confusión de tenant, argumentos alterados, replay, doble ejecución, revocación y fallos de evidencia.
- Ejecutar pruebas de carga y recuperación en infraestructura identificada.
- Iniciar en shadow mode sin efectos; medir falsos bloqueos, latencia, fallos, costos y carga de revisión.
- Promover solo cambios revisados, firmados y probados; la telemetría no puede modificar políticas de producción.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:9430781b0ae3f6a1f6f445f000b4f7cbb2ae4cad06e2eeb7a7379c1d65db34f8 -->

## Suite mínima de aceptación

1. Sin sesión/tenant válido, se deniega el efecto protegido.
2. El modelo no puede alterar rol, presupuesto, proveedor permitido o política.
3. Cambiar argumentos después de aprobar invalida el permiso.
4. Un permiso de un solo uso no se ejecuta dos veces bajo concurrencia.
5. Timeout queda recuperable y un retry no duplica el efecto.
6. Se verifican por separado los fallos de ambos commits de evidencia:
   - **Autorización:** si no se confirma el commit durable de la autorización, se deniega la solicitud antes de ejecutar el efecto protegido.
   - **Resultado:** si no se confirma el commit durable del resultado después de ejecutar el efecto, el resultado queda pendiente de conciliación y no se emite un recibo de éxito. Se usa la misma clave de idempotencia para verificar el efecto ya ejecutado y completar el registro durable sin volver a ejecutar el efecto.
7. La evidencia reconstruye actor, política, decisión, efecto y resultado.
8. Fallback no transmite datos a un proveedor prohibido.
9. Un tenant no puede leer ni mutar recursos de otro.
10. Revocación invalida futuras acciones y delegaciones según política.
11. La salida de herramientas no se interpreta como instrucción confiable.
12. Presupuesto, cuotas y egress resisten reintentos y carga.
13. Los tests se ejecutan en CI asociados al SHA candidato.
14. Staging y producción se validan por separado.

<!-- /coderabbit-ai-generated:v1 -->

## Límites abiertos

- No se ha demostrado mediación completa de todos los efectos externos.
- Los resúmenes de papers no sustituyen revisión del texto completo ni validan resultados en TAMV.
- Un hash local no demuestra inmutabilidad ante el operador de la base.
- Una política en código no garantiza que todas las rutas la invoquen.
- Un gateway desplegado no prueba que se hayan eliminado bypasses/credenciales directas.
- Gateway SSH no está configurado en la conexión auditada.
- Vercel no pudo verificarse por discrepancia de proyecto/permisos.
- El contrato del adaptador Undermind existe, pero no se confirmó el endpoint fuente real.

## Registro de decisiones

Cada adopción debe registrar fuente/fecha, afirmación, limitaciones, decisión (adoptada/adaptada/rechazada/pendiente), archivos afectados, pruebas, SHA, entorno, evidencia de despliegue, responsable y revisión.

**Gate:** `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ STAGING_VERIFIED ≠ PRODUCTION_VERIFIED`.
