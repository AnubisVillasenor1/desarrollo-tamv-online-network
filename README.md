<div align="center">

<img src="./public/tamv-official.jpg" alt="Logotipo de TAMV Online Network" width="240" />

<h1>TAMV ONLINE NETWORK</h1>

<p><strong>Tecnología Avanzada Mexicana Versátil · Infraestructura Digital Soberana y Ciencia Abierta</strong></p>

<p><code>Arquitectura de 7 Federaciones (F1–F7; modelo documentado)</code> · <code>Gobernanza Isabella con políticas fail-closed</code> · <code>Trazabilidad criptográfica MSR / BookPI</code></p>

</div>

| Identidad científica y persistencia | Repositorios e indexación abierta | Ecosistema, herramientas y licencias |
| :--- | :--- | :--- |
| [![ORCID](https://img.shields.io/badge/ORCID-0009--0008--5050--1539-0B0D11?style=flat-square&logo=orcid&logoColor=38B7A6)](https://orcid.org/0009-0008-5050-1539) <br> [![ISNI](https://img.shields.io/badge/ISNI-0000000531699229-0B0D11?style=flat-square&logoColor=D6A54A)](https://isni.org/isni/0000000531699229) <br> [![Frontiers Loop](https://img.shields.io/badge/Frontiers_Loop_ID-3117809-0B0D11?style=flat-square&logoColor=38B7A6)](https://loop.frontiersin.org/people/3117809) <br> [![DataCite](https://img.shields.io/badge/DataCite-DOI_Metadata_Registry-161B22?style=flat-square&logoColor=D6A54A)](https://datacite.org) | [![Zenodo](https://img.shields.io/badge/Zenodo-10.5281%2Fzenodo.19411506-0B0D11?style=flat-square&logo=zenodo&logoColor=38B7A6)](https://doi.org/10.5281/zenodo.19411506) <br> [![Zenodo DOI](https://img.shields.io/badge/Zenodo_DOI-10.5281%2Fzenodo.23034325-161B22?style=flat-square&logo=zenodo&logoColor=D6A54A)](https://doi.org/10.5281/zenodo.23034325) <br> [![OpenAIRE link](https://img.shields.io/badge/DOI_referenciado-10.5281%2Fzenodo.19564367-161B22?style=flat-square&logoColor=38B7A6)](https://doi.org/10.5281/zenodo.19564367) <br> [![OSF](https://img.shields.io/badge/OSF-10.17605%2FOSF.IO%2FT3WMY-0B0D11?style=flat-square&logo=osf&logoColor=D6A54A)](https://doi.org/10.17605/OSF.IO/T3WMY) <br> [![OSF](https://img.shields.io/badge/OSF-10.17605%2FOSF.IO%2FP68BC-161B22?style=flat-square&logo=osf&logoColor=38B7A6)](https://doi.org/10.17605/OSF.IO/P68BC) <br> [![Figshare](https://img.shields.io/badge/Figshare-32098846-0B0D11?style=flat-square&logo=figshare&logoColor=38B7A6)](https://doi.org/10.6084/m9.figshare.32098846) <br> [![Figshare](https://img.shields.io/badge/Figshare-33029609-161B22?style=flat-square&logo=figshare&logoColor=D6A54A)](https://doi.org/10.6084/m9.figshare.33029609) <br> [![alphaXiv](https://img.shields.io/badge/alphaXiv-Research_Corpus-0B0D11?style=flat-square&logoColor=D6A54A)](https://alphaxiv.org) | [![Portal TAMV](https://img.shields.io/badge/Portal-TAMV_Online_Network-0B0D11?style=flat-square&logo=vercel&logoColor=38B7A6)](https://desarrollo-tamv-online-network.vercel.app) <br> [![AI Lounge](https://img.shields.io/badge/AI_Lounge-TAMV_Profile-161B22?style=flat-square&logoColor=D6A54A)](https://lounge.ai/@tamvonline) <br> [![AI Lounge Invite](https://img.shields.io/badge/AI_Lounge-Invite_TAMVONLINE-0B0D11?style=flat-square&logoColor=38B7A6)](https://lounge.ai/join/TAMVONLINE) <br> [![Red Hat](https://img.shields.io/badge/Red_Hat-Developer_Sandbox_Reference-0B0D11?style=flat-square&logo=redhat&logoColor=EE0000)](https://developers.redhat.com) <br> [![Skills.sh](https://img.shields.io/badge/TAMV_Creator_Intelligence-41_skills_declared-161B22?style=flat-square&logoColor=38B7A6)](https://skills.sh) <br> [![Licensing](https://img.shields.io/badge/Licensing-Apache_2.0_%7C_CC_BY_4.0_%7C_scoped_data-0B0D11?style=flat-square&logoColor=D6A54A)](./LICENSES.md) |

> **Límite de estado y afiliación.** Los perfiles, DOI, enlaces de catálogo, insignias y referencias de plataformas facilitan la consulta; no constituyen por sí solos revisión por pares, certificación, acreditación, respaldo institucional, alianza comercial ni prueba de despliegue activo. Los DOI y registros que se enumeran abajo son referencias declaradas por el proyecto y sus metadatos deben comprobarse en sus páginas de destino antes de atribuirles un alcance específico. La disponibilidad del portal se debe verificar por separado. La integración no implica respaldo oficial de Frontiers, OpenAIRE, CERN, Red Hat, AI Lounge, Vercel, Supabase ni alphaXiv.


---

## Corte de análisis y veredicto

**Corte:** 20 de diciembre de 2026 (America/Mexico_City). **Base analizada:** `main` en `d354addf`, que incorpora, además del corte anterior (`07ce0e63`), el runtime durable de heartbeat federado firmado (#67), el Literary Intelligence Engine + BiblioGraph V3 (#68) y el kit de medios de marca con narración bilingüe (#69). Este corte corrige los tres checks rojos que dejó `d354addf` en GitHub Actions —colisión de secuencia de migraciones, presentación derivada desactualizada y defectos de sintaxis/tipos en módulos de Isabella fusionados con CI en rojo— y amplía la API interna de Isabella. Este README describe el árbol de ese corte y separa código, pruebas, integración y despliegue; no convierte una ruta, una migración, una imagen o un documento en evidencia de producción.

**Veredicto estricto:** TAMV tiene una base de código amplia, cableada y probada en múltiples frentes, pero **no está verificado como producción actual**. La preparación comprobable desde el repositorio es **65/100 (65 %)** según la rúbrica versionada; el despliegue verificado del SHA actual es **0/8 compuertas (0 %)** porque no consta proyecto Vercel accesible para este commit, CI integral verde del candidato, migraciones aplicadas a la base objetivo, secretos de producción validados, smoke en staging, smoke en producción del SHA actual, restauración de respaldo probada ni alertas/rollback ejercitados. Las cifras no se mezclan: cada porcentaje de este README declara numerador, denominador, fecha y alcance. Los incrementos de ML, medios, narración y gobernanza se verificaron con pruebas automatizadas y auditoría estática local; **no** se declara migración aplicada, secreto configurado, nodo federado vivo ni despliegue productivo.

La denominación oficial del ecosistema es **METAVERSO TAMV**. UTAMV funciona exclusivamente como academia y red de ciencia abierta: no opera como institución escolarizada con RVOE ni emite títulos o cédulas profesionales estatales. El modelo canónico es heptafederado, con siete federaciones F1–F7; coexisten perfiles históricos y operativos cuya equivalencia no está aprobada, por lo que este README identifica el perfil cuando importa.

## Novedades de esta actualización (20 de diciembre de 2026)

| Incremento | Qué incorpora | Dónde vive | Estado verificado |
|---|---|---|---|
| Kit de imágenes de marca | 4 artes oficiales en WebP optimizado, con texto alternativo bilingüe y descripción por voz: `IMG-22` banner institucional, `IMG-23` Tecnología con Historia, `IMG-24` TAMV Creator Intelligence, `IMG-25` Terrario digital | `public/brand/*.webp`, `components/tamv-section-media.tsx` | Publicadas y cubiertas por `tests/media-distribution-contract.test.mjs`; `pnpm media:check` en verde |
| Distribución de medios por sección | Inventario de 25 slots de imagen, 12 de video y 1 de audio; 21 imágenes y 1 video publicados; el resto permanece pendiente con guarda de integridad | `components/tamv-section-media.tsx`, `components/tamv-section-media.module.css` | Contrato de medios en verde; los slots pendientes no se rellenan con material fabricado |
| Narración bilingüe por sección e imagen | 46 rutas con guía de audio registrada en español e inglés; el componente lee por fragmentos, mantiene una sola narración activa y describe cada imagen a partir de su texto alternativo | `lib/section-audio-guides.ts`, `components/shared/section-audio-guide.tsx`, `components/shared/page-intro.tsx` | 6 pruebas en `tests/section-audio-guides.test.mjs` en verde |
| Puente de corpus Undermind | Adaptador fail-closed de exportación HTTPS a corpus de investigación JSONL con procedencia, SHA-256 por fragmento y `training.eligible: false`; recuperación léxica acotada en el chat de Isabella | `scripts/sync-undermind-live.mjs`, `lib/isabella/research-corpus.ts`, `app/api/isabella/chat` | Implementado y probado con fixtures; la conexión viva no está configurada ni verificada |
| Consentimiento legible y protección de menores | Página `/consentimiento-legible`, simulador de consentimiento, compuerta de protección de menores, enrutador de intención y ejecutor gobernado de herramientas de agente | `app/consentimiento-legible/page.tsx`, `app/api/governance/consent/preview/route.ts`, `lib/governance/*` | Cubierto por `tests/consent-simulator.test.mjs`, `tests/child-safety.test.mjs` y `tests/agent-governance-runtime.test.mjs` |
| Grafo de conocimiento 3D | Constelación de conocimiento y de capítulos de enciclopedia, y lienzo 3D del Observatorio HCU con controles accesibles | `components/knowledge/knowledge-graph-3d.tsx`, `components/knowledge/knowledge-constellation.tsx`, `components/encyclopedia/chapter-constellation.tsx`, `components/hcu/hcu-3d-canvas.tsx` | `tests/knowledge-graph-3d.test.mjs` y `tests/hcu-3d-stability.test.mjs` en verde; es visualización, no evidencia causal |
| Sonidos de notificación | Motor de sonido del foro con preferencias persistidas y catálogo de tonos seleccionables | `lib/notifications/sound-engine.ts`, `lib/notifications/sounds.ts`, `components/forum/notification-sound-settings.tsx`, `public/sounds/` | `tests/notification-sounds-contract.test.mjs` en verde; preferencias ligadas a la migración `0057` |
| Matriz de cobertura y evidencia | Registro canónico de cobertura de capacidades y documento maestro de auditoría | `config/coverage/tamv-capability-coverage.v1.json`, `docs/audits/TAMV-CAPABILITY-COVERAGE-MASTER-2026-12-18.md` | Validable con `pnpm coverage:check`; línea base de auditoría, no certificación |
| Archivo documental consultable | Índice de 256 documentos del repositorio público de documentación: metadatos, categorías, duplicados detectados y candidatos canónicos; búsqueda con filtros en `/archivo` y API con ETag | `data/archive/documentacion-total-tamv-online.v1.json`, `lib/archive/document-archive.ts`, `app/archivo`, `app/api/public/document-archive` | 8 pruebas en `tests/document-archive.test.mjs` en verde |
| Absorción operativa del atlas de referencia | Tubería `classify → relate → canon → redact` aplicada a los registros reales del repo; API pública y panel interactivo en `/atlas` | `lib/atlas/*`, `app/api/public/atlas-live`, `components/knowledge/live-atlas-panel.tsx`, `app/atlas` | 7 pruebas en `tests/live-atlas.test.mjs` en verde |
| Instantánea del orquestador | Contratos `AIStatus`, `EconomyBalance`, `BlockchainHeight` y `OrchestratorSnapshot` endurecidos; la altura se deriva de la evidencia federada persistida y los campos ausentes se reportan desconocidos | `lib/operations/orchestrator-snapshot.ts`, `app/api/v1/observability/orchestrator` | 5 pruebas en `tests/orchestrator-snapshot.test.mjs` en verde |

**Verificación local de esta corrida:** `pnpm typecheck` sin errores; `pnpm media:check` con `ok: true`; `pnpm derived:check` con presentación de 5 páginas y corpus de 1.855 documentos actualizados; `pnpm env:check` con 185 variables documentadas y 0 sin documentar; 12/12 pruebas de medios y narración en verde. Son cifras de esta corrida local y de este checkout.

### Estado de CI y reducción de deuda técnica (20 de diciembre de 2026)

**CI en `main` (`d354addf`) al abrir este corte:** de los checks requeridos, 3 estaban en rojo y el resto en verde (CodeQL, SBOM, auditoría de dependencias, escaneo de secretos, GovCard unified, MSR-F C, TTS ledger, contrato de instalación de skill Auth0 e Isabella CI). Fallos y causa raíz:

| Check fallido | Causa observada | Corrección en este corte |
|---|---|---|
| PostgreSQL migration bootstrap and replay safety | Dos archivos con prefijo `0058`: `0058_biblio_graph_v3.sql` y `0058_isabella_runtime_state.sql`; el plan falla cerrado ante una secuencia duplicada no listada | Se renumeró la migración más reciente a `0060_isabella_runtime_state.sql`, actualizando cabecera, inventario, comentario de esquema y prueba; no se amplió la allowlist de colisiones |
| Test, typecheck and build | Mismo conflicto de secuencia; además `lib/isabella/literary-engine.ts` tenía expresiones regulares con doble escape, propiedades de parámetro no ejecutables con `--experimental-strip-types` y una propiedad duplicada; `lib/isabella/biblio-graph/` repetía el patrón de propiedades de parámetro y tenía un cast inválido | Se corrigieron las seis causas: regex DOI, constructores con campos explícitos en Literary Engine y BiblioGraph, digest sin propiedad duplicada y cast explícito en el adaptador PostgreSQL |
| Typecheck and production build | Presentación derivada desactualizada (`pnpm presentation:check` fallaba) y los errores de tipos anteriores | Se regeneraron presentación y corpus con `pnpm derived:build`; `pnpm typecheck` queda sin errores |

**Merges recientes con impacto positivo verificable en reducción de deuda técnica** (revisados en el historial de `main`):

| PR | Cambio | Deuda que reduce |
|---|---|---|
| #69 | Kit de imágenes de marca, narración bilingüe y README actualizado | Retira placeholders de medios con inventario y contrato verificables; documenta límites |
| #68 | Literary Intelligence Engine + BiblioGraph V3 core | Sustituye prototipos por motor con validadores, auditoría encadenada, esquema PostgreSQL y pruebas; este corte corrige sus defectos de integración y expone su superficie ISA-API |
| #67 | Runtime durable de heartbeat federado firmado (Ed25519, anti-replay) | Cierra el heartbeat en memoria con nonces persistentes (migración `0060`) |
| #65 | Instalación reproducible, corpus, contrato de entorno y brief ejecutivo | Restaura `pnpm install --frozen-lockfile`, corpus y derivados en CI |
| #58 / #57 | Migración `0048` CITEMESH portable, runner atómico y allowlist SFU endurecida | Corrige SQL corrupto y reduce la superficie de ejecución del runtime CITEMESH |
| #56 | Registro confiable de políticas MSR y retención auditable (`0052`/`0053`) | Cierra `MSR-001` y `MSR-004`: resolución por versión+digest y borrado auditable |
| #55 | Continuidad de sesiones de agente (`0051`) | Unifica sesiones con lease y eventos durables |
| #51 / #50 / #48 | Federación fail-closed ante ledger o nodos corruptos y liveness persistente | Retira tolerancia silenciosa a configuración inválida |
| #36 | Auditoría completa, cableado y deuda técnica 2026-12-17 | Convierte hallazgos en correcciones de código y pruebas |

**Extensión de API de Isabella en este corte (deuda cerrada):** las primitivas de anclaje de evidencia, evaluación literal y verificación de ledger vivían sólo como librería. ISA-API (`/api/v1/isabella/*`, token interno) expone ahora `POST literary/anchor`, `POST literary/verify-anchor`, `POST literary/assess-claim` y `POST literary/ledger/verify`, declarados en `GET manifest` con `skill.literary` y límites explícitos (cuerpo ≤ 64 KiB, cita ≤ 20 000 caracteres, ≤ 500 eventos de ledger, `verifiedScientificTruth` siempre `false`). La suite nueva `tests/isabella-literary-api.test.mjs` cubre autenticación, anclaje, manipulación documental, evaluación conservadora, ledger alterado, entradas inválidas y cuerpo sobredimensionado. Detalle en [Literary Engine V2](docs/architecture/ISABELLA-LITERARY-ENGINE-V2.md).

**Verificación local de este corte:** `pnpm typecheck` sin errores; `pnpm derived:check` en verde (presentación y corpus de 1.863 documentos regenerados); `pnpm test` con 1777 pruebas, 1776 en verde y 1 omitida (smoke de red opt-in del motor literario); `pnpm build` completado; compuertas `env:check`, `media:check`, `coverage:check`, `evolution:check`, `isabella:ml:static-audit`, `release:gates`, `governance:audit-check`, `security:secrets`, `readiness:scorecard:check`, `deploy:verify:check` y `research:catalog:check` sin fallos. Ninguna de estas cifras acredita despliegue ni migración aplicada.

### Absorción operativa de los repositorios de referencia (20 de diciembre de 2026)

Se analizaron tres repositorios de `OsoPanda1` y su capacidad real se incorporó como código operativo dentro de este proyecto, no como documentación. El detalle vive en `lib/atlas/`, `lib/archive/` y `lib/operations/`.

| Repositorio | Capacidad absorbida | Implementación operativa en este repo | Pruebas |
|---|---|---|---|
| `tamv-core-atlas` | Tubería de ingesta: clasificar por reglas con confianza, relacionar por etiquetas con umbral y redactar credenciales antes de publicar | `lib/atlas/taxonomy.ts`, `lib/atlas/classify.ts`, `lib/atlas/relate.ts`, `lib/atlas/redact.ts`; composición determinista en `lib/atlas/live-atlas.ts` | `tests/live-atlas.test.mjs` |
| `heptafederate-heart-3f66f855` | Consistencia canónica (contradicciones por `contentId` y cúmulos) y contratos del orquestador | `lib/atlas/canon.ts`; `lib/operations/orchestrator-snapshot.ts`; `app/api/v1/observability/orchestrator` | `tests/live-atlas.test.mjs`, `tests/orchestrator-snapshot.test.mjs` |
| `DOCUMENTACION-TAMV-DM-X4-e-ISABELLA-AI` | Índice consultable de su acervo documental (en su mayoría `.docx`) y contratos OpenAPI de referencia | Archivo documental indexado en `data/archive/documentacion-total-tamv-online.v1.json`; `app/archivo`; `app/api/public/document-archive` | `tests/document-archive.test.mjs` |

Cableado nuevo y verificable:

- `GET /api/public/atlas-live`: atlas vivo con clasificación de los 38 repositorios del catálogo público (8 contractuales + 30 descubiertos), 17 relaciones ponderadas, 20 deudas canónicas detectadas y 0 coincidencias de credenciales; ETag, `304` condicional y `Access-Control-Allow-Origin: *`. Falla cerrada (`503 LIVE_ATLAS_INVALID`) si no pasa `validateLiveAtlas`.
- Panel `/atlas#atlas-vivo`: renderizado en servidor y explorado en cliente con filtros por categoría y texto accesibles (`aria-pressed`, `aria-live`).
- `GET /api/v1/observability/orchestrator`: instantánea operativa con configuración de IA (`loadModelConfig`), liveness federada persistida (`readFederationRuntimeStatus`) y altura de evidencia; sin base de datos publica `null`/`unknown`, nunca cifras inventadas.
- `GET /api/public/document-archive` y `/archivo`: archivo documental con búsqueda normalizada, filtros y enlaces al origen.

Límites: el atlas clasifica por reglas sobre metadatos; no audita el código de los repositorios ni certifica licencias. La consistencia canónica señala deuda documental y no elige la versión correcta. La instantánea del orquestador no mide disponibilidad del proveedor de IA ni saldo económico (el saldo queda `unmeasured` mientras no exista una fuente persistida).

## Identidad visual, imágenes de marca y narración

Las cuatro imágenes de marca viven en `public/brand/` en WebP optimizado y se montan con el componente de medios por sección, que exige texto alternativo bilingüe, fuente y licencia declaradas:

![Banner institucional de TAMV Online Network con globo terráqueo, brújula, libros y valores institucionales](./public/brand/tamv-online-network-banner.webp)

| Slot | Archivo | Sección donde se publica | Lectura |
|---|---|---|---|
| `IMG-22` | `public/brand/tamv-online-network-banner.webp` | Quiénes somos | Banner institucional con los valores: verificación total, red colaborativa, innovación continua y soberanía digital |
| `IMG-23` | `public/brand/tamv-tecnologia-con-historia.webp` | Orígenes | Cartel «Tecnología con Historia» con los módulos Isabella AI, LATAMV 2.0, Web3 y Blockchain, DeSci, RDM Digital y Federaciones F1–F7 |
| `IMG-24` | `public/brand/tamv-creator-intelligence-skills.webp` | Auditoría Creator | Cartel de TAMV Creator Intelligence publicado en skills.sh: 41 habilidades especializadas, IA gobernada y escrutinio técnico |
| `IMG-25` | `public/brand/tamv-digital-terrarium.webp` | Arquitectura | Terrario digital: representación visual del ecosistema, sin valor de medición |

![Cartel Tecnología con Historia de TAMV Online Network con busto clásico, globo terráqueo y Real del Monte](./public/brand/tamv-tecnologia-con-historia.webp)

- Cada imagen publicada es también un botón de narración: el componente `SectionAudioGuide` variante `image` describe la imagen a partir de su texto alternativo, por fragmentos, con voz del navegador y deteniendo cualquier narración anterior.
- El inventario de medios se comprueba con `pnpm media:check` (25 slots de imagen, 12 de video, 1 de audio) y con `tests/media-distribution-contract.test.mjs`. Los slots sin material verificado permanecen pendientes de forma deliberada: no se fabrican retratos, capturas, audios ni videos como evidencia.
- La presentación ejecutiva (`docs/presentation/tamv-executive-brief.html` y `.md`, 5 páginas) se regenera con `pnpm presentation:build` y se verifica con `pnpm presentation:check`; no presenta cifras no verificadas como hechos.

### Narración por sección

`lib/section-audio-guides.ts` registra **46 rutas** con guía de audio en español e inglés. `components/shared/section-audio-guide.tsx`:

- busca la guía con `findSectionAudioGuide(pathname)`, tolerando barras finales, consultas y rutas dinámicas (`/proyectos/:id`, `/investigacion/:tema`, `/citemesh/rooms/:roomId`);
- divide el texto en fragmentos (`splitNarration`) para leerlo con `speechSynthesis`;
- mantiene una sola narración activa y ofrece «Detener audio»;
- se monta automáticamente desde `PageIntro` con `registeredGuide`, por lo que toda página que use `PageIntro` hereda su guía.

## Navegación rápida

| Necesito… | Empieza aquí |
|---|---|
| Entender arquitectura y estado real | [Referencia técnica detallada](docs/overview/technical-reference.md) |
| Encontrar documentación canónica | [Índice de documentación](docs/README.md) |
| Instalar y validar localmente | [Inicio rápido](#inicio-rápido) |
| Revisar porcentajes y bloqueos | [Avance real y rúbricas](#avance-real-y-rúbricas-de-producción-y-despliegue) |
| Revisar imágenes de marca, medios y narración | [Identidad visual, imágenes de marca y narración](#identidad-visual-imágenes-de-marca-y-narración) |
| Operar las siete federaciones | [Runtime heptafederado v2](docs/architecture/tamv-heptafederation-runtime-v2.md) · [Reconciliación federada](docs/architecture/federation-reconciliation.md) · [Registro canónico v2](docs/architecture/federation-canonical-registry-v2.md) |
| Revisar Isabella, ML y gobernanza | [Gobernanza Isabella](docs/architecture/isabella-governance-core.md) · [ML nativo](docs/architecture/isabella-native-ml-runtime.md) · [MLOps soberano](docs/architecture/isabella-mlops-governance.md) · [SVP y auditoría estática](docs/architecture/isabella-svp-static-audit.md) |
| Revisar el puente de investigación Undermind | [Puente Undermind y corpus de Isabella](docs/research/undermind/LIVE-SYNC-AND-ISABELLA-CORPUS.md) · [Registro de afirmaciones](docs/research/undermind/CLAIM-LEDGER-IMPLEMENTATION.md) |
| Revisar cobertura y auditoría de capacidades | [Matriz maestra de cobertura](docs/audits/TAMV-CAPABILITY-COVERAGE-MASTER-2026-12-18.md) |
| Revisar MSR y BookPI | [MSR v2](docs/architecture/msr-v2.md) · [API transaccional](docs/architecture/msr-v2-transactional-api.md) · [Estado MSR-F](docs/architecture/msr-f-v2-estado-2026-12-12.md) |
| Revisar adjuntos implementados | [Implementación de adjuntos](docs/adjuntos-implementacion-2026-12-13.md) |
| Consultar migraciones | [Contrato de migraciones](docs/database/migrations.md) |
| Revisar preparación y release | [Marcador de preparación](docs/production/readiness-scorecard.md) · [Seguridad y release](docs/security/release-readiness.md) |
| Explorar conocimiento | [Enciclopedia](docs/encyclopedia/README.md) · [Comunidad y foro](docs/community/foro-tamv.md) |
| Licencias y contribución | [Licencias y atribución](LICENSES.md) · [Contribución](CONTRIBUTING.md) · [Política de seguridad](SECURITY.md) |

## Qué es METAVERSO TAMV

METAVERSO TAMV es una infraestructura digital soberana y de ciencia abierta nacida en Real del Monte (Mineral del Monte), Hidalgo, México. Este repositorio contiene la aplicación web institucional y comunitaria, APIs, identidad, investigación, enciclopedia, foro, Isabella, gobernanza LATAMV, evidencia MSR/BookPI, runtime heptafederado, CITEMESH, HCU, notificaciones, marketplace, medios de marca, narración accesible, datos, migraciones, servicios auxiliares, pruebas y documentación.

No es, por el solo hecho de existir este código:

- una universidad escolarizada ni una emisora de títulos estatales;
- una blockchain pública, una red de validadores activa o un sistema de consenso distribuido verificado;
- un modelo fundacional propio entrenado y desplegado;
- una pasarela de pagos activa ni un marketplace comercial operativo;
- una certificación, acreditación, revisión por pares o respaldo de las plataformas enlazadas en las insignias;
- una producción verificada del SHA actual.

## Análisis total del árbol actual

Conteos estáticos del árbol al corte del 20 de diciembre de 2026, excluyendo `.git`, `node_modules` y `.next`. Son inventario, no porcentaje de funcionamiento.

| Superficie | Conteo observado | Lectura correcta |
|---|---:|---|
| Archivos versionados en el árbol analizado | 4.272 | Tamaño del monorepo; incluye un servicio Isabella vendorizado muy grande |
| Páginas Next.js (`app/**/page.tsx`) | 90 | Superficies de interfaz declaradas en rutas |
| Route Handlers (`app/api/**/route.ts`) | 196 | Endpoints implementados como archivos; no todos tienen prueba de ejecución |
| Componentes React en `components/` | 159 archivos `.tsx` | Biblioteca de interfaz; conexión y uso varían por componente |
| Módulos TypeScript en `lib/` | 320 archivos `.ts`/`.tsx` | Dominio, seguridad, datos, gobernanza y servicios internos |
| Migraciones SQL | 64 archivos, numeración 0000–0060 | Esquema versionado; no prueba aplicación en producción |
| Archivos de test raíz | 272 `tests/*.test.mjs` | Inventario de suites; el número de casos depende de la corrida |
| Documentos Markdown en `docs/` | 314 | Especificaciones, auditorías, contratos y runbooks |
| Claves en `.env.example` | 186 nombres únicos | Contrato de configuración; no prueba valores productivos |
| Workflows GitHub | 16 | CI, CodeQL, secretos, licencias, Isabella, PQC, Vercel y otros |
| Servicios en `services/` | 4 | `citemesh-sfu`, `federation-node`, `isabella`, `latido-g` |
| Imágenes de marca publicadas | 4 WebP en `public/brand/` | `IMG-22` a `IMG-25`, con alt bilingüe y descripción por voz |
| Guías de audio por sección | 46 rutas | Narración bilingüe registrada; no es un podcast ni un archivo de audio |
| Grupos raíz de API | 23 | `account`, `admin`, `assistant`, `auth`, `billing`, `cron`, `encyclopedia`, `evolution-engine`, `forum`, `governance`, `health`, `integrations`, `isabella`, `lgs`, `marketplace`, `memberships`, `public`, `social-relay`, `tamv-pass`, `telemetry`, `v1`, `v2`, `webhooks` |

La auditoría del 17 de diciembre sobre la base anterior encontró 0 TODO/FIXME reales en `app/`/`lib/`, 0 enlaces muertos en las superficies auditadas, 0 formularios sin destino y 0 mocks presentados como reales. La deuda principal no era de stubs: era cableado incompleto, duplicación entre subproyectos, taxonomías federadas divergentes, derivados que derivan entre ramas y compuertas externas sin cerrar. Las misiones posteriores repararon sintaxis que rompía build/tests, conectaron componentes restaurados, implementaron notificaciones y sonidos, mejoraron HCU, Isabella ML y el grafo 3D, añadieron narración bilingüe y publicaron las imágenes de marca del ecosistema.

## Arquitectura

```text
Navegador / cliente API
        |
        v
Next.js App Router (app/) + React + TypeScript
        |
        +-- Better Auth: sesión, roles y vinculación de cuentas
        +-- lib/: dominio, seguridad, gobernanza, Isabella, MSR/BookPI, HCU,
        |          notificaciones, conocimiento, corpus de investigación
        +-- Route Handlers (app/api/): 196 endpoints
        |
        v
PostgreSQL + Drizzle + migraciones versionadas
        |
        +-- Control plane heptafederado F1-F7
        |      +-- agentes federation-node con Ed25519 y cola durable
        |      +-- F5 Isabella vía Vercel AI Gateway, flag apagado por defecto
        |
        +-- CITEMESH: salas, registro SFU, tokens y telemetría
        |      +-- services/citemesh-sfu (mediasoup/WebRTC)
        |
        +-- Medios y accesibilidad: public/brand, tamv-section-media,
        |      guía de audio por sección y descripción por voz de imágenes
        |
        +-- Investigación: puente Undermind fail-closed -> corpus JSONL -> chat
        |
        +-- Servicios declarados: Isabella, latido-g, latam-aegis-x
        +-- Proveedores opcionales fail-closed: Resend, Stripe, ORCID,
            GitHub, Figshare, Red Hat, AI Gateway, Undermind y ejecutores externos
```

### Stack fijado en el repositorio

| Capa | Especificación |
|---|---|
| Runtime | Node.js 24.x |
| Gestor | pnpm 12.16.1, lockfile versionado |
| Web | Next.js 16.5.2 App Router, React 19.3.1, TypeScript 7.0.2 |
| UI | Tailwind CSS 4.3.5, componentes propios y primitivas accesibles |
| Datos | PostgreSQL, `pg`, Drizzle ORM |
| Identidad | Better Auth, sesiones y roles en servidor |
| Validación | Zod y contratos de ruta |
| IA | AI SDK para superficies generativas opcionales; Isabella local extractiva sin depender de un modelo externo |
| Evidencia | SHA-256 canónico, Ed25519, Merkle, BookPI y MSR |
| Federación | PostgreSQL, cola con leases, nonces anti-replay, agentes Node salientes |
| Medios | WebP optimizado, componente de medios por sección, narración con `speechSynthesis` |
| Medios en tiempo real | mediasoup/WebRTC en CITEMESH, relays y adaptación por calidad medida |
| Despliegue declarado | Vercel Services en `vercel.json`: app, Isabella, latam-aegis-x y latido-g; crons de evolución y notificaciones |

La declaración en `vercel.json` no prueba que esos servicios estén desplegados, enlazados o saludables para el SHA actual.

## Qué contiene el repositorio

### Aplicación, comunidad e investigación

La app reúne portada institucional, ecosistema, ciencia abierta, UTAMV, gobernanza, LATAMV, investigación, investigadores, enciclopedia, foro, comunidad, miembros, proyectos, desarrolladores, marketplace, membresías, cuenta, ajustes, HCU, Isabella, CITEMESH, atlas, soberanía digital, orígenes, quiénes somos, consentimiento legible y superficies administrativas. Hay 90 páginas y 23 grupos raíz de API.

El foro incluye publicación, respuestas, reacciones, encuestas, eventos, moderación, reportes, adjuntos, niveles de confianza, exportación de datos propios y notificaciones con preferencias de sonido. Investigación incluye propuestas, revisión editorial, apelaciones, perfiles, catálogo, enciclopedia y vinculación ORCID. La emisión de DOI no está implementada como capacidad propia; los DOI de las insignias son referencias externas declaradas.

### Identidad y cuentas

Better Auth sostiene registro, inicio de sesión, sesión por rol, recuperación y vinculación de cuentas. ORCID se trata como vinculación OAuth de identidad investigadora, no como sustituto completo de la cuenta TAMV. TAMV Pass implementa identidad firmada con claves y audiencias configurables. Los flujos que dependen de correo, OAuth externo o claves productivas quedan fail-closed si falta configuración; una ruta presente no acredita que el proveedor esté activo.

### Isabella, ML nativo y gobernanza

Isabella tiene varias superficies con niveles distintos:

- **Respuesta local con fuentes:** recuperación léxica/ORION sobre corpus versionado, citas y fallback declarado. La misión midió en local búsqueda p50 de 283,5 ms a 3,9 ms y respuesta extractiva p50 de 9,8 ms a 1,2 ms; son cifras de esa máquina y corrida, no SLA de producción.
- **ML nativo:** registro, consentimientos de entrenamiento, revisión, inferencia y arnés `pnpm isabella:ml-eval` con casos fijos. No equivale a un modelo fundacional propio entrenado.
- **MLOps soberano (F1–F7):** registro gobernado con AIBOM SPDX 3.0 firmado Ed25519, promoción con quórum heptafederado, drift KS/PSI/MMD con cuarentena automática, cola durable con leases y fencing, inferencia gobernada por la ecuación ALLOW y recibos criptográficos encadenados. Detalle en [MLOps soberano de Isabella](#mlops-soberano-de-isabella--implementación-real).
- **ILWP (marca de agua criptográfica):** marca de agua invisible de ancho cero + recibo Ed25519 + verificación en `POST /api/v2/msr/verify-document` y CLI `pnpm isabella:watermark`.
- **SVP y auditoría estática:** `lib/isabella/svp-gate.ts`, `lib/isabella/svp-execution-gate.ts` y `lib/isabella/static-audit.ts` implementan compuerta y auditoría AST sin ejecutar código candidato. CLI `pnpm isabella:static-audit`; endpoint `POST /api/isabella/svp/audit` con mismo origen, rate limit y límite de cuerpo.
- **Corpus de investigación Undermind:** recuperación léxica acotada sobre `data/isabella/research-corpus.jsonl` con procedencia, hashes y etiquetas de verificación; detalle en [Investigación: puente Undermind](#investigación-puente-undermind).
- **Literary Engine y BiblioGraph V3:** `lib/isabella/literary-engine.ts` implementa búsqueda federada acotada (Zenodo, Figshare, Crossref, arXiv, GitHub), resolución DOI con identidad exacta, anclaje de evidencia, evaluación literal conservadora y ledger encadenado; `lib/isabella/biblio-graph/` aporta el grafo de conocimiento V3 con auditoría encadenada, control de revisión optimista y adaptador PostgreSQL. La superficie ISA-API expone `literary/anchor`, `literary/verify-anchor`, `literary/assess-claim` y `literary/ledger/verify`; no certifica verdad científica. Detalle en [Literary Engine V2](docs/architecture/ISABELLA-LITERARY-ENGINE-V2.md) y [BiblioGraph V3](docs/architecture/ISABELLA-BIBLIO-GRAPH-V3-IMPLEMENTATION.md).
- **Generativo externo:** chat y guía pueden usar modelo externo si se configura proveedor/modelo; sin esa configuración deben fallar cerrado o declarar fallback.
- **F5 federado:** chat asíncrono con sesión, consentimiento y decisión M.U.O. antes de encolar inferencia; el nodo F5 llama a Vercel AI Gateway solo con token/modelo configurados y flag de ejecución federada activo.
- **Servicio `services/isabella/`:** runtime amplio y propietario, con ciclo propio. Su presencia y tamaño no prueban despliegue ni equivalencia con el Isabella local de `lib/isabella/`.

CROWN se usa como arbitraje de gobernanza con veredictos fail-closed. El sexto factor `V = VALIDITY` circula como **propuesta no aprobada por Edwin**; no debe presentarse como definición cerrada ni como aprobación institucional.

### MLOps soberano de Isabella — implementación real

El motor de ML de Isabella se implementó como runtime real, no como simulación. Cada pieza tiene código, prueba automatizada y límite declarado:

| Componente | Archivo | Qué hace de forma real | Límite |
|---|---|---|---|
| Entrenamiento nativo | `lib/isabella/native-ml.ts` | Regresión logística estandarizada con gradiente descendente, L2, holdout determinista, métricas accuracy/precision/recall/F1/log-loss, hash SHA-256 del dataset y del artefacto | Clasificación binaria acotada; no es un LLM ni un modelo fundacional |
| Vectorizador nativo | `lib/isabella/text-vectorizer.ts` | TF-IDF de unigramas con normalización Unicode, vocabulario acotado a 64 términos, artefacto con hash | Representación de texto local; no sustituye al proveedor generativo |
| Consentimiento | `migrations/0031_isabella_ml_training_consents.sql` + `POST /api/v1/isabella/ml/train` | Verifica fila activa por `consentRef`, territorio, dataset, propósito y SHA-256 exacto del dataset | La concesión se provisiona por proceso administrativo de confianza; no hay endpoint público para crearla |
| Aprobación humana | `POST /api/v1/isabella/ml/models/[id]/approve` | Revisión transaccional con revisor fijado en servidor, justificación y hash de decisión | Atestación de aplicación; no es firma criptográfica ni CROWN |
| Registro gobernado | `POST /api/v1/isabella/ml/registry` + `lib/isabella/aibom-generator.ts` | Verifica AIBOM JSON-LD SPDX 3.0 con firma Ed25519 contra clave pública autorizada; vincula UUID gobernado con `native_model_id`; deja el modelo en `DRAFT` inactivo | No activa el modelo; no descarga artefactos de URLs arbitrarias |
| Promoción | `POST /api/v1/isabella/ml/models/[id]/promote` + `scripts/isabella-hepta-vote.mjs` | Transiciones controladas; `CANARY`, `PRODUCTION` y `ROLLED_BACK` exigen siete votos Ed25519 frescos F1–F7; `PRODUCTION` exige hash coincidente con el artefacto nativo aprobado | Requiere nodos activos en `tamv_federation_nodes`; sin ellos falla cerrado |
| Drift | `POST /api/v1/isabella/ml/drift` + `lib/isabella/drift-detector.ts` | KS con p-valor asintótico, PSI y MMD RBF por característica; persiste eventos y pone el modelo en `QUARANTINED` si detecta drift | Señal estadística por característica; no es certificación de calidad, sesgo ni causalidad |
| Cola durable | `POST /api/v1/isabella/ml/jobs` + `lib/isabella/mlops-worker.ts` + `scripts/isabella-ml-worker.mjs` | `FOR UPDATE SKIP LOCKED`, leases con vencimiento, fencing token, reintentos con backoff, dead-letter y resultado con digest | Requiere worker persistente y tokens separados |
| Inferencia gobernada | `POST /api/v1/isabella/ml/predict` + `POST /api/v2/msr/isabella` | Exige modelo `PRODUCTION` activo, AIBOM verificado, hash coincidente, heartbeat F1–F7 ≤ 120 s, PSI ≤ 0.25 y auditoría estática atestiguada; escribe recibo antes de responder | Sin secretos, base o atestación falla cerrado |
| Política ALLOW | `lib/isabella/policy-evaluator.ts` + `lib/isabella/mlops-policy.ts` | `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`; cualquier factor en 0 deniega | Los factores se derivan en servidor; no se confía en valores del cliente |
| Compuerta SVP | `lib/isabella/svp-execution-gate.ts` + `lib/isabella/static-audit.ts` | Verifica air-gap, límite de memoria y auditoría AST sin ejecutar el payload | PASS solo significa que las reglas configuradas no coincidieron |
| Recibos | `lib/isabella/mlops-store.ts` + `migrations/0055_isabella_mlops_governance.sql` | Recibos append-only con triggers SQL, encadenados por `prev_receipt_hash`, firmados Ed25519 | La resistencia frente a un administrador de base requiere checkpoints independientes |
| Heartbeat | `lib/isabella/heartbeat-integration.ts` | Circuit breaker de latidos por nodo con umbral de 120 s; registro vacío no es operativo | En memoria; la fuente de verdad es `tamv_federation_nodes` |
| ILWP | `lib/isabella/watermark.ts` + `scripts/isabella-watermark.mjs` + `POST /api/v2/msr/verify-document` | Marca de agua invisible de ancho cero (U+200B/U+200C/U+200D) + recibo SHA-256/Ed25519; veredictos `AUTHENTIC`, `TAMPERED`, `NOT_GENERATED_BY_ISABELLA`, `SIGNATURE_INVALID` | La capa embebida se pierde si se eliminan los caracteres de ancho cero; por eso existe el recibo externo MSR |
| Auditoría estática | `scripts/isabella-ml-static-audit.mjs` | Audita 22 archivos del runtime ML con reglas AST y genera atestación SHA-256; `pnpm build` la re-ejecuta | Heurística declarada; no es certificación de seguridad general |

**Verificación local de este incremento:** `pnpm typecheck` sin errores; 64/64 pruebas de las suites ML en verde (incluidas 10 nuevas en `tests/isabella-mlops-runtime.test.mjs`); auditoría estática ML con 22 archivos y 0 violaciones; `pnpm isabella:ml-eval` y `pnpm isabella:static-audit` disponibles. Estas cifras son de esa corrida local y no equivalen a despliegue ni a migración aplicada.

**Secretos nuevos (solo servidor):** `ISABELLA_ML_ACTOR_PUBLIC_KEY_HEX` (clave pública Ed25519 del actor para `POST /api/v2/msr/isabella`), `ISABELLA_WATERMARK_PUBLIC_KEY_HEX` e `ISABELLA_WATERMARK_SIGNING_PRIVATE_KEY_PEM` (ILWP). Sin ellos, las rutas correspondientes responden 503 fail-closed.

### Investigación: puente Undermind

`scripts/sync-undermind-live.mjs` implementa un adaptador fail-closed entre una exportación HTTPS de Undermind y el corpus de investigación de Isabella:

`endpoint de exportación` → `sync-undermind-live.mjs` → `data/research/undermind/inbox/latest.json` → importador canónico → `data/isabella/research-corpus.jsonl` → `lib/isabella/research-corpus.ts` → `POST /api/v1/isabella/model/chat` → `app/api/isabella/chat`.

- El bundle debe ser JSON UTF-8 con `schemaVersion: "tamv.undermind.bundle.v1"` y `records[]` no vacío; se rechazan URLs no HTTPS, credenciales embebidas, redirecciones, respuestas no JSON, cargas sobresalientes, versiones no soportadas, tipos de registro desconocidos y exportaciones vacías.
- Cada fragmento lleva metadatos de origen, SHA-256 del contenido, digest del bundle, identidad de fragmento y etiqueta de evidencia; se marca `training.eligible: false` en todos los casos, porque permiso de consulta no es permiso de entrenamiento.
- Si el corpus falta o está malformado, la recuperación informa `unavailable` y el chat existente sigue funcionando sin contexto de investigación.
- **Límite:** la conexión viva no está configurada ni verificada. Requiere `UNDERMIND_SYNC_URL` y `UNDERMIND_SYNC_TOKEN` en secretos de GitHub Actions; el flujo programado sube el corpus como artefacto y no lo instala todavía en un runtime de producción. Detalle en [Puente Undermind y corpus de Isabella](docs/research/undermind/LIVE-SYNC-AND-ISABELLA-CORPUS.md).

### Gobernanza: consentimiento legible, intención y protección de menores

- `/consentimiento-legible` y `POST /api/governance/consent/preview` muestran una vista previa legible del consentimiento con el simulador de `lib/governance/consent-simulator.ts`; es una simulación de política, no un registro legal de consentimiento.
- `lib/governance/child-safety.ts` aplica una compuerta de protección de menores con denegación por defecto ante señales de riesgo.
- `lib/governance/agent-runtime/intent-router.ts` y `governed-tool-runner.ts` clasifican intención y ejecutan herramientas de agente solo dentro de la política permitida.
- Cobertura: `tests/consent-simulator.test.mjs`, `tests/child-safety.test.mjs` y `tests/agent-governance-runtime.test.mjs`. Ninguna de estas piezas sustituye la revisión humana ni la aprobación institucional.

### Conocimiento: grafo 3D y constelaciones

`components/knowledge/knowledge-graph-3d.tsx` y `components/knowledge/knowledge-constellation.tsx` dibujan el grafo de conocimiento público; `components/encyclopedia/chapter-constellation.tsx` hace lo propio con los capítulos de la enciclopedia; `components/hcu/hcu-3d-canvas.tsx` aporta la vista 3D del Observatorio HCU. Las vistas tienen controles accesibles y se declaran como visualización: no son evidencia causal ni predicción validada. Cobertura en `tests/knowledge-graph-3d.test.mjs` y `tests/hcu-3d-stability.test.mjs`.

### Las siete federaciones

Perfil operativo v2 (`tamv-hepta-operational-v2`):

| Federación | Dominio | Estado verificado al corte |
|---|---|---|
| F1 | Identidad y Soberanía | Runtime y registro probados localmente; identidad real vive también en el monolito; sin heartbeat productivo verificado |
| F2 | Gobernanza y Políticas | Runtime probado; gobernanza M.U.O. en monolito; sin nodo productivo verificado |
| F3 | Cómputo e Infraestructura | Agente, cola, leases y claim/complete probados e2e local; sin despliegue verificado |
| F4 | Conocimiento y Memoria | Puente a ejecutor implementado; ejecutor externo y credenciales siguen siendo compuerta |
| F5 | Sistemas Cognitivos | Cola y compuerta probadas; inferencia real requiere AI Gateway, modelo y flag activo |
| F6 | Red y Economía | Runtime genérico y malla firmada implementados; tareas económicas propias y liquidación no verificadas en producción |
| F7 | Aplicaciones e Interacción | Runtime genérico implementado; consumidor operativo y heartbeat productivo no verificados |

El control plane usa PostgreSQL, nodos Ed25519, firma ligada a método/ruta/timestamp/nonce/cuerpo, anti-replay persistente, cola `FOR UPDATE SKIP LOCKED`, leases, reintentos, dead-letter y evidencia encadenada por federación. La prueba e2e local de la misión pasó 26/26 con agente real, migración 0047 y PGlite declarado como doble del pool. Eso prueba el protocolo en local; **heartbeats productivos verificados: 0/7**. Una federación solo se declara viva con heartbeat reciente observado.

La taxonomía sigue siendo una decisión pendiente: coexisten áreas canónicas, perfil operativo v2, Isabella funcional y variantes históricas. El registro versionado `config/federations/registry.v2.json` y los adaptadores `config/federations/taxonomy-adapters.v1.json` documentan las divergencias sin inferir equivalencias; manual en [registro federativo canónico v2](docs/architecture/federation-canonical-registry-v2.md). No se impone una equivalencia no aprobada.

### CITEMESH

CITEMESH incorpora portal autenticado `/citemesh`, salas `/citemesh/rooms/:roomId`, monitor admin `/citemesh/monitoring`, APIs de salas/tokens/registro/telemetría y servicio `services/citemesh-sfu/` basado en mediasoup/WebRTC, con relays interregionales, selección por RTT medido, adaptación de capas e instrumentación QoE. La migración `0048_citemesh_native_media_mesh.sql` forma parte del esquema versionado.

Límite: código y contratos no prueban regiones activas. Producción requiere HTTPS/WSS, DNS, secretos de unión/control, orígenes SFU aprobados, puertos UDP, heartbeats autenticados recientes y llamada real entre peers desplegados. Ninguna región se declara activa por configuración.

### MSR, BookPI y evidencia

MSR/BookPI implementa canonicalización, digests SHA-256, recibos, firma/verificación Ed25519, Merkle, checkpoints, outbox transaccional, idempotencia, MSR-F con votos/certificados, HWM anti-rollback y evidencia append-only en los componentes correspondientes. El journal nativo C de adjuntos vive en `native/msr-journal/`; el diario de borde en `edge/msr-f/`; el piloto `tamv-msr/` es de un nodo.

Límites que se mantienen: no es blockchain pública; `PREPARED` o `LOCAL_DURABLE` no implica anclaje externo; no se declara RFC 3161, testigos independientes, consenso distribuido ni finalidad on-chain sin evidencia. Coexisten implementaciones MSR/BookPI con garantías distintas y múltiples canonicalizadores: convergencia sigue siendo deuda técnica declarada.

### HCU y puente quantum

El Observatorio HCU ofrece exploración visual y territorial, grafo de conocimiento, endpoints compute-only de especificación/lint/replay y auditoría A1–A7 de adjuntos; su contrato y la separación respecto del corpus institucional `graph.js` están en [docs/architecture/hcu-observatory-v2.md](docs/architecture/hcu-observatory-v2.md). La visualización 3D mejorada usa Canvas con proyección y controles accesibles; no se presenta como WebGL si el lienzo no lo es, ni como evidencia causal o predicción validada.

El puente quantum es preparación defensiva: inventario criptográfico anclado a archivos, primitivas expuestas a Shor/Grover clasificadas, heurísticas declaradas, calculadora de riesgo on-spend y ruta PQC especificada. ML-KEM/ML-DSA no están implementados como criptografía poscuántica operativa; el runtime debe rechazar o declarar no soportado lo que no implementa. No se predicen fechas CRQC ni se afirma capacidad cuántica.

### Notificaciones, correo, sonidos y cron

Las notificaciones in-app del foro existen desde la migración 0026. La misión añadió preferencias persistidas y outbox de correo en `0048_notification_preferences_email_outbox.sql`, UI de preferencias, marcado por ítem, despachador cron protegido por `CRON_SECRET` y envío Resend fail-closed: sin clave/dominio verificado responde error declarado, nunca éxito fingido. La preferencia de sonido de notificaciones se persiste con la migración `0057`, se elige en `components/forum/notification-sound-settings.tsx` y se reproduce con `lib/notifications/sound-engine.ts` sobre archivos de `public/sounds/`. `vercel.json` declara crons diarios de evolución y notificaciones; su ejecución productiva no está verificada para el SHA actual.

### Marketplace, membresías y economía

Marketplace incluye catálogo, onboarding de creadores, propuestas con revisión administrativa y migración `0050_creator_marketplace.sql`. Solo productos aprobados se listan; no hay checkout de creadores, webhooks de venta, ledger de marketplace ni liquidaciones verificadas. El reparto canónico declarado es 75 % creador / 25 % TAMV sobre base neta contractual, sujeto a revisión jurídica/fiscal.

Membresías y Stripe están cableados con puertas de aprobación legal, fiscal, privacidad y reembolsos. Mientras esas banderas y credenciales no estén aprobadas/configuradas, el cobro permanece desactivado o fail-closed. No se promete pasarela activa, ingreso, inversión ni pase comercial por existir la superficie.

### Adjuntos del 13 de diciembre

Los 16 adjuntos quedaron implementados o reconciliados sin duplicar lo que ya existía: registro de fuentes con procedencia, journal MSR nativo corregido, CROWN/scratchpad/operations gates, ProgramGen, riesgo on-spend, puerta formal/Lean como verificador de recibos, auditoría HCU A1–A7, API `POST /api/v1/attachments/evaluate`, registro `GET` y página `/investigacion/adjuntos`. Papers de terceros y CV no se redistribuyen; inferencia MapAnything, Lean ejecutado, Zephyr en placa y PQC siguen especificados o experimentales según el documento de adjuntos.

### Cobertura y auditoría de capacidades

`config/coverage/tamv-capability-coverage.v1.json` es el registro canónico de cobertura y evidencia por capacidad; `docs/audits/TAMV-CAPABILITY-COVERAGE-MASTER-2026-12-18.md` es su lectura maestra. Ambos se validan con `pnpm coverage:check`. Es una línea base de auditoría: no es certificación de producción ni sustituye las rúbricas de este README.

### Servicios auxiliares y subproyectos

| Ruta | Función | Límite |
|---|---|---|
| `services/federation-node/` | Agente saliente F1–F7, identidad Ed25519 y handlers limitados | Requiere control plane, migración, claves registradas y heartbeats |
| `services/citemesh-sfu/` | SFU mediasoup regional | Requiere red UDP, TLS/WSS, secretos y regiones reales |
| `services/isabella/` | Runtime Isabella amplio, propietario | No open-source; despliegue no verificado por su presencia |
| `services/latido-g/` | Servicio latido declarado y enlazado en Vercel Services | Binding/despliegue actual no verificado desde el conector |
| `tamv-msr/` | Piloto MSR de un nodo | No consenso distribuido ni multiescritor |
| `native/msr-journal/` | Journal C y pruebas | Sin MAC no es tamper-proof por sí solo |
| `edge/msr-f/` | Diario de borde C | Zephyr/hardware requieren SDK y placa |
| `isabella-foundation-core/` | Núcleo experimental Python | No equivale a modelo fundacional desplegado |
| `govcard_unified/` | Gobernanza Python y pruebas | Superficie auxiliar, no autoridad productiva por sí sola |
| `WEBINSTITUCIONAL-TAMVONLINE/` | Sitio institucional estático | No se sincroniza automáticamente con Next.js |

## Datos, corpus y migraciones

El corpus Isabella/ORION se genera desde documentos versionados y derivados reproducibles; al corte contiene **1.863 documentos** en `data/isabella/corpus.json`. La regeneración de presentación y corpus debe hacerse en orden canónico con `pnpm derived:build` y verificarse con `pnpm derived:check`; si una rama cambia documentos fuente, los derivados pueden derivar y CI debe marcarlo. El corpus incluye las 4 imágenes de marca, las guías de audio y los documentos de Undermind como fuentes versionadas; el conteo no certifica verdad, derechos ni cobertura completa. El corpus de investigación de Undermind (`data/isabella/research-corpus.jsonl`) es un producto separado, con procedencia y `training.eligible: false`.

Migraciones: **64 archivos** de `0000` a `0060`. Hitos recientes: `0045` M.U.O., `0046` leases de outbox MSR, `0047` runtime heptafederado, dos `0048` (CITEMESH y notificaciones), `0049` capacidades de nodo federado, `0050` marketplace, `0051` sesiones de agente, `0052` estado autorizado de recibos MSR, `0053` auditoría de retención MSR, `0055` gobernanza MLOps de Isabella, `0056` vínculo de artefacto nativo, `0057` preferencias de sonido de notificaciones, `0058` BiblioGraph V3, `0059` gobernanza BiblioGraph y `0060` estado de runtime de Isabella (heartbeat y nonces anti-replay). La colisión detectada en `0058` se corrigió renumerando a `0060` la migración más reciente, que nunca llegó a aplicarse porque el plan falla cerrado; ver [contrato de migraciones](docs/database/migrations.md). Existen colisiones históricas de prefijo en `0016`, `0017`, `0031` y `0048`; están registradas como excepciones o deben reconciliarse en el contrato antes de promover (ver [excepciones de secuencia de migraciones](docs/audits/migration-sequence-exceptions.md)). No renombres migraciones aplicadas para hacer pasar un chequeo: el historial y los checksums mandan.

El migrador despoja control transaccional de nivel superior para preservar atomicidad migración+tracker sin reescribir historial. Aun así, aplicar a producción exige destino exacto, respaldo, preflight, plan revisado, ventana y rollback/forward-repair. **Migraciones aplicadas a la base productiva actual: no verificado.**

## Estado funcional declarado

El bloque siguiente es generado desde `data/production/functional-status.json`, revisado el 2026-12-18. Se conserva como inventario fechado; no se subió su porcentaje por merges posteriores sin una nueva revisión función por función. La revisión del 18 de diciembre añadió 12 funciones del runtime ML de Isabella (2 con pruebas automatizadas y 10 que requieren configurar base, secretos o nodos federados).

<!-- functional-status:start -->
Revisado el 2026-12-18. **53 funciones**: 41 construidas (**77 %**), de ellas 8 comprobadas en un servidor local (**15 %** del total). Es un conteo de funciones sin ponderar por tamaño ni importancia, y ninguna cifra mide lo que está funcionando en producción.

| Estado | Funciones | % |
|---|---:|---:|
| Comprobada en un servidor local | 8 | 15 % |
| Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | 16 | 30 % |
| Implementada, requiere configurar un servicio externo | 17 | 32 % |
| Parcial | 5 | 9 % |
| No implementada | 7 | 13 % |

| Área | Función | Estado | Evidencia |
|---|---|---|---|
| Comunidad | Foro: publicar, responder, reaccionar, encuestas, eventos, citas | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Foro: niveles de confianza, reportes, moderación y silencios | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Exportación de los datos propios del foro | Comprobada en un servidor local | `pnpm smoke:forum` |
| Comunidad | Solicitud de incorporación de miembros con decisión humana | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Cuentas | Registro, inicio de sesión y sesión por rol | Comprobada en un servidor local | `pnpm smoke:forum` |
| Cuentas | Recuperación de contraseña y verificación de correo | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/account-settings-recovery-contract.test.mjs; tests/auth-runtime-config.test.mjs; tests/auth-mail.test.mjs` |
| Cuentas | Eliminación de la cuenta por la propia persona | No implementada | `app/api/account` |
| Isabella | Preguntas y respuestas locales con fuentes | Comprobada en un servidor local | `tests/isabella-answer.test.mjs, pnpm smoke:forum` |
| Isabella | Búsqueda léxica en el corpus | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/isabella-public-search.test.mjs` |
| Isabella | Evaluación gobernada de operaciones (Razón de Estado Digital) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/isabella-federation-nanolize.test.mjs` |
| Isabella | Nanolize: verificar reducciones de código | Comprobada en un servidor local | `pnpm nanolize examples/nanolize/forum-offset` |
| Isabella | Chat generativo con modelo externo | Implementada, requiere configurar un servicio externo | `app/api/isabella/chat` |
| Isabella | Guía generativa de la web | Implementada, requiere configurar un servicio externo | `app/api/assistant` |
| Isabella | Modelo de lenguaje propio entrenado | No implementada | `data/isabella/capabilities.json` |
| Isabella ML | ML nativo: entrenamiento supervisado con consentimiento verificado | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/train; tests/isabella-native-ml.test.mjs; tests/isabella-native-ml-api-contract.test.mjs` |
| Isabella ML | ML nativo: aprobación humana y registro de artefactos | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/models/[id]/approve; tests/isabella-native-ml.test.mjs` |
| Isabella ML | MLOps: registro gobernado con AIBOM SPDX 3.0 firmado Ed25519 | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/registry; lib/isabella/aibom-generator.ts; tests/isabella-aibom.test.mjs; tests/isabella-mlops-governance.test.mjs` |
| Isabella ML | MLOps: promoción con quórum heptafederado F1–F7 | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/models/[id]/promote; scripts/isabella-hepta-vote.mjs; tests/isabella-hepta-vote.test.mjs` |
| Isabella ML | MLOps: detección de drift KS/PSI/MMD y cuarentena automática | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/drift; lib/isabella/drift-detector.ts; tests/isabella-mlops-governance.test.mjs; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MLOps: cola durable con leases, fencing y dead-letter | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/jobs; lib/isabella/mlops-worker.ts; tests/isabella-ml-worker.test.mjs` |
| Isabella ML | MLOps: inferencia gobernada con ecuación ALLOW y recibos encadenados | Implementada, requiere configurar un servicio externo | `app/api/v1/isabella/ml/predict; lib/isabella/policy-evaluator.ts; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MLOps: worker durable de trabajos ML | Implementada, requiere configurar un servicio externo | `scripts/isabella-ml-worker.mjs; tests/isabella-ml-worker.test.mjs` |
| Isabella ML | MLOps: compuerta SVP de ejecución y auditoría AST | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/svp-execution-gate.ts; tests/isabella-svp-gate.test.mjs; tests/isabella-static-audit.test.mjs` |
| Isabella ML | ILWP: marca de agua criptográfica de documentos y verificación | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/isabella/watermark.ts; scripts/isabella-watermark.mjs; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MSR v2: inferencia gobernada de Isabella | Implementada, requiere configurar un servicio externo | `app/api/v2/msr/isabella; tests/isabella-mlops-runtime.test.mjs` |
| Isabella ML | MSR v2: verificación de documentos con marca de agua ILWP | Implementada, requiere configurar un servicio externo | `app/api/v2/msr/verify-document; tests/isabella-mlops-runtime.test.mjs` |
| Investigación | Propuestas, revisión editorial, apelación y publicaciones | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Investigación | Perfiles de investigación y catálogo de proyectos | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Investigación | Enciclopedia y base de conocimiento | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/encyclopedia-*.test.mjs` |
| Investigación | Vinculación ORCID | Implementada, requiere configurar un servicio externo | `app/api/v1/orcid` |
| Investigación | Puente MCP con alphaXiv | Implementada, requiere configurar un servicio externo | `services/isabella` |
| Investigación | Emisión de DOI | No implementada | `docs/community/foro-tamv.md` |
| Evidencia | Recibos verificables MSR v2 y vectores | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `pnpm msr:v2:vectors:check` |
| Evidencia | TAMV PAT (anclas multimodales) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Evidencia | Anclaje externo con sello de tiempo | No implementada | `docs/` |
| Plataforma | Páginas públicas, incluso sin base de datos | Comprobada en un servidor local | `pnpm smoke:pages` |
| Plataforma | Creación de una base nueva y migraciones | Comprobada en un servidor local | `pnpm db:bootstrap` |
| Plataforma | Logros e insignias | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Plataforma | Mapa territorial HCU | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `tests/` |
| Plataforma | Colaboración gobernada sobre GitHub | Implementada, requiere configurar un servicio externo | `app/api/v1/collaboration` |
| Plataforma | TAMV Pass (identidad firmada) | Implementada, requiere configurar un servicio externo | `app/api/tamv-pass` |
| Plataforma | Membresías y cobro con Stripe (desactivado) | Implementada, requiere configurar un servicio externo | `app/api/billing` |
| Plataforma | Social Relay | Parcial | `app/api/social-relay` |
| Plataforma | Motor de evolución | Parcial | `lib/evolution-engine` |
| Plataforma | Correo y notificaciones push | No implementada | `docs/community/foro-tamv.md` |
| Infraestructura | Criptografía poscuántica | No implementada | `docs/isabella/heptafederacion.md` |
| Infraestructura | Federación distribuida, consenso, Kafka y Kubernetes | No implementada | `docs/isabella/heptafederacion.md` |
| Evidencia | MSR-F: votos Ed25519, bloqueo de equívocos y certificados por quórum | Parcial | `lib/msr/v2/federation-runtime.ts; app/api/v2/msr/federation/votes; app/api/v2/msr/federation/certificates` |
| Evidencia | MSR-F: anclaje HWM monotónico y rechazo N5 | Parcial | `migrations/0035_msr_v2_hwm_heads.sql; app/api/v2/msr/federation/watermarks` |
| Infraestructura | Estado federativo persistido y consulta autenticada F1–F7 | Parcial | `app/api/v2/msr/federation/status; migrations/0032_msr_federated_quorum.sql` |
| Conocimiento | Archivo documental consultable (índice, búsqueda, duplicados y candidatos canónicos) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `app/archivo/page.tsx; app/api/public/document-archive; tests/document-archive.test.mjs` |
| Conocimiento | Atlas vivo: clasificación de repositorios, relaciones y deuda canónica | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/atlas/*; app/api/public/atlas-live; app/atlas; tests/live-atlas.test.mjs` |
| Infraestructura | Instantánea del orquestador (configuración IA, evidencia federada, economía) | Implementada con pruebas automatizadas, sin recorrido de extremo a extremo | `lib/operations/orchestrator-snapshot.ts; app/api/v1/observability/orchestrator; tests/orchestrator-snapshot.test.mjs` |
<!-- functional-status:end -->

Nota de vigencia: ese inventario es anterior a notificaciones por correo, runtime federado fusionado, malla nativa, CITEMESH, sonidos de notificación, narración bilingüe, imágenes de marca, consentimiento legible, grafo 3D y puente Undermind. Strictly-wins impide subirlo sin reauditar cada función; también impide usarlo como estado actual completo. La fila histórica de correo/push, por ejemplo, ya no describe todo el código de notificaciones, pero push productivo sigue sin verificarse.

## Avance real y rúbricas de producción y despliegue

### Regla de lectura

No hay un único porcentaje honesto de “TAMV terminado”. Hay rúbricas distintas. En evidencia gana la verificación más estricta: un porcentaje puede bajar al reverificar y nunca se infla por documentación, rutas o merges sin CI/despliegue del SHA exacto.

| Rúbrica | Numerador / denominador | Porcentaje real | Fecha y alcance |
|---|---:|---:|---|
| Funciones construidas del inventario funcional | 41 / 53 | **77,4 %** | Revisado 2026-12-20; construidas = local + probadas + externas configurables (53 = 50 + archivo documental, atlas vivo y orquestador) |
| Funciones recorridas en servidor local | 8 / 53 | **15,1 %** | Revisado 2026-12-20; no producción |
| Funciones parciales o no implementadas | 12 / 53 | **22,6 %** | 5 parciales + 7 no implementadas en ese inventario |
| Archivo documental: pruebas automatizadas | 8 / 8 | **100 % de esa suite** | `tests/document-archive.test.mjs`; corrida local, no producción |
| Atlas vivo, consistencia canónica y orquestador: pruebas automatizadas | 12 / 12 | **100 % de esa suite** | `tests/live-atlas.test.mjs` (7) y `tests/orchestrator-snapshot.test.mjs` (5); corrida local, no producción |
| Capacidades Isabella implementadas | 3 / 20 | **15 %** | Registro revisado 2026-12-10; 12 parciales, 5 no implementadas |
| MLOps Isabella: archivos del runtime auditados sin violaciones AST | 22 / 22 | **100 % de esa suite** | `pnpm isabella:ml:static-audit`; heurística local, no certificación |
| MLOps Isabella: pruebas automatizadas del runtime ML | 64 / 64 | **100 % de esa suite** | 12 suites ML y de gobernanza relacionadas (`isabella-*ml*`, `isabella-aibom`, `isabella-hepta-vote`, `isabella-svp-gate`, `isabella-static-audit`); corrida local, no producción |
| Medios y narración: pruebas automatizadas | 12 / 12 | **100 % de esa suite** | `tests/section-audio-guides.test.mjs` y `tests/media-distribution-contract.test.mjs`; `pnpm media:check` con `ok: true`; corrida local |
| Imágenes de marca publicadas | 4 / 4 | **100 % de esa suite** | `public/brand/*.webp` con alt bilingüe y descripción por voz; no pruebas de producción |
| Guías de audio registradas | 46 rutas | **inventario, no porcentaje** | `lib/section-audio-guides.ts`; cada ruta con página real que la monta |
| Puente Undermind: conexión viva | 0 / 1 | **0 %** | Adaptador implementado; endpoint y credencial no configurados ni verificados |
| Preparación verificable desde el repo | 65 / 100 | **65 %** | Scorecard versionado; suelo defendible |
| Preparación declarada sin ejecución comprobable | 15 / 100 | **15 %** | No suma como verificado |
| Preparación desconocida por sistema vivo | 20 / 100 | **20 %** | Requiere CI, BD, staging/producción o secretos |
| Techo si todo lo declarado se confirma | 80 / 100 | **80 %** | Condicional; no es estado actual |
| Heurística del scorecard | 72,5 / 100 | **72,5 %** | Convención: declarado al 50 %; no probabilidad ni producción |
| Puertas críticas históricas de release | 3 / 4 | **75 %** | Corte 2026-12-15; puerta Vercel bloqueada y `ready: false` |
| Checks del PR #37 fusionado | 17 success / (17 success + 7 failure) | **70,8 %** | 2 skipped excluidos; no fue CI integral verde |
| Checks del PR #35 fusionado | 17 success / (17 success + 9 failure) | **65,4 %** | 2 skipped excluidos; no fue CI integral verde |
| Protocolo federado e2e local | 26 / 26 | **100 % de esa suite** | Local con PGlite declarado; no producción |
| Federaciones con heartbeat productivo verificado | 0 / 7 | **0 %** | Al corte; sin evidencia de nodos vivos productivos |
| Despliegue verificado del SHA actual | 0 / 8 compuertas | **0 %** | Rúbrica de activación definida abajo |

### Rúbrica de despliegue verificado del SHA actual: 0/8

Para declarar desplegado el commit candidato deben cumplirse las ocho compuertas sobre el mismo SHA y entorno:

1. Proyecto Vercel correcto accesible y enlazado al repo/commit.
2. CI integral verde del candidato, incluidos typecheck, tests, build, CodeQL y escaneo de secretos aplicables.
3. Base objetivo identificada, preflight limpio y migraciones aplicadas con respaldo.
4. Secretos y variables productivas configurados en gestor de plataforma, sin placeholders.
5. Smoke test en staging identificado.
6. Smoke test en producción y confirmación de que el SHA servido es el candidato.
7. Restauración de respaldo probada en entorno desechable.
8. Alertas, incidentes y rollback/forward-repair ejercitados o aprobados con operador.

Al corte ninguna consta completa para `07ce0e63`. Hubo smoke HTTP histórico 11/11 el 2026-12-04 para `b062e18`; es evidencia histórica, no del SHA actual. Por eso el despliegue actual verificado es 0 %, aunque exista código de despliegue, `vercel.json`, preview histórico o portal enlazado.

### Qué subiría cada cifra

- El inventario funcional sube solo reauditorando función por función y actualizando `data/production/functional-status.json` con evidencia. La revisión del 18 de diciembre añadió 12 funciones ML: 2 quedaron en «pruebas automatizadas» y 10 en «requiere configurar servicio externo»; ninguna se declaró comprobada en servidor local ni en producción.
- La rúbrica de MLOps Isabella sube solo con una corrida nueva de `pnpm isabella:ml:static-audit` y de las suites `tests/isabella-*ml*.test.mjs` sobre el commit candidato; no se hereda de esta corrida local.
- La rúbrica de medios y narración sube con una corrida nueva de `pnpm media:check` y de las dos suites de medios sobre el commit candidato; publicar una imagen no la convierte en evidencia de producción.
- El scorecard sube cuando controles declarados/desconocidos pasan a verificados con ejecución remota o sistema vivo.
- CI sube a 100 % de la rúbrica solo con todos los checks aplicables en success sobre el candidato; skipped no cuenta como success.
- Federación viva sube por heartbeat reciente por dominio: 1/7, 2/7, etc.; `operational=true` exige 7/7.
- Despliegue sube compuerta por compuerta sobre el mismo SHA; un preview de otro commit no suma.

## Estado técnico y límites

### Cableado y fail-closed

Están cableados en código, con niveles distintos de prueba: web institucional, foro/comunidad, investigación/enciclopedia, Isabella local, SVP, MSR/BookPI, HCU, notificaciones con outbox y sonidos, adjuntos, marketplace sin checkout, control plane federado, malla firmada, CITEMESH, medios de marca con narración bilingüe, consentimiento legible y protección de menores, grafo 3D y servicios auxiliares. Fail-closed significa que, sin base de datos, secreto, proveedor, flag, clave o heartbeat, la superficie debe declarar indisponibilidad o rechazar; no debe fingir éxito, datos, pago, inferencia, nodo vivo ni despliegue. El motor de voz usa la API del navegador: si el navegador no la ofrece, la guía permanece como texto visible y no se simula audio.

Deuda y límites vigentes:

- Solo una minoría de Route Handlers tiene prueba de ejecución; gran parte de la cobertura es contrato sobre fuente.
- `services/isabella` es enorme y parte queda fuera del typecheck raíz/CI principal; su licencia propietaria exige trato separado.
- Cuatro implementaciones MSR/BookPI y múltiples canonicalizadores requieren convergencia.
- Taxonomía federada única sin decidir; CROWN sin fórmula final aprobada; catálogo de membresías y precios requieren decisión y revisión legal/fiscal antes de checkout live.
- Media: las 4 imágenes de marca están publicadas, pero quedan slots de imagen, video y audio pendientes con guardas de integridad deliberadas; no se fabrican retratos, capturas, audios o videos como evidencia.
- Undermind: adaptador y validadores implementados; endpoint, credencial, instalación en runtime de producción y smoke en vivo siguen pendientes.
- Voz: la narración bilingüe no es un servicio de audio pregrabado; depende de las voces que ofrezca cada navegador y sistema operativo.
- Permiso `workflows` de la app GitHub y PR abiertos siguen siendo compuerta.
- Los PR #35 y #37 se fusionaron con checks en failure registrados; por tanto `main` actual no se declara CI integral verde hasta una corrida completa verde del candidato.

### Cadena de evidencia

TAMV distingue, en orden creciente:

1. **Declarado:** afirmación o insignia.
2. **Especificado:** diseño, contrato o documento.
3. **Implementado:** código o esquema existe.
4. **Probado:** prueba reproducible en entorno indicado.
5. **Integrado:** interacción comprobada entre componentes y persistencia real cuando aplica.
6. **Desplegado:** SHA identificado servido en entorno identificado.
7. **Verificado independientemente:** evidencia de tercero o sistema vivo reproducible.

Ningún nivel asciende por proximidad. La autoridad humana permanece por encima de la capacidad computacional: fusionar, desplegar, activar flags, aplicar migraciones productivas y abrir cobros requieren decisión y evidencia, no solo capacidad técnica.

## Inicio rápido

### Requisitos

- Node.js **24.x**.
- pnpm **12.16.1**.
- PostgreSQL para persistencia, foro, federación, CITEMESH y migraciones.
- Variables según [`.env.example`](.env.example), copiadas a un entorno local no versionado. Nunca pongas secretos reales en Git, logs, issues o chats.

### Instalar y ejecutar

```bash
pnpm install --frozen-lockfile
pnpm dev
```

La app local se sirve normalmente en `http://localhost:3000`. Sin base de datos o proveedores, las superficies dependientes deben declarar indisponibilidad; eso es comportamiento esperado fail-closed, no prueba de producción.

### Validación local

```bash
pnpm env:check
pnpm typecheck
pnpm test
pnpm build
pnpm derived:check
pnpm media:check
pnpm coverage:check
pnpm readiness:scorecard:check
pnpm msr:v2:vectors:check
pnpm isabella:ml-eval
pnpm isabella:ml:static-audit
pnpm isabella:static-audit
```

Comandos adicionales según frente: `pnpm smoke:pages`, `pnpm smoke:forum`, `pnpm routes:inventory`, `pnpm progress:report`, `pnpm release:gates`, `pnpm security:secrets`, `pnpm audit:gaps`, `pnpm hepta:mesh:test`, `pnpm deploy:verify:check`, `pnpm research:corpus:validate`, `pnpm research:claim-ledger:validate`, `pnpm undermind:hash`. Ejecutarlos es evidencia de esa corrida y ese checkout; este README no afirma que acaban de pasar sobre un SHA distinto.

### Base de datos y migraciones

Base vacía:

```bash
pnpm db:bootstrap
```

Base existente, primero solo lectura/plan:

```bash
pnpm db:preflight
pnpm db:migrate:plan
```

Aplicar solo con destino confirmado, respaldo, digest revisado y operador autorizado:

```bash
pnpm db:migrate:apply -- --plan-digest <digest-del-plan-revisado>
```

No ejecutes `database/base-schema.sql` junto con migraciones. Revisa [contrato de migraciones](docs/database/migrations.md) antes de tocar una base compartida o productiva.

### Variables de entorno

`.env.example` documenta **186 nombres únicos** y `pnpm env:check` verifica que no haya variables sin documentar, duplicadas ni documentadas sin uso. No se publican valores. Grupos principales:

| Grupo | Nombres representativos | Uso |
|---|---|---|
| Base de datos | `DATABASE_URL`, `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`, `PG_POOL_MAX` | PostgreSQL y pool |
| Auth y origen | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `APP_URL`, `BASE_URL` | Sesión y origen canónico |
| Correo | `RESEND_API_KEY`, `RESEND_EMAIL_DOMAIN`, `AUTH_EMAIL_FROM`, `AUTH_EMAIL_REPLY_TO` | Auth y notificaciones |
| MSR/BookPI | `MSR_V2_SIGNING_PRIVATE_KEY`, `BOOKPI_INTEGRITY_SECRET`, `TAMV_BOOKPI_OUTBOX_TOKEN`, `MSR_OUTBOX_HMAC_SECRET` | Firma, outbox y evidencia |
| Identidad | `TAMV_PASS_PRIVATE_KEY_B64`, `ORCID_CLIENT_ID`, `ORCID_CLIENT_SECRET`, `ORCID_TOKEN_ENCRYPTION_KEY` | TAMV Pass y ORCID |
| Isabella/IA | `TAMV_ISABELLA_MODEL`, `TAMV_ISABELLA_FEDERATED_EXECUTION`, `TAMV_ISABELLA_EXECUTOR_MODEL`, `TAMV_ISABELLA_EXECUTOR_TOKEN` | Modelo externo y F5 |
| Isabella ML/MLOps | `ISABELLA_ML_TRAIN_TOKEN`, `ISABELLA_ML_REVIEW_TOKEN`, `ISABELLA_ML_INFERENCE_TOKEN`, `ISABELLA_ML_WORKER_TOKEN`, `ISABELLA_ML_REVIEWER_ID`, `ISABELLA_ML_SIGNING_PRIVATE_KEY_PEM`, `ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX`, `ISABELLA_ML_AIBOM_SIGNING_PRIVATE_KEY_PEM`, `ISABELLA_ML_STATIC_AUDIT_VERIFIED`, `ISABELLA_ML_STATIC_AUDIT_SHA256`, `ISABELLA_ML_ACTOR_PUBLIC_KEY_HEX`, `ISABELLA_WATERMARK_PUBLIC_KEY_HEX`, `ISABELLA_WATERMARK_SIGNING_PRIVATE_KEY_PEM` | Tokens, firmas, AIBOM, atestación y actor MSR v2 |
| Federación | `TAMV_FEDERATION_CONTROL_PLANE_URL`, `TAMV_F1_NODE_PRIVATE_KEY_FILE` … `TAMV_F7_NODE_PRIVATE_KEY_FILE`, `TAMV_KNOWLEDGE_EXECUTOR_URL` | Nodos F1–F7 y F4 |
| CITEMESH | `CITEMESH_JOIN_TOKEN_SECRET`, `CITEMESH_CONTROL_PLANE_SECRET`, `CITEMESH_SFU_ORIGINS` | Salas, SFU y orígenes |
| Investigación | `UNDERMIND_SYNC_URL`, `UNDERMIND_SYNC_TOKEN` | Exportación HTTPS de Undermind; solo secretos de GitHub Actions, nunca en el repo |
| Pagos | `TAMV_BILLING_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, banderas legales/fiscales | Checkout solo con aprobación |
| Operación | `CRON_SECRET`, `TAMV_INTERNAL_API_TOKEN`, `TAMV_ADMIN_BOOTSTRAP_TOKEN`, `GITHUB_WEBHOOK_SECRET` | Cron, APIs internas y webhooks |
| Integraciones | `FIGSHARE_API_TOKEN`, `REDHAT_CLIENT_ID`, `REDHAT_CLIENT_SECRET`, `LATIDO_G_TOKEN` | Puentes opcionales |

Los secretos productivos viven en el gestor de la plataforma. Las claves privadas de nodos viven solo en el host del nodo; el control plane registra claves públicas.

### Scripts reales principales

| Script | Qué hace |
|---|---|
| `pnpm dev` / `pnpm start` | Desarrollo / servidor Next.js |
| `pnpm build` | Evidencia de build + build de producción Next.js |
| `pnpm typecheck` | TypeScript sin emitir |
| `pnpm test` | Suite Node raíz y `scripts/tests` |
| `pnpm db:bootstrap` | Plan/bootstrap de base vacía |
| `pnpm db:preflight` / `pnpm db:migrate:plan` | Preflight y plan de migraciones |
| `pnpm db:migrate:apply` | Aplicación autorizada de migraciones |
| `pnpm derived:build` / `pnpm derived:check` | Regenera/verifica presentación y corpus en orden |
| `pnpm presentation:build` / `pnpm presentation:check` | Genera/verifica la presentación ejecutiva de 5 páginas |
| `pnpm media:check` | Valida el inventario de medios: 25 imágenes, 12 videos, 1 audio |
| `pnpm coverage:check` | Valida la matriz canónica de cobertura de capacidades |
| `pnpm undermind:sync` | Sincroniza el bundle HTTPS de Undermind (fail-closed, requiere secretos) |
| `pnpm undermind:import` / `pnpm undermind:hash` | Importa conocimiento e indexa hashes de fuentes de Undermind |
| `pnpm research:corpus:validate` / `pnpm research:claim-ledger:validate` | Valida corpus de investigación y registro de afirmaciones |
| `pnpm readiness:scorecard:json` | Marcador de preparación en JSON |
| `pnpm release:gates` | Estado de puertas de release |
| `pnpm isabella:ml-eval` | Arnés de evaluación ML Isabella |
| `pnpm isabella:ml:worker` | Worker durable de trabajos ML (TRAIN/RETRAINING/EVALUATION/DRIFT_CHECK/INFERENCE) |
| `pnpm isabella:ml:aibom` | Genera y opcionalmente registra un AIBOM SPDX 3.0 firmado Ed25519 |
| `pnpm isabella:ml:vote` | Voto Ed25519 local de un nodo F1–F7 para promoción |
| `pnpm isabella:ml:static-audit` | Auditoría AST del runtime ML y atestación SHA-256 |
| `pnpm isabella:watermark` | CLI ILWP: embebe o verifica marca de agua criptográfica en documentos |
| `pnpm isabella:static-audit` | Auditoría AST/SVP local |
| `pnpm msr:v2:vectors:check` / `pnpm msr:v2:verify` | Vectores y verificación MSR |
| `pnpm hepta:nodes:bootstrap` / `pnpm hepta:activate` | Bootstrap/activación federada según runbook |
| `pnpm hepta:mesh:test` | Prueba e2e de malla federada |
| `pnpm deploy:verify:check` | Verifica evidencia de despliegue registrada |
| `pnpm env:check` | Contrato `.env.example` contra uso en código |
| `pnpm security:secrets` | Frontera de secretos |
| `pnpm routes:inventory` / `pnpm progress:report` | Inventarios de rutas y superficies |

## Mapa del repositorio

| Ruta | Responsabilidad |
|---|---|
| `app/` | Páginas y Route Handlers Next.js |
| `components/` | Interfaz, medios por sección, narración, visualización, grafo 3D, foro, HCU, Isabella, CITEMESH y marketplace |
| `lib/` | Dominio, seguridad, datos, gobernanza, Isabella, MSR, federación, notificaciones, sonidos y guías de audio |
| `migrations/` | 64 migraciones SQL versionadas |
| `data/` | Corpus, registros, producción, operaciones y conocimiento |
| `docs/` | 314 documentos Markdown de arquitectura, operación, investigación y auditoría |
| `scripts/` | Migraciones, derivados, evidencia, seguridad, smoke, Undermind e inventario |
| `tests/` | 272 archivos de test raíz |
| `services/federation-node/` | Agente F1–F7 |
| `services/citemesh-sfu/` | SFU mediasoup |
| `services/isabella/` | Runtime Isabella propietario |
| `services/latido-g/` | Servicio latido |
| `tamv-msr/`, `native/`, `edge/` | Piloto MSR, journal C y borde |
| `public/` | Marca (`public/brand/`), imágenes, sonidos, OpenAPI y activos públicos |
| `WEBINSTITUCIONAL-TAMVONLINE/` | Sitio institucional estático separado |

## Documentación canónica

- [Índice general](docs/README.md)
- [Referencia técnica](docs/overview/technical-reference.md)
- [Enciclopedia](docs/encyclopedia/README.md)
- [Runtime heptafederado v2](docs/architecture/tamv-heptafederation-runtime-v2.md)
- [Reconciliación federada](docs/architecture/federation-reconciliation.md)
- [Gobernanza Isabella](docs/architecture/isabella-governance-core.md)
- [ML nativo Isabella](docs/architecture/isabella-native-ml-runtime.md)
- [MLOps soberano de Isabella](docs/architecture/isabella-mlops-governance.md)
- [SVP y auditoría estática](docs/architecture/isabella-svp-static-audit.md)
- [Puente Undermind y corpus de Isabella](docs/research/undermind/LIVE-SYNC-AND-ISABELLA-CORPUS.md)
- [Registro de afirmaciones Undermind](docs/research/undermind/CLAIM-LEDGER-IMPLEMENTATION.md)
- [Matriz maestra de cobertura](docs/audits/TAMV-CAPABILITY-COVERAGE-MASTER-2026-12-18.md)
- [Excepciones de secuencia de migraciones](docs/audits/migration-sequence-exceptions.md)
- [Presentación ejecutiva](docs/presentation/tamv-executive-brief.html)
- [MSR v2](docs/architecture/msr-v2.md)
- [API transaccional MSR](docs/architecture/msr-v2-transactional-api.md)
- [Adjuntos implementados](docs/adjuntos-implementacion-2026-12-13.md)
- [Migraciones](docs/database/migrations.md)
- [Preparación para producción](docs/production/readiness-scorecard.md)
- [Seguridad y release](docs/security/release-readiness.md)
- [Comunidad y foro](docs/community/foro-tamv.md)
- [Licencias y atribución](LICENSES.md)
- [Contribución](CONTRIBUTING.md)
- [Política de seguridad](SECURITY.md)

## Bloqueos exactos para producción y despliegue

1. **Vercel/proyecto:** el conector disponible no permite verificar despliegue ni SHA servido desde aquí. Edwin debe confirmar cuenta/equipo/proyecto o conectar el correcto.
2. **CI del candidato:** `main` actual incorpora merges con checks en failure; hace falta corrida integral verde sobre el SHA candidato exacto.
3. **Base productiva:** destino, respaldo, preflight, aplicación de migraciones hasta 0057 y restauración probada no constan.
4. **Secretos:** Resend/dominio, `CRON_SECRET`, AI Gateway/modelo, M.U.O., claves Ed25519 productivas, CITEMESH, Stripe, OAuth y Undermind deben configurarse y probarse sin exponer valores.
5. **Federación viva:** registrar 7 claves públicas, desplegar agentes, observar heartbeats 7/7, activar F5 solo con flag/modelo/token y resolver ejecutor F4.
6. **CITEMESH vivo:** DNS/TLS/WSS, UDP, orígenes SFU, secretos y llamada real entre regiones.
7. **Operación:** staging smoke, producción smoke del SHA, alertas, incidentes, rollback/forward-repair y operador responsable.
8. **Decisiones:** taxonomía federada única, CROWN, catálogo/precios y aprobaciones legales/fiscales de cobro, slots de media pendientes y frecuencia/alcance de cron.
9. **Permiso workflows:** conceder permiso a la app GitHub o aplicar el patch de CI guardado fuera del repo.
10. **PR abiertos:** revisar/fusionar o cerrar; mientras sigan abiertos no forman parte de `main`.

## Licencias, uso y contribución

Este es un **licenciamiento híbrido por alcance**. El software original se ofrece bajo Apache-2.0 según [LICENSE](LICENSE); la documentación propia usa CC BY 4.0 según [LICENSE-DOCS](LICENSE-DOCS); ODbL-1.0 solo aplica a datasets identificados expresamente y liberados con manifiesto; `services/isabella/` es propietario, todos los derechos reservados, y no se ofrece como open-source. Los activos de terceros conservan sus avisos y condiciones. Revisa [LICENSES.md](LICENSES.md) y [LICENSES/README.md](LICENSES/README.md) antes de reutilizar o redistribuir. Las imágenes de marca en `public/brand/` son arte del proyecto y se rigen por la misma política de licenciamiento híbrido; su texto alternativo y su descripción por voz forman parte de la documentación.

Los perfiles, DOI y referencias de indexación no se interpretan como certificación de OpenAIRE ni como aval institucional. La referencia al Servidor MCP de investigación alphaXiv describe una superficie técnica documentada; no acredita credenciales, conexión activa ni despliegue.

Contribuye según [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) y [GOVERNANCE.md](GOVERNANCE.md). Para vulnerabilidades sigue [SECURITY.md](SECURITY.md) y no publiques secretos, datos personales ni detalles explotables antes de coordinar corrección.

## Principio de publicación

TAMV distingue intención, código, pruebas, integración, despliegue y validación independiente. No se presentan como hechos las capacidades solo descritas; no se afirma producción desde una prueba local; no se atribuye a un proveedor respaldo, certificación o alianza sin evidencia. La imagen, el título y la tabla de identidad e iconos al inicio de este README se conservan deliberadamente intactos.

<div align="center">

**TAMV ONLINE NETWORK**  
*Tecnología, investigación, gobernanza y memoria viva*  
**Orgullosamente Latinoamericanos**

</div>
