# 04. Módulos técnicos, APIs y límites operativos

## 1. Stack del repositorio central

El `package.json` vigente declara Node.js 24.x (`engines`), pnpm 12.16.1, Next.js 16.5.1, React y React DOM 19.3.1, TypeScript 7.0.2, Better Auth, Drizzle ORM y PostgreSQL por pg. Entre las dependencias de runtime también aparecen AI SDK, @ai-sdk/react, jose, Zod, componentes Base UI/shadcn, Tailwind Merge y utilidades de Vercel Analytics y Speed Insights.

Estas son versiones declaradas por el manifiesto de este corte, no una certificación de que sean las versiones más recientes, estén desplegadas o que las dependencias transitivas sean seguras. Las versiones exactas y el lockfile deben revisarse conjuntamente en la validación de release.

## 2. Organización de código

- **app/**: páginas y endpoints App Router.
- **components/**: interfaz e interacción.
- **lib/**: dominio, autenticación, gobernanza, persistencia y verificación.
- **migrations/**: cambios SQL versionados.
- **scripts/**: preflight, validación, generación de evidencia y operaciones controladas.
- **tests/**: contratos, lógica, regresiones y pruebas locales.
- **docs/**: arquitectura, API, auditorías, operación, seguridad y estrategia.
- **WEBINSTITUCIONAL-TAMVONLINE/**: subárbol estático institucional bilingüe.
- **tamv-msr/** y **govcard_unified/**: herramientas auxiliares con dependencias y ciclos de validación propios.

## 3. Superficies de API observadas/documentadas

| Ruta | Función | Madurez y límites |
|---|---|---|
| GET /api/v1/ecosystem | Catálogo de los ocho sistemas declarados. | Catálogo implementado según el contrato; no prueba salud de runtimes externos. |
| GET /api/v1/ecosystem/metadata | Metadatos públicos acotados de GitHub. | Metadatos disponibles no significa runtime desplegado, licenciado o integrado. |
| POST /api/v1/research/federated | Puente de búsqueda pública hacia una API institucional configurable. | Desactivado con 503 mientras no se configure TAMV_INSTITUTIONAL_RESEARCH_SEARCH_URL. No comparte sesión ni base de datos. |
| POST /api/v1/provenance/validate | Validación sin estado de un sobre de procedencia. | Contrato con límite de cuerpo 64 KiB y errores estructurados; el digest no prueba verdad ni titularidad. |
| POST /api/v1/evidence/receipts/verify | Verificación pública CEV de forma e integridad. | No es prueba de autoría, hora confiable, URL activa o build correcto. |
| POST /api/v2/msr/receipts/issue | Emisión autenticada de recibo MSR. | Contrato fija tenant default, registra estado MANUAL_REVIEW y policy_evaluated false; no se acopla automáticamente a CROWN. |
| GET /api/v2/msr/receipts/:id | Lectura del recibo del propietario. | Identidad de sesión y tenant por defecto; no acredita multitenancy completo. |
| POST /api/v2/msr/receipts/verify | Verificación sin estado contra el manifiesto de claves suministrado. | No constituye fuente autoritativa de identidad o root of trust externo. |
| POST/GET /api/v2/msr/checkpoints | Preparación/listado de checkpoints Merkle locales. | PREPARED indica persistencia local; no envío on-chain, finalidad EVM ni testigo independiente. |
| GET /api/v2/msr/checkpoints/:id/proof | Validación de prueba de inclusión contra checkpoint local. | El root viene del almacenamiento local; no existe evidencia de root externo independiente. |
| POST /api/v1/isabella/ml/train | Solicitud de entrenamiento tabular controlado. | La especificación documenta un runtime ML tabular separado; gates de consentimiento/aislamiento limitan su madurez. |
| POST /api/v1/isabella/ml/models/:id/approve | Aprobación de artefacto ML. | Aprobación de aplicación, no firma criptográfica ni veredicto CROWN automático. |
| POST /api/v1/isabella/ml/predict | Inferencia tabular. | No equivale a generación de texto o a un LLM propio. |

Una ruta documentada no prueba un despliegue real. Para cada endpoint se debe guardar una prueba HTTP del entorno y su correspondencia con SHA.

## 4. Federación e identidad

El contrato de ecosistema mantiene separadas las fronteras de Better Auth/PostgreSQL del núcleo y Auth0/OIDC/Supabase de la aplicación institucional. No deben compartir cookies, credenciales ni roles por inferencia. Un bridge OIDC futuro necesita validar issuer, audience, firma, expiración, nonce/state/PKCE cuando proceda, rotación de claves, revocación y permisos en cada API. La vinculación de identidades debe usar (issuer, sub), no email como clave primaria.

El bridge de búsqueda institucional impone límites de URL/cuerpo/tiempo y rechaza destinos locales, IP y redirecciones según el contrato, pero queda deshabilitado hasta configurar el destino exacto. No hay evidencia de SSO desplegado entre los dominios de identidad.

## 5. HCU y grafo territorial

La reconciliación de HCU distingue el grafo del prototipo HTML de la semilla JSON y del simulador de la aplicación. El modelo del repositorio usa escenarios baseline, conservative y collaborative. La fuente del prototipo usa A/B/C, parámetros gamma/delta/alfa, estados como Latente/Fluye/En error y métricas Omega/Kappa. No son el mismo modelo ni se debe presentar uno como reproducción exacta del otro.

La semilla histórica (`data/seed/hcu-graph.json`) contiene seis dominios, 26 átomos y 8 hiperaristas; el perfil federativo sintético (`data/seed/hcu-federation-model.json`) contiene siete dominios, 21 átomos y 21 relaciones. Los valores X/Y/Z, pesos, escenarios y respuestas simuladas son hipótesis declaradas, no medidas independientes ni predicción causal calibrada. El registro consultado señala que la semilla no se había aplicado a la base de datos del entorno y que faltaba traducir algunos campos a inglés antes de la carga. Economía y participación es un placeholder sin átomos cuantificados.

El componente descrito como canvas 3D usa perspectiva en 2D en el corte documentado; no declarar motor WebGL sólo por el aspecto de la interfaz.

## 6. Isabella y ML nativo

El agente de la app, el runtime tabular ML y el repositorio Terminus V6 son entidades técnicas diferentes. El runtime tabular documenta regresión logística binaria, normalización, descenso de gradiente, regularización L2, evaluación holdout y digest de artefacto. La versión queda en revisión hasta aprobación. La especificación advierte que el consentimiento de entrada no es verificado de forma independiente, que la aprobación de la aplicación no es firma criptográfica ni CROWN, que no se aprende automáticamente de conversaciones y que no se trata de un generador conversacional.

Terminus V6 es un repositorio separado. Su README lo marca como borrador generado por motor pendiente de revisión humana y dice que orquesta LLM externos. No se declara integración total con el agente del repositorio principal.

## 7. MSR v2

La documentación registra componentes para canonicalización, separación de dominio, firmas Ed25519, Merkle, recibos, verificador determinista, política versionada, máquina de estados, idempotencia de un proceso y errores RFC 9457. La existencia del código/test no prueba por sí sola que los tests se reprodujeran en todos los commits.

La capa API transaccional vincula recibo, outbox y respuesta idempotente en una transacción según el contrato. Persisten límites: tenant fijo, retención automática no implementada, dispatcher de outbox y recuperación downstream pendientes, pruebas reales de concurrencia PostgreSQL pendientes, testigos independientes no disponibles, checkpoint signature no demostrado, anclaje RFC 3161 no operativo, consenso distribuido no implementado y acoplamiento total a CROWN no demostrado.

La canonicalización MSR declara un subconjunto de RFC 8785 y no afirma conformidad formal. No publicar “cumple RFC 8785” hasta usar y aprobar una suite de conformidad adecuada.

## 8. CEV y TPVA: no intercambiables

CEV v1 comprueba forma e integridad de un payload canónico. Su SHA no acredita autoría, verdad, tiempo, firma ni URL viva. La especificación indica que la fase sin estado está implementada y otras fases se describen como especificadas; existe una ambigüedad editorial en las listas de aceptación sobre persistencia y migraciones que requiere resolución antes de usarlas como gate.

TPVA Receipt v1 valida recibos de artefactos/build mediante estado, digest canónico y verificación de firma Ed25519 si se aporta firma y clave aceptada. No emite recibos productivos por sí solo, no gestiona claves privadas, no contacta revisores externos y no concede insignias. Mantener ambos contratos separados.

## 9. Migraciones

La secuencia nominal del corte es 0001 a 0015:
- 0001_integrity_indexes.sql
- 0002_public_query_indexes.sql
- 0003_memberships_billing.sql
- 0004_public_rate_limits.sql
- 0005_lgs_audit_events.sql
- 0006_stripe_checkout_ordering.sql
- 0007_hcu_run_reservations.sql
- 0008_collaboration_governance.sql
- 0009_ambiguous_write_recovery.sql
- 0010_account_policy_consents.sql
- 0011_social_relay_publications.sql
- 0012_community_forum.sql
- 0013_msr_v2_transactional.sql
- 0014_isabella_native_ml_registry.sql
- 0015_msr_gasless_checkpoints.sql

La unicidad del identificador en Git no demuestra que se haya aplicado en una base determinada. La documentación de release gates mantiene sin verificación la aplicación de algunas migraciones, entre ellas 0008 y las migraciones MSR. Antes de producción: plan de solo lectura, backup probado, preflight, aplicación en staging, verificación del esquema, ensayo de rollback/restauración y autorización por responsable.

## 10. Pagos, eventos y operación

Dependencias de Stripe, migraciones de billing, tablas outbox y runbooks no demuestran que el cobro esté activo, que webhooks estén instalados, que existan reembolsos probados o que un reparto económico se haya ejecutado. El contrato MSR advierte que los eventos outbox quedan pendientes sin un dispatcher duradero. Cualquier aseveración de operación debe apoyarse en recibos del proveedor, logs sanitizados, base de datos y entorno con fecha y SHA.

## 11. Comandos disponibles, no resultados presumidos

El manifiesto incluye scripts de test, typecheck, build, preflight/migración, integridad, seguridad, auditoría de brechas, readiness, corpus de Isabella, vectores MSR y verificación de despliegue. Esos comandos describen cómo validar; no son resultados de esta edición. La ejecución final debe registrar la salida real y asociarla con el SHA exacto.

En el estado de trabajo observado en el historial inmediato, GitHub CI/CodeQL/SBOM/secret scan reportó fallos sin steps/logs accesibles; el entorno local no disponía de pnpm ni DNS funcional para instalar dependencias. Vercel no mostró un proyecto enlazado para el repositorio núcleo. No se afirma build, test suite completa ni despliegue exitosos para esta edición.

## 12. Anatomía de un endpoint verificable

Una fila de la tabla de APIs no es una integración. Para promover un endpoint a “probado” se requiere:

- **Método y ruta exactos**, con versión (`/api/v1/…`, `/api/v2/…`) y no un alias informal.
- **Autenticación:** sesión, token, firma o público; qué identidad se propaga.
- **Autorización:** scopes, tenant, roles y pruebas negativas (sin sesión, sesión ajena, rol insuficiente).
- **Entrada:** esquema validado, límite de tamaño y rechazo de campos desconocidos cuando aplique.
- **Salida:** forma estable y códigos de estado documentados.
- **Errores:** estructura RFC 9457 (`type`, `title`, `status`, `detail`, `instance`) sin filtrar secretos.
- **Idempotencia:** clave de idempotencia y comportamiento ante repetición, cuando haya escritura.
- **Límite de tasa:** política, cabeceras y respuesta al exceder.
- **Observabilidad:** logs sanitizados y correlación sin datos personales innecesarios.
- **Evidencia:** petición y respuesta reales, fecha, entorno y SHA servido.

Este contrato se aplica a las rutas MSR, de evidencia, de investigación federada, de identidad y de colaboración. Donde el repositorio sólo tenga el handler sin prueba de entorno, el estado máximo es “implementado”.

## 13. Contrato de error y degradación

El proyecto declara errores estructurados inspirados en RFC 9457. Un contrato de error coherente debe distinguir:

| Situación | Código | Qué comunica | Qué no debe hacer |
|---|---|---|---|
| Recurso inexistente | 404 | No existe o no es visible | Revelar si existe para otro tenant |
| No autenticado | 401 | Falta identidad | Distinguir “usuario inexistente” de “contraseña incorrecta” |
| Autenticado sin permiso | 403 | Identidad válida, acción denegada | Filtrar la política interna completa |
| Entrada inválida | 400/422 | Esquema o semántica incorrectos | Devolver el payload con secretos |
| Conflicto de estado | 409 | La operación no aplica en el estado actual | Reintentar escrituras no idempotentes |
| Límite excedido | 429 | Cuota agotada | Prometer cuándo se restablece sin fuente |
| Dependencia caída | 502/503 | Servicio externo o base no disponible | Simular éxito |
| Error interno | 500 | Fallo no clasificado | Incluir stack o rutas internas |

La degradación debe ser explícita. Si la base no responde, `/api/health/ready` debe reportar `not_checked` o error, no “ready”. Si el bridge de investigación no tiene URL configurada, debe devolver 503, no resultados vacíos presentados como búsqueda sin coincidencias.

## 14. Migraciones y estado del esquema

La secuencia nominal llega a `0016_orcid_oauth.sql` en el árbol de trabajo, aunque la lista canónica del capítulo 04 se cortaba en 0015. La existencia del archivo no prueba su aplicación. El estado verificable requiere:

1. consulta de solo lectura a la tabla de migraciones aplicadas;
2. comparación entre archivos del repo y filas de la base;
3. preflight de columnas, índices y constraints esperados;
4. backup probado antes de cambios destructivos;
5. aplicación en staging y verificación de esquema;
6. ensayo de rollback/restauración;
7. aprobación y registro con SHA y fecha.

Sin `DATABASE_URL` en el entorno local y sin acceso al proyecto de producción, el estado de `0016_orcid_oauth.sql` es **no aplicado en este corte**, no “listo”.

## 15. Checklist de revisión de un módulo técnico

- [ ] El módulo tiene ruta y commit identificables.
- [ ] Sus dependencias están en el lockfile y pasan auditoría de producción.
- [ ] Los endpoints declaran autenticación, autorización y límites.
- [ ] Los errores siguen un contrato y no filtran información sensible.
- [ ] Las escrituras críticas son idempotentes o transaccionales.
- [ ] Las migraciones están aplicadas y verificadas en el entorno declarado.
- [ ] Existen pruebas positivas y negativas de autorización.
- [ ] La observabilidad no registra secretos ni datos personales innecesarios.
- [ ] La documentación distingue implementado, probado y desplegado.
- [ ] El release fija el SHA y conserva la evidencia de ejecución.
