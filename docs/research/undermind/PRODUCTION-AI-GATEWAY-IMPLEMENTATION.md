# TAMV Native AI Gateway ÔÇö investigaci├│n Undermind a requisitos de implementaci├│n

**Estado:** arquitectura objetivo y criterios de aceptaci├│n; no es prueba de que todos los controles est├®n implementados.
**Fuente:** [Undermind ÔÇö Production-grade AI Gateway systems and native TAMV gateway architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FProduction-grade%20AI%20Gateway%20systems%20and%20native%20TAMV%20gateway%20architecture)
**Invariante:** `ALLOW = IDENTITY ├ù AUTHORITY ├ù POLICY ├ù EVIDENCE ├ù SAFETY`.

## Hallazgos transferibles

La b├║squeda profunda se complet├│ el 18 de diciembre de 2026. Eval├║a patrones de gateway de modelos, herramientas MCP, identidad de agentes, evidencia y federaci├│n. Los estudios no avalan TAMV; sus resultados son dependientes de los entornos de evaluaci├│n.

1. Separar control plane (identidad, pol├¡tica, cat├ílogo, presupuesto y configuraci├│n versionada) de data plane (tr├ífico, traducci├│n de protocolos, streaming y medici├│n).
2. Derivar identidad de usuario, workload y tenant desde fuentes confiables del servidor.
3. Restringir rutas/fallbacks por clase de datos, regi├│n, presupuesto, proveedor y pol├¡tica.
4. Mantener credenciales en un broker de m├¡nimo privilegio; los agentes no deben disponer de credenciales directas de mutaci├│n si el efecto puede mediarse.
5. Tratar llamadas de herramientas como propuestas no confiables: canonicalizar argumentos y validar recurso, efecto, autoridad, procedencia y presupuesto.
6. Vincular aprobaci├│n de acciones sensibles a una llamada can├│nica exacta, con alcance, expiraci├│n, consumo ├║nico cuando corresponda, idempotencia y recuperaci├│n de resultado ambiguo.
7. Persistir evidencia durable antes de devolver ALLOW para operaciones protegidas; si no se confirma el commit, fallar cerrado.
8. Separar telemetr├¡a de evidencia de gobernanza: el muestreo de trazas no puede eliminar el registro requerido.
9. Inventariar todas las rutas de inferencia, herramientas, secretos, efectos externos y bypasses para comprobar mediaci├│n completa.
10. Aplicar aislamiento, egress restringido, defensa frente a prompt injection, separaci├│n de instrucciones/datos, l├¡mites de payload y prevenci├│n de exfiltraci├│n.
11. Federar con autoridad, claves, pol├¡ticas y revocaci├│n expl├¡citas; la p├®rdida de autoridad no debe habilitar efectos privilegiados.
12. Promover gradualmente: shadow mode, pruebas adversariales/fault injection, enforcement limitado y promoci├│n revisada y firmada.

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

Este es un objetivo arquitect├│nico, no un diagrama de componentes ya operativos.

## Mapa investigaci├│n ÔåÆ c├│digo

| Requisito | Superficies a inspeccionar | Aceptaci├│n |
|---|---|---|
| Pol├¡tica fail-closed | `lib/isabella/`, `app/api/isabella-cero/`, CROWN | Ausencia de contexto/evidencia deniega; cada efecto tiene decisi├│n expl├¡cita |
| Identidad/tenant | Better Auth, middleware, helpers de sesi├│n | Usuario, tenant y workload provienen de contexto confiable |
| Mediaci├│n completa | `app/api/`, servicios Isabella, inventarios de agentes | Cada efecto externo tiene un punto de control y pruebas de bypass |
| Router/proveedores | Adaptadores de inferencia y runtime config | Registro versionado, allowlist, restricciones de datos y fallback compatible |
| Efectos MCP | Adaptadores de herramientas y endpoints mutables | La aprobaci├│n se vincula a la llamada exacta; sin credenciales de mutaci├│n expuestas al agente |
| BookPI/MSR | `lib/toip/`, MSR, ledger/evidence services | Commit durable, recibo verificable, replay y reconciliaci├│n |
| Presupuesto/uso | metering, observabilidad y l├¡mites de tenant | Eventos idempotentes, atribuci├│n de costo y cuota antes de ejecutar |
| Federaci├│n F1ÔÇôF7 | registros, pol├¡ticas, claves y revocaci├│n | Autoridad local expl├¡cita, permisos acotados, revocaci├│n probada |
| Corpus Undermind | `scripts/sync-undermind-live.mjs`, `data/isabella/research-corpus.jsonl` | Procedencia preservada; sincronizaci├│n desactivada sin endpoint real verificado |
| Release | CI, scorecard, smoke tests y runbooks | Tests unitarios/integraci├│n/E2E, recuperaci├│n y SLO medidos |

## Plan de ejecuci├│n

### P0 ÔÇö Inventario y contenci├│n

- Enumerar todas las rutas de inferencia, adaptadores, servidores MCP, herramientas, secretos, efectos laterales y bypasses.
- Capturar baseline de pruebas antes de cambiar comportamiento.
- Denegar efectos privilegiados que no prueben identidad, autoridad, pol├¡tica y evidencia.
- No habilitar herramientas de escritura, proveedores o fallbacks nuevos hasta probarlos.

### P1 ÔÇö Control plane

- Versionar contratos can├│nicos de actor, tenant, solicitud, acci├│n, recurso, presupuesto y evidencia.
- Derivar sesi├│n/workload en servidor.
- Centralizar registro de proveedores, pol├¡ticas de enrutamiento, credenciales y cuotas.
- A├▒adir pruebas de cross-tenant, privilegio excesivo y configuraci├│n ausente.

### P2 ÔÇö Evidencia durable

- Vincular autorizaci├│n con commit durable BookPI/MSR.
- Definir estados de commit, retry, duplicado, timeout y resultado ambiguo.
- Probar fallo de base de datos, reinicio, replay, eventos fuera de orden y desconexi├│n.
- Reconciliar recibos confirmados contra solicitudes observadas.
- Aplicar minimizaci├│n de datos, retenci├│n y revisi├│n de cardinalidad.

### P3 ÔÇö Gateway de efectos

- Eliminar credenciales directas de mutaci├│n de agentes.
- Canonicalizar argumentos antes de autorizaci├│n y ejecuci├│n.
- Vincular permiso al hash/cuerpo can├│nico, recurso, expiraci├│n y presupuesto.
- Usar idempotencia y recuperaci├│n de estado ambiguo.
- Tratar salida de herramientas como dato no confiable; aplicar sandbox y egress restringido.

### P4 ÔÇö Federaci├│n/fallback

- Definir autoridad local, claves y pol├¡ticas versionadas por federaci├│n.
- Probar revocaci├│n y p├®rdida de conectividad.
- Fallback solo si mantiene la misma clase de datos y envolvente de autorizaci├│n.
- Denegar efectos protegidos cuando autoridad o evidencia no puedan confirmarse.

### P5 ÔÇö Validaci├│n/promoci├│n

- Probar prompt injection, exfiltraci├│n, confusi├│n de tenant, argumentos alterados, replay, doble ejecuci├│n, revocaci├│n y fallos de evidencia.
- Ejecutar pruebas de carga y recuperaci├│n en infraestructura identificada.
- Iniciar en shadow mode sin efectos; medir falsos bloqueos, latencia, fallos, costos y carga de revisi├│n.
- Promover solo cambios revisados, firmados y probados; la telemetr├¡a no puede modificar pol├¡ticas de producci├│n.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:9430781b0ae3f6a1f6f445f000b4f7cbb2ae4cad06e2eeb7a7379c1d65db34f8 -->

## Suite m├¡nima de aceptaci├│n

1. Sin sesi├│n/tenant v├ílido, se deniega el efecto protegido.
2. El modelo no puede alterar rol, presupuesto, proveedor permitido o pol├¡tica.
3. Cambiar argumentos despu├®s de aprobar invalida el permiso.
4. Un permiso de un solo uso no se ejecuta dos veces bajo concurrencia.
5. Timeout queda recuperable y un retry no duplica el efecto.
6. Se verifican por separado los fallos de ambos commits de evidencia:
   - **Autorizaci├│n:** si no se confirma el commit durable de la autorizaci├│n, se deniega la solicitud antes de ejecutar el efecto protegido.
   - **Resultado:** si no se confirma el commit durable del resultado despu├®s de ejecutar el efecto, el resultado queda pendiente de conciliaci├│n y no se emite un recibo de ├®xito. Se usa la misma clave de idempotencia para verificar el efecto ya ejecutado y completar el registro durable sin volver a ejecutar el efecto.
7. La evidencia reconstruye actor, pol├¡tica, decisi├│n, efecto y resultado.
8. Fallback no transmite datos a un proveedor prohibido.
9. Un tenant no puede leer ni mutar recursos de otro.
10. Revocaci├│n invalida futuras acciones y delegaciones seg├║n pol├¡tica.
11. La salida de herramientas no se interpreta como instrucci├│n confiable.
12. Presupuesto, cuotas y egress resisten reintentos y carga.
13. Los tests se ejecutan en CI asociados al SHA candidato.
14. Staging y producci├│n se validan por separado.

<!-- /coderabbit-ai-generated:v1 -->

## L├¡mites abiertos

- No se ha demostrado mediaci├│n completa de todos los efectos externos.
- Los res├║menes de papers no sustituyen revisi├│n del texto completo ni validan resultados en TAMV.
- Un hash local no demuestra inmutabilidad ante el operador de la base.
- Una pol├¡tica en c├│digo no garantiza que todas las rutas la invoquen.
- Un gateway desplegado no prueba que se hayan eliminado bypasses/credenciales directas.
- Gateway SSH no est├í configurado en la conexi├│n auditada.
- Vercel no pudo verificarse por discrepancia de proyecto/permisos.
- El contrato del adaptador Undermind existe, pero no se confirm├│ el endpoint fuente real.

## Registro de decisiones

Cada adopci├│n debe registrar fuente/fecha, afirmaci├│n, limitaciones, decisi├│n (adoptada/adaptada/rechazada/pendiente), archivos afectados, pruebas, SHA, entorno, evidencia de despliegue, responsable y revisi├│n.

**Gate:** `SPECIFIED Ôëá IMPLEMENTED Ôëá TESTED Ôëá STAGING_VERIFIED Ôëá PRODUCTION_VERIFIED`.
