# Estudio de caso académico: TAMV Online Network

**Fecha de observación:** 2026-12-27  
**Repositorio analizado (principal):** `https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network.git` (remoto `anubis`)  
**Commit observado:** `a161fc81` (rama local de trabajo `isabella-wiring`, basada en `anubis/main`)  
**Método:** inspección directa de código, configuración, pruebas, migraciones, workflows y documentación del repositorio. No se ejecutó despliegue ni se validaron credenciales/servicios externos. No se leyeron archivos de recovery codes.

> Nota de evidencia: este documento separa **declarado** (README/docs), **especificado** (contratos/esquemas), **implementado** (código en repo), **probado** (tests/gates ejecutados o tests existentes), **desplegado/operado** (requiere evidencia de entorno) y **desconocido** (sin prueba verificable). No afirma certificación, cumplimiento legal, SSAC, producción ni soberanía técnica efectiva sin evidencia independiente.

## Resumen ejecutivo (tres públicos)

| Público | Qué puede concluir con evidencia actual | Qué no debe concluir |
|---|---|---|
| Evaluadores académicos | TAMV es un monorepo de software con ambición civilizatorio-institucional: Next.js + TypeScript + PostgreSQL + servicios auxiliares (TOIP, MSR, Isabella, latido-g, tamv-sonic, tamv-enterprise). Hay artefactos verificables de ingeniería (246 rutas API, 101 páginas, 72 migraciones, 337 archivos de test, 18 workflows). | Que el sistema esté validado científicamente, desplegado en producción, sea soberano en sentido operativo pleno o cumpla sus metas civiles por el solo hecho de declararlas. |
| Posibles colaboradores | Hay superficie real para contribuir: APIs, pruebas, contratos, docs, CI, módulos Isabella/TOIP/MSR, gates de seguridad/drift/env. El proyecto ya usa convenciones de evidencia (`UNVERIFIED`, fail-closed, gates). | Que toda capacidad nombrada en README esté lista para uso externo; varias áreas dependen de DB, secretos, proveedores o infraestructura no verificada en esta inspección. |
| Público general | TAMV se presenta como red/plataforma para memoria, gobernanza, investigación, comunidad y servicios digitales con Isabella como asistente/gobernanza. En código hay una base amplia y piezas funcionales locales (UI, rutas, validación, tests). | Que “80% fase 0.8”, producción, certificación o impacto territorial estén comprobados por este análisis. |

## 1. Objeto y método

### 1.1 Objeto
Caso de estudio técnico-documental del repositorio TAMV Online Network, con foco en: identidad del proyecto, arquitectura, capacidades implementadas, capacidades declaradas no verificadas, estado de Isabella y viabilidad de colaboración.

### 1.2 Cadena de evidencia
Se usa una cadena de madurez:

1. **Declarado**: README, manifiestos, docs de visión.
2. **Especificado**: esquemas, contratos, OpenAPI, migraciones, ADR/docs de arquitectura.
3. **Implementado**: código fuente y rutas presentes en el commit.
4. **Probado**: existencia/ejecución de tests y gates.
5. **Operado/desplegado**: requiere logs de despliegue, entorno, monitoreo, DB real, usuarios reales o auditoría externa (no disponible aquí).
6. **Verificado externamente**: revisión independiente/auditoría/certificación (no disponible aquí).

### 1.3 Evidencia recolectada (observado)
- HEAD: `a161fc81`.
- Historial: 3638 commits (historial git local observado).
- Estructura: 101 `page.tsx`, 246 `route.ts` en `app/api`, 72 migraciones SQL, 337 archivos `*.test.*`, 18 workflows GitHub.
- Servicios: `citemesh-sfu`, `federation-node`, `isabella`, `latido-g`, `tamv-enterprise`, `tamv-sonic`, `toip`.
- Gates ejecutados en esta sesión (local): `typecheck` OK; `security:secrets` OK; `env:check` OK; `isabella:drift` OK (1942 archivos coinciden con manifiesto); pruebas focalizadas de Isabella/TOIP pasaron (ver sección 5).

## 2. Qué es TAMV (declarado vs. observado)

### 2.1 Declarado (README/docs)
El README presenta TAMV como “infraestructura civilizatoria”, “plataforma digital soberana”, proyecto LATAM/México (Real del Monte, Hidalgo), con narrativa de memoria, gobernanza, economía ética, XR/4D, MSR/BookPI, Isabella AI y protocolo TCEP. También contiene métricas de madurez autodeclaradas (ej. “scores”, “fase 0.8”), enlaces y claims de ecosistema.

### 2.2 Observado en código
El repositorio implementa una aplicación web Next.js (App Router) con dominio amplio:
- **Producto web**: páginas públicas (`/`, `/filosofia`, `/civilizacion`, `/memorial`, `/proyectos`, `/personas`, `/maestro`, `/sala`, `/isabella`, `/api-docs`, etc.).
- **Dominios funcionales**: auth/sesión, foro, comunidad, chat, enciclopedia, investigación, marketplace, pagos/checkout, gobernanza, auditoría, MSR/BookPI, TOIP, XR, TTS, HuggingFace, agent sessions, federation.
- **Persistencia**: esquema/migraciones PostgreSQL (72 SQL).
- **Gobernanza técnica**: gates de drift, secretos, env, readiness, CROWN, skills.

**Lectura académica:** la amplitud del repo confirma ambición de plataforma; no confirma por sí sola completitud operativa. La distancia entre “declarado” y “operado” debe medirse por pruebas reproducibles y despliegue.

## 3. Arquitectura observada

| Capa | Evidencia | Estado |
|---|---|---|
| Frontend/App Router | `app/`, `components/`, 101 páginas | Implementado |
| API HTTP | `app/api/**/route.ts` (246 rutas) | Implementado (superficie amplia) |
| Datos | `migrations/` (72), `lib/db*`, rutas con DB/rate-limit | Especificado/implementado; operación DB no verificada aquí |
| Identidad/acceso | auth helpers, PAT, sesiones, roles/guards en rutas | Implementado; seguridad real depende de configuración |
| Gobernanza | `lib/governance`, CROWN, checks, decision logs | Implementado parcialmente/heterogéneo |
| Isabella | `lib/isabella/*`, `app/api/isabella/*`, `app/api/v1/isabella/*`, `components/isabella/*` | Implementado parcial con cableado local (ver sección 4) |
| TOIP | `lib/toip/*`, `services/toip/*`, rutas `/api/v1/toip/*`, docs | Implementado y con tests específicos |
| MSR/BookPI | rutas `/api/v1/msr`, `/api/v2/msr`, `tamv-msr/` | Implementado en código; operación distribuida no verificada |
| Federación | rutas `/api/v1/federation/*`, `services/federation-node` | Implementado/especificado; topología real no verificada |
| Servicios auxiliares | `services/latido-g`, `services/citemesh-sfu`, `tamv-sonic`, `tamv-enterprise` | Presentes en repo; despliegue/uso real no verificado |

## 4. Isabella: caso dentro del caso

### 4.1 Qué es Isabella en este repo
Isabella aparece como subsistema de asistencia/gobernanza/orquestación con varias superficies:
- UI: `/isabella`, consola, chat, búsqueda, workbench CERO.
- API: `/api/isabella/ask`, `/api/isabella/chat`, `/api/isabella/search`, `/api/isabella/orchestrate`, `/api/isabella/status`, `/api/public/ask`, y árbol `/api/v1/isabella/*`.
- Núcleo: `lib/isabella/*` (LUMEN/gobernanza, answer/corpus, model gateway, federation, mission store, HAAL, cognitive, hypercore bridge, MLOps, academic bridge, etc.).

### 4.2 Implementado y probado en esta inspección
- **Probado localmente:** `tests/isabella-orchestrator.test.mjs` 3/3 pass; `tests/isabella-public-ask.test.mjs` y `tests/isabella-api.test.mjs` y políticas de rate-limit relacionadas pasaron en corrida focalizada (14/14 pass).
- **Cableado nuevo (este commit):** orquestador determinista `lib/isabella/orchestrator.ts` conecta LUMEN + ruteo + respuesta extractiva de corpus + federación/capacidades + estado de misión/modelo; expuesto por `/api/v1/isabella/orchestrate` y `/api/v1/isabella/wiring`; `/api/isabella/status` conserva contrato y añade `wiring`; consola añade modo local gobernado.
- **Drift:** `isabella:drift` OK (1942 archivos, sin deriva de `services/isabella/`).

### 4.3 Funcional (local, evidencia de código/pruebas)
- Búsqueda/respuesta local sobre corpus (extractiva, determinista).
- Evaluación de gobernanza LUMEN (contrato en código).
- Consulta pública multilingüe (`/api/public/ask`) con allowlist de idioma y rate limit (según código/tests).
- Status/wiring de Isabella con estado observable local.
- Orquestación local determinista sin red.

### 4.4 Parcial / dependiente de entorno (no verificado aquí)
- Chat federado/gateway externo: depende de configuración, sesión, políticas M.U.O., proveedor/modelo, colas/nodos F5.
- Persistencia de misiones en DB: modo `db` requiere `DATABASE_URL`/PostgreSQL.
- MLOps/train/review/predict: rutas y contratos existen; operación real depende de tokens, DB y workers.
- LATIDO-G/hypercore sidecar: integración presente; disponibilidad operativa no verificada.

### 4.5 No demostrado por esta inspección
- Autonomía general, conciencia, “IA soberana” como capacidad probada.
- Producción estable, latencia/SLA, seguridad externa auditada.
- Corrección jurídica/ética certificada.

## 5. Qué está funcional y qué no (matriz honesta)

| Área | Declarado | Implementado (código) | Probado (esta sesión) | Desplegado/operado | Juicio |
|---|---:|---:|---:|---:|---|
| Web App Router / páginas | Sí | Sí (101) | No build E2E completo | Desconocido | Implementado |
| API REST amplia | Sí | Sí (246) | Parcial por tests focalizados | Desconocido | Implementado/parcial |
| TOIP verificación/contrato | Sí | Sí | Sí (18/18 TOIP focalizados) | Desconocido | Probado localmente |
| Isabella orquestación local | Parcial | Sí | Sí (3/3) | Desconocido | Probado localmente |
| Isabella chat federado/modelo externo | Sí | Sí (rutas) | No (requiere env/credenciales/servicios) | Desconocido | No verificado |
| PostgreSQL/migraciones en runtime | Sí | Sí (72 migraciones) | No (sin DB) | Desconocido | No verificado |
| MSR/BFT distribuido | Sí | Código/docs presentes | No red distribuida real | Desconocido | Especificado/implementado parcial |
| Federación multi-nodo real | Sí | Código/rutas/compose | No | Desconocido | No verificado |
| Seguridad de secretos | Sí | Gate `security:secrets` | Sí (OK) | N/A | Probado (estático) |
| Deriva Isabella | Sí | Manifest + script | Sí (OK) | N/A | Probado |
| Cumplimiento legal/SSAC/certificación | A veces sugerido en docs | No evidencia técnica suficiente | No | No | No demostrado |

## 6. Calidad técnica observable

### Fortalezas
- **Trazabilidad de ingeniería**: tests abundantes, workflows CI, migraciones versionadas, scripts de checks.
- **Disciplina de riesgo**: fail-closed en varias rutas, rate limiting, validación de payloads, gates de secretos/env/drift.
- **Separación de dominios**: Isabella, TOIP, MSR, gobernanza, foro, comunidad, investigación.
- **Evidencia interna de madurez**: el propio repo distingue estados (`UNVERIFIED`, readiness, reportes).

### Deuda/riesgos
- **Brecha README-realidad**: lenguaje aspiracional puede inducir sobrelectura si no se lee con evidencia.
- **Dependencia de entorno**: muchas capacidades “funcionales” solo en código requieren DB/keys/infra.
- **Complejidad de superficie**: 246 rutas y múltiples servicios aumentan costo de auditoría y regresión.
- **Heterogeneidad**: partes maduras conviven con prototipos/contratos parciales.
- **Seguridad operacional**: secretos no detectados por patrón no implica seguridad total; faltan pruebas de despliegue/amenaza real.

## 7. Implicaciones por audiencia

### Evaluadores académicos
Evaluar TAMV como **artefacto sociotécnico en desarrollo**: aportar marco de evaluación por evidencia (reproducibilidad, pruebas, trazabilidad, gobernanza, seguridad, operación). Evitar juicio binario “existe/no existe”; usar niveles de madurez.

### Posibles colaboradores
Entradas de alto valor:
- pruebas de integración con DB efímera/CI para rutas críticas;
- endurecimiento de contratos OpenAPI vs. rutas reales;
- documentación de “funciona local / requiere env / no verificado”;
- observabilidad y runbooks reproducibles;
- reducción de claims no verificables en docs públicas.

### Público general
Mensaje responsable: TAMV es un proyecto real de software con base amplia y visión territorial/civilizatoria; algunas piezas funcionan localmente y tienen pruebas, pero no todo lo descrito está operativo o certificado.

## 8. Conclusión

TAMV Online Network es **un monorepo ambicioso y técnicamente sustancial**. La evidencia del commit analizado respalda que existe una implementación real (web, API, datos, pruebas, servicios, Isabella/TOIP/MSR) y una cultura emergente de controles técnicos. La evidencia **no** respalda, por sí sola, afirmaciones de producción certificada, soberanía operativa plena o cumplimiento total de la visión civilizatoria.

La evaluación más defendible es: **proyecto de plataforma soberanista en fase de integración avanzada, con componentes locales probados y múltiples capacidades dependientes de entorno aún no verificadas**. Para subir de nivel académico y de confianza pública, el siguiente paso no es ampliar narrativa, sino publicar evidencia reproducible: despliegue de referencia, matriz de pruebas por capacidad, trazas operativas, auditorías de seguridad y límites explícitos en la documentación pública.