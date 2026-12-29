# Registro de deuda técnica — TAMV Online Network

**Corte:** 15 de diciembre de 2026
**Propósito:** registrar deuda comprobada y separar correcciones de código, configuración de entorno y decisiones que requieren revisión de producto/privacidad.

## Estado ejecutivo

| Área | Estado revisado | Acción realizada en esta rama | Lo que aún no puede afirmarse |
|---|---|---|---|
| Verificación de correo y recuperación de contraseña | Se añadieron callbacks de Better Auth y transporte transaccional Resend; el callback de verificación está dentro de emailVerification y el envío se agenda con Next.js after() | lib/email/auth-mail.ts, configuración de lib/auth.ts, variables documentadas y pruebas unitarias | No funciona en un entorno hasta configurar una clave Resend y un remitente verificado; falta probar el flujo E2E con correo real y ejecutar CI |
| Borrado de cuenta y bitácoras auditadas | Abierto; la eliminación física no es segura sin política de retención, anonimización y obligaciones de conservación | No se ejecuta borrado ni se altera la retención de auditoría | Falta decisión de producto/privacidad, modelo de solicitud, exportación, periodo de gracia, pseudonimización y pruebas de irreversibilidad |
| Búsqueda léxica Isabella | La ruta actual POST /api/isabella/search usa loadCorpus() desde el corpus versionado local y no consulta la base de datos | Se corrige la descripción de deuda obsoleta: no es una dependencia de PostgreSQL según el código inspeccionado | Si se observa un fallo, revisar empaquetado/lectura de data/isabella/corpus.json, despliegue y límite compartido de tasa; el límite actual es 30 solicitudes/minuto por identidad agrupada |
| Colisiones de prefijo de migraciones | Legado en 0016, 0017, 0031 y 0048 | Se conserva la protección de historial, se registra cada par en `DOCUMENTED_LEGACY_COLLISIONS` y se documenta como deuda de compatibilidad | No renombrar ni editar migraciones ya potencialmente aplicadas. La resolución exige una estrategia de identidad estable y reconciliación aprobada del historial en cada entorno |
| Cobertura OpenAPI | Parcial: existen especificaciones por superficie, incluida API de ecosistema y PAT | Se define como tarea incremental verificable, no como “documentación” genérica | Inventariar Route Handlers, métodos, auth, errores y esquemas; añadir comprobación automática de rutas nuevas sin contrato |
| CI remoto | Fallos observados en checks de GitHub/Vercel; la documentación previa atribuye el bloqueo a facturación, pero no se ha verificado desde este cambio | No se modifica el proveedor ni se simula un check verde | Requiere acceso administrativo/facturación y logs de ejecución. Hasta entonces, los checks remotos son bloqueantes y la validación local debe adjuntarse como evidencia separada |
| services/isabella con dependencias propias | Servicio Node independiente con scripts de build/test/deploy y ciclo de ejecución propio | Se clasifica como límite arquitectónico intencional mientras no exista un plan de migración | No fusionar dependencias a ciegas: primero inventariar imports, runtime, lockfile, secretos, Docker/Kubernetes, despliegue y contratos. La unificación debe tener PR y plan de rollback propios |

## Evidencia de esta revisión local — 2026-12-15

El árbol de trabajo contiene cambios sin commit, por lo que estos resultados no se atribuyen a un SHA publicado:

- `pnpm typecheck`: aprobado.
- `pnpm test`: suite completa aprobada en esta ejecución.
- `pnpm audit:gaps`: no reportó hallazgos altos; reportó tres colisiones de prefijo de migraciones históricas documentadas y dos avisos informativos del mismo asset generado durante el build.
- El endpoint de búsqueda de Isabella y el enrutamiento generativo siguen siendo capacidades distintas; el chat generativo usa Vercel AI Gateway con el modelo configurable `TAMV_ISABELLA_MODEL` y el default actual `openai/gpt-5.4-mini`. El cambio no entrena un modelo fundacional propio ni prueba calidad, coste o despliegue.
- Build de producción, CI remoto, PostgreSQL desde el proceso web, E2E de correo/recuperación, despliegue y auditoría externa no se verificaron en esta revisión.

Estos resultados reducen incertidumbre local, pero no cierran deuda dependiente de un entorno autorizado ni justifican declarar deuda técnica cero.

## Cambio de autenticación

La configuración requiere verificación de correo antes del acceso mediante contraseña y registra los callbacks de verificación y recuperación en los bloques correctos de Better Auth. El envío se agenda con Next.js after() para no hacer que la latencia del proveedor controle la respuesta de autenticación. El transporte usa la API HTTPS de Resend desde el servidor; no expone la clave al navegador, no registra direcciones, tokens, enlaces ni cuerpos de error, y rechaza enlaces HTTP fuera de localhost en desarrollo y enlaces cuyo origen no coincide con el origen canónico configurado.

Variables necesarias:

- RESEND_API_KEY: secreto de servidor.
- AUTH_EMAIL_FROM: remitente verificado en Resend.
- AUTH_EMAIL_REPLY_TO: opcional.
- BETTER_AUTH_SECRET y BETTER_AUTH_URL: configuración existente de Better Auth.

### Puerta de activación

1. Configurar el secreto y un remitente verificado en un entorno no productivo.
2. Ejecutar pnpm test, pnpm typecheck y pnpm build.
3. Probar alta, verificación, expiración/reuso del token, recuperación, token inválido, rate limiting y errores del proveedor con una cuenta de prueba.
4. Confirmar que el acceso con contraseña no verificada queda bloqueado y que el correo no contiene datos personales innecesarios.
5. Repetir en staging antes de promover a producción.

La implementación de callbacks no es prueba de entrega de correo ni de configuración del proveedor. No se ha enviado correo real desde esta auditoría.

## Política pendiente de eliminación de cuenta

No se añadirá un DELETE user directo mientras los recibos, la facturación, las obligaciones legales y las bitácoras dependan de identificadores del usuario. La propuesta de política debe distinguir:

1. Solicitud autenticada y confirmada por el titular.
2. Periodo de gracia y posibilidad de cancelar.
3. Desvinculación de sesiones, credenciales, proveedores y contenido que pueda borrarse.
4. Anonimización/pseudonimización de referencias que deban conservarse por auditoría, fraude o deber legal.
5. Retención con caducidad para datos que deban conservarse, con acceso limitado.
6. Recibo de ejecución que no revele datos del titular y permita auditar el proceso.
7. Revisión legal por jurisdicción antes de convertir el flujo en política pública.

Hasta aprobar y probar esa política, la deuda se considera abierta y no se afirma que exista borrado integral de cuenta.

## Migraciones legadas

Las colisiones conocidas de prefijo (0016, 0017, 0031 y 0048) se mantienen sin renombrar. Para nuevas migraciones, el proceso debe rechazar colisiones y registrar digest del archivo. La corrección futura debe introducir una identidad de migración no ambigua sin reescribir el historial ya aplicado; se requiere compatibilidad explícita con public.tamv_schema_migrations, preflight y ensayo en una copia restaurable.

## MSR 0.3.0 — estado y deuda abierta (2026-12-27)

**Entregado y probado** (`tamv-msr`, 123 pruebas Python del nodo; cliente ligero TS con 6 pruebas):
rotación, recuperación y revocación de claves; consenso BFT con certificados de confirmación;
transporte HTTP entre validadores (`msr validator`); lotes; divulgación selectiva; declaración
de ancla; verificación de certificados en TypeScript (`lib/msr/bft-light-client.ts`,
`scripts/msr-bft-verify.mjs`) contra validadores Python reales, con firmas ML-DSA-65 verificadas
por Node 24. Se incorporó un job de CI (`msr-node`) que antes no existía para este código.

| Deuda | Estado | Para cerrarla |
|---|---|---|
| Red BFT en máquinas distintas | **Abierta.** Probada con 4 procesos locales, latencia simulada y caídas | Seguir `docs/operations/msr-bft-4-nodes.md` y adjuntar la evidencia |
| Conjunto de validadores fijo | Abierta | Protocolo de cambio de conjunto (votado por el Consejo y activado a una altura) |
| Evidencia de doble voto fuera del ledger | Abierta | Transacción que registre la evidencia verificable |
| Rotación de la clave del nodo y de validadores | Abierta | Reusar `rotate_key` con certificados y activación diferida |
| Transporte sin cifrado propio | Abierta | TLS en proxy inverso (runbook) o TLS mutuo entre validadores |
| Cliente ligero TS no re-ejecuta reglas | Límite declarado | Réplica verificadora (`msr follow`) para estado; el cliente solo prueba finalidad |
| Cliente ligero exige Node ≥ 24.7 | Límite declarado | Falla cerrada sin ML-DSA; no hay verificación parcial |
| MSR v2 TypeScript sigue siendo Ed25519 y de un solo secuenciador | Abierta | Decidir el MSR oficial (Python 0.3 vs TS v2); hoy conviven |
| ZK-STARK / pruebas de conocimiento cero | No implementado | La divulgación selectiva **no** es conocimiento cero |
| Sin auditoría criptográfica externa | Abierta | Auditoría independiente antes de custodiar valor o producción |

Rendimiento medido (una CPU, no es promesa): ≈ 500 tx/s una a una y ≈ 660 tx/s en lote; la
verificación ML-DSA domina el coste.

### Fallos preexistentes detectados al integrar (2026-12-27) — cerrados

Verificados contra `main` limpio y corregidos; la suite completa corre bajo Node 24 (el que exige el repositorio):

| Hallazgo | Resolución |
|---|---|
| `lib/marketplace/generated-inventory.json` desactualizado | Regenerado con `pnpm marketplace:inventory` |
| `lib/toip/v0_3.ts`: tipo de `Buffer` (TS2322) | Corregido |
| `PostgresToipIssuerKeyRegistry` usaba propiedades de parámetro, no admitidas por Node 24 en modo strip-only: el módulo no cargaba y `toip-key-registry` fallaba | Campos explícitos; el módulo carga |
| `/api/public/atlas-cognitivo` y `/api/push/status` eran rutas GET públicas sin clasificar ni documentar | Documentadas en `public/openapi.yaml` y clasificadas como públicas en el contrato |
| `mermaid-diagram.tsx`: `htmlLabels` no existe en mermaid 13 | Opción retirada (v13 ya no la admite) |
| `cableados-completitud` (sobre híbrido PQC) fallaba en Node 22 | Pasa en Node 24; no era un defecto de código |

Estado tras la corrección: `tsc --noEmit` sin errores; 2 110 pruebas JS (Node 24) sin fallos; 123 pruebas Python del nodo MSR.
`next build` de producción **no** se ejecutó en esta revisión.

## Plan de reducción priorizado

- **P0 — Autenticación:** configurar Resend y pasar pruebas E2E de verificación/recuperación antes de activar el cambio en producción.
- **P0 — CI:** obtener logs y resolver permisos/facturación del proveedor; no aceptar merges con checks requeridos fallidos.
- **P1 — Cuenta:** aprobar política de borrado/anonimización, retención y confirmación; después implementar solicitud durable.
- **P1 — Migraciones:** diseñar identidad estable para nuevas migraciones y pruebas del contrato del migrador.
- **P1 — OpenAPI:** generar inventario de métodos y rutas, comparar con contratos y añadir un gate que impida nuevas rutas sin documentación o excepción justificada.
- **P1 — MSR:** ejecutar el runbook de 4 máquinas y registrar la evidencia; decidir el MSR oficial.
- **P2 — Isabella:** mantener el servicio independiente hasta completar mapa de dependencias y un plan de integración/rollback aprobado.
- **P2 — Búsqueda léxica:** añadir smoke de corpus empaquetado al build/deploy para detectar archivos ausentes sin convertir la búsqueda en dependiente de PostgreSQL.

## Evidencia y límites

Los cambios de autenticación y las pruebas se versionan en esta rama. La suite, el typecheck, el build, los flujos E2E con proveedor de correo, la configuración de staging y los checks remotos deben ejecutarse en el entorno autorizado antes de afirmar que la deuda está cerrada.


## Isabella / agent runtime: capability policy increment (2026-12-13)

**Implemented in this branch:** `lib/isabella/agent-capability-policy.ts` defines a versioned, immutable capability registry and a deterministic fail-closed evaluator. `tests/agent-capability-policy.test.mjs` covers unknown IDs, authentication, purpose, scope, default-off rollout, environment boundaries, explicit approval and the permanently unavailable shell capability.

**Boundary:** this is a policy primitive with limited route integration, not a complete agent runtime. It is enforced on internal `POST orion/search`, `POST mnemos/verify`, and `GET mnemos/record/:id` after the internal bearer token check, with scopes/purpose assigned server-side. It does not execute tools, resolve end-user identity, load approvals from a trusted store, write BookPI events, sandbox code, or guarantee that all existing Isabella routes call it. The optional `enabledCapabilities` list is only safe when assembled server-side from a reviewed rollout configuration; never accept it from the client.

| Gap | Priority | Closure evidence |
|---|---|---|
| Policy evaluator not yet wired into every tool/connector dispatch path (only internal ORION search, MNEMOS verify, and MNEMOS record reads are guarded) | P0 | Inventory dispatch entry points; integration tests prove denied requests never call an adapter |
| Rollout and approval state not yet backed by trusted persistent policy/approval records | P0 | Authenticated approver identity, expiry/revocation, replay protection and durable decision evidence |
| No isolated tool execution runtime added by this increment | P0 before arbitrary execution | Isolated worker/sandbox with network/filesystem policy, timeout, cancellation and resource quotas |
| Decision events not yet connected to BookPI/MSR | P1 | Durable, redacted audit event with policy version, actor/tenant, capability, decision code and correlation ID |
| Hermes patterns require selective, license-aware adaptation | P1 | Feature-by-feature design review; no wholesale runtime or UI replacement |
| Model quality and scaling lack a TAMV benchmark manifest | P1 | Versioned held-out benchmark covering language, source grounding, citation quality, safety, latency and cost |

The new policy tests are not evidence that the full repository suite, typecheck, production build, PostgreSQL integration, remote CI, security scans or Vercel deployment have passed. These remain release gates and must be run against the candidate SHA.


## Auditoría operativa del corpus y CI — 2026-12-15

### Hallazgo P0: corpus Isabella no reproducible en el commit base

La ejecución de GitHub Actions sobre `main` (commit `98c3d32849586131ce008a31a0a84100efb83839`, run CI `49597643477`) reportó **1.422 pruebas aprobadas y una fallida de 1.423**. El fallo fue `tests/isabella-federation-nanolize.test.mjs:91`, en `el corpus ampliado responde con la sección pertinente`: el índice `data/isabella/corpus.json` no coincidía con `buildCorpus()`. Los metadatos de `README.md` estaban obsoletos respecto del archivo versionado y `AGENTS.md` es un artefacto de instrucciones que Next.js puede generar/reescribir durante la instalación o desarrollo.

**Corrección aplicada en la rama de auditoría:**
- Se retiró `AGENTS.md` del corpus de Isabella: las instrucciones generadas por el framework no son una fuente de conocimiento de producto/research estable y hacían que el resultado dependiera del estado local de Next.js.
- Se regeneró `data/isabella/corpus.json` a partir de los documentos versionados actuales, actualizando manifiesto SHA-256, longitudes UTF-8 y secciones de `README.md`.
- Se añadió una aserción para impedir que `AGENTS.md` vuelva a entrar silenciosamente al corpus.
- Se incorporó `pnpm isabella:corpus:check` como puerta explícita en CI para detectar una deriva futura.

**Estado de validación:** la corrección está versionada en la rama, pero hasta que la ejecución de CI sobre el nuevo SHA termine no debe declararse resuelta. La prueba de integración original permanece como evidencia del fallo del commit base.

### Estado de los demás checks conocidos del SHA base

| Control | Resultado observado | Interpretación |
|---|---|---|
| Suite principal | Fallida: 1 de 1.423 | Bloqueo reproducible descrito arriba. |
| Typecheck y build en el job principal | No ejecutados tras el fallo de tests | No equivalen a aprobación. |
| Escaneo de secretos | Aprobado | Comprueba las reglas cubiertas por ese workflow/commit. |
| CodeQL | Aprobado | Resultado de análisis estático de ese SHA. |
| Auditoría de dependencias de producción | Aprobada | No sustituye la revisión de avisos del commit nuevo. |
| Pruebas Python de gobernanza | Aprobadas | Sólo cubren la suite ejecutada. |
| Migraciones/replay safety PostgreSQL | Aprobadas | No prueba que la base de datos de producción esté migrada. |
| TTS ledger y pruebas C/ASan/UBSan de MSR-F | Aprobadas | Evidencia de los targets ejecutados, no del sistema completo. |
| Contrato de instalación de skill Auth0 | Aprobado | No demuestra que Auth0 tenga credenciales/configuración de producción. |
| Despliegue Vercel del commit base | Bloqueado por `build-rate-limit` | No existe nueva verificación del despliegue del SHA candidato. |

### Brechas que continúan abiertas

1. **P0 — Validación de release:** deben pasar tests, TypeScript y build en el mismo SHA, y el despliegue debe dejar de estar bloqueado por la cuota de Vercel.
2. **P0 — Evidencia de staging/producción:** no volver a utilizar el smoke de un commit anterior como prueba del candidato actual; mantener commit, URL y fecha en cada registro.
3. **P1 — Borrado/retención de cuenta:** sigue pendiente la decisión de privacidad, el flujo de solicitud, anonimización y pruebas de irreversibilidad.
4. **P1 — OpenAPI:** falta mantener gate por cada nuevo Route Handler, método, autorización y esquema de error; el inventario estático no demuestra integración externa.
5. **P1 — Runtime de agentes:** la política de capacidades aún no constituye sandbox de ejecución, almacenamiento confiable de aprobaciones ni un flujo de eventos BookPI/MSR completo.
6. **P1 — Operación:** falta evidencia de restauración de backups, alertas, aislamiento multi-tenant de ML y pruebas E2E con proveedores/secretos reales.

La métrica existente de preparación de repositorio debe seguir separada del estado del release. El porcentaje de preparación sólo sube si cambia la rúbrica y su evidencia; un commit, un documento o un test escrito no es por sí mismo una prueba de producción.


## Estado de CI actualizado — 2026-12-15, SHA `921ea92`

CI #539 finalizó en éxito: **1.427 pruebas aprobadas, 0 fallidas; TypeScript estricto aprobado; build de producción aprobado**. Pasaron asimismo la comprobación del corpus reproducible, la presentación generada, el registro de puertas, PostgreSQL/replay safety, TTS, GovCard, Auth0 skill, auditoría de dependencias y MSR-F edge con sanitizadores.

La deuda P0 inmediata del corpus y el import TS `QuorumCert` sin uso se cerraron en el candidato ensayado. Los artefactos de presentación y corpus ahora tienen una cadena explícita `pnpm derived:build` / `pnpm derived:check`; CI los valida en el orden correcto.

**Avance registrado:** 75 % (3 de 4 puertas críticas) sobre el SHA ensayado; el cuarto control permanece bloqueado por el segundo proyecto Vercel `tamv-online-open-science` con `build-rate-limit`. El marcador independiente de preparación del repositorio sigue en 65 % verificado. No son métricas intercambiables, y el repositorio no se considera listo para producción integral hasta que el despliegue quede disponible y verificado.

La auditoría sigue dejando como trabajo P1: pruebas E2E con proveedores/credenciales reales, backups restaurados y alertas ensayadas, aislamiento de ML multi-tenant, borrado/retención/anonimización de cuenta, y un contrato OpenAPI por método/ruta no GET. Las tres colisiones legacy de secuencias 0016, 0017 y 0031 continúan documentadas; no se deben reescribir migraciones históricas aplicadas.


## Resultado más reciente — CI #556/#557, 2026-12-15

Para el SHA `38c4b7d9348588f42435a412d1e1e20a1a1c5f5d`, el CI completo y el CI de pull request terminaron en éxito: **1.428 pruebas aprobadas, cero fallidas; TypeScript y build de producción aprobados**. Presentación generada, corpus reproducible, registro de puertas y readiness scorecard pasan en su forma canónica. También pasaron dependencia, PostgreSQL/replay safety, GovCard, TTS, Auth0 y MSR-F edge con sanitizadores; secret scanning y licencia/SBOM están en éxito. CodeQL #373 continúa sin conclusión y no se da por aprobado.

**Avance registrado:** 75 % (3/4 puertas críticas de release) sobre el SHA probado; 65 % permanece como preparación verificada del repositorio. No son métricas equivalentes.

El principal bloqueo abierto es el despliegue Vercel: los checks de ambos proyectos fallan por `build-rate-limit` y la conexión Vercel autorizada no ofrece una URL vinculada a este repositorio/commit para verificar de extremo a extremo. Resolver acceso/cuota/enlace y verificar la URL del SHA esperado es obligatorio antes de declarar el release integral. Las colisiones históricas de migración 0016, 0017 y 0031 permanecen documentadas y no deben modificarse retroactivamente.


## Actualización CodeQL y release — 2026-12-15T17:50:07.761Z

CodeQL #373 concluyó en **éxito** ([evidencia]( https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions/runs/49606283308 )); Secret scanning y License/SBOM también están aprobados. En CI #556/#557, el SHA evaluado pasó 1.428 pruebas, TypeScript estricto, build de producción y validaciones de artefactos. La puntuación de release sigue en **75 % (3/4)**, mientras que la preparación del repositorio sigue en **65 %** bajo su rúbrica original. El bloqueo pendiente es Vercel: `build-rate-limit` impide verificar el despliegue integral. No se debe declarar producción total hasta contar con una URL efectiva y un despliegue correspondiente al SHA esperado.

## Reducción de deuda CITEMESH y colisión 0048 — 2026-12-18

Revisión local integrada sobre el `main` que ya incluye las correcciones de rutas CITEMESH, el helper `lib/citemesh/sfu-origins.ts`, el portal y la reparación/registro de la colisión 0048. Este incremento conserva ese trabajo y añade:

- **Documentación de migraciones:** `docs/database/migrations.md` documenta la colisión legada 0048 (`0048_citemesh_native_media_mesh.sql` y `0048_notification_preferences_email_outbox.sql`), elevando a cuatro los prefijos legados documentados, y registra que el SQL CITEMESH se reparó conservando nombre e identidad. El inventario incluye las migraciones 0051–0053. Si `public.tamv_schema_migrations` contiene `0048_citemesh_native_media_mesh.sql` con otro SHA-256, hay que detener el despliegue y reconciliar el historial con respaldo aprobado.
- **Secreto de malla SFU:** `services/citemesh-sfu/src/server.mjs` exige `CITEMESH_MESH_SHARED_SECRET` (32+ caracteres) cuando `CITEMESH_MESH_PEERS_JSON` no está vacío. La variable faltaba en `services/citemesh-sfu/.env.example` y en `docker-compose.citemesh.yml`; se añadió a ambos y se documentó en `docs/architecture/citemesh-native-media-mesh-v1.md`.
- **CI SFU:** nuevo `.github/workflows/citemesh-sfu-ci.yml` que ejecuta el contrato CITEMESH, las pruebas de migración/OpenAPI y `check`, `build` y `test` del paquete SFU con Node 24.
- **Contrato y documentación CITEMESH:** `tests/citemesh-native-runtime-contract.test.mjs` comprueba que el secreto de malla se documenta y reenvía; `docs/architecture/citemesh-native-media-mesh-v1.md` amplía la documentación existente con estado verificable, identidad de migración 0048, allowlist `CITEMESH_SFU_ORIGINS`, heartbeat `CITEMESH:INTERNAL:V1`, configuración, verificación y límites, y se añade a `SOURCES` del corpus.
- **Derivados:** `data/isabella/corpus.json` regenerado y `.isabella-drift.json` sincronizado con el árbol de `services/isabella` de `main` (1941 archivos).

**Límites:** las pruebas son locales y estáticas/contractuales; no se aplicó SQL en PostgreSQL real, no se desplegaron nodos SFU ni se probó conectividad WebRTC/SRTP entre navegadores o regiones, y el workflow remoto de GitHub Actions no se ejecutó para este cambio. `audit:gaps --strict` termina con código 0 y mantiene los cuatro avisos medios de colisiones legadas documentadas (0016, 0017, 0031 y 0048) y dos avisos informativos del asset generado en build.
