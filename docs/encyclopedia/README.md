# Enciclopedia de Conocimiento Nativo de TAMV Online Network

**Versión editorial:** 0.6.0  
**Corte de fuentes internas inicial:** commit `d600e3a77b233ac705329af850d347f31dd46fdf`  
**Actualización de investigación y reconciliación:** 3 de diciembre de 2026  
**Estado:** borrador curado y trazable; requiere revisión editorial y validación automatizada antes de declararse publicación canónica. La edición 0.5.0 incorpora el capítulo 16 y ampliaciones técnicas en todos los capítulos; no cambia la naturaleza declarada, especificada o pendiente de las capacidades descritas.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:085e3538beec04defccbf780a2feab684cc682298b16c04b59f4c9c513edb69c -->

## Catálogo de evidencia · corte del 22 de diciembre de 2026

[Inventario v1](../../data/ecosystem/encyclopedia-snapshot.json) · [Esquema y clasificación](../../lib/encyclopedia/catalog.ts) · [Autoría del proyecto](../../CITATION.cff)

El catálogo de /enciclopedia#evidencia separa 148 repositorios de OsoPanda1 de ocho fichas de archivo. Dos repositorios sin revisión quedan en E0. E1 indica fuente localizada por revisión, sin implicar revisión por pares, autorización, licencia de cada archivo ni despliegue. Los recuentos de archivos corresponden a candidatos del inventario, no al tamaño del repositorio.

- IMPLEMENTED, INTEGRATED y TESTED describen exclusivamente las adaptaciones parciales: integridad y clasificación IKES en [ORION](../../lib/isabella/corpus-provenance.ts) y recomendaciones Guardian en [el núcleo](../../lib/isabella/kernel-input.ts). Ver [evaluación](../../tests/isabella-ml-eval.test.mjs) y [pruebas de capacidades](../../tests/isabella-agent-capability-integration.test.mjs). No equivalen a importar motores completos.
- DOCUMENTED_ONLY identifica dos contratos OpenAPI externos. UNVERIFIED no afirma equivalencia funcional. NOASSERTION y UNDETECTED no conceden derechos.
- Las [federaciones](../../config/federations/registry.v2.json) son mandatos. Las [correspondencias históricas](../../config/federations/taxonomy-adapters.v1.json) solo cambian por decisión registrada del mantenedor.

Para reproducir una cita, exportar JSON indicando filtros, fecha, revisión y URL del archivo; distinguir al titular de la cuenta del autor de TAMV. Comparar el SHA-256 de los bytes originales con la ficha. El resumen del inventario usa JSON canónico de TAMV sobre el documento completo, no sobre la selección. Los dos hashes de entrada identifican los CSV del estudio original. No se asigna DOI ni se afirma certificación externa.

## Propósito

<!-- /coderabbit-ai-generated:v1 -->

Esta enciclopedia organiza definiciones, diseños, contratos, implementaciones observables, pruebas, referencias, decisiones y asuntos abiertos de TAMV Online Network y sus proyectos vinculados. Su propósito es permitir que usuarios, autores, investigadores, evaluadores y desarrolladores rastreen el origen de cada afirmación y distingan la visión del proyecto de una capacidad demostrada.

No otorga aprobación institucional, validez jurídica, acreditación académica, revisión por pares, titularidad intelectual ni garantía de seguridad.

## Navegación principal

| Capítulo | Contenido |
|---|---|
| [00. Prefacio y metodología](00-prefacio-metodologia.md) | Alcance del corpus, atribución, taxonomía de evidencia y límites. |
| [01. Taxonomía general](01-taxonomia-del-ecosistema.md) | Núcleo, áreas funcionales, relaciones entre sistemas. |
| [02. Federaciones y mapas históricos](02-federaciones-y-modelos-historicos.md) | Mapa de siete áreas, seis variantes históricas y brecha con HCU. |
| [03. Proyectos y subproyectos](03-proyectos-y-subproyectos.md) | Ocho repositorios del contrato de federación y módulos vinculados. |
| [04. Módulos técnicos](04-modulos-tecnicos.md) | Aplicación, APIs, HCU, Isabella, MSR, CEV, TPVA y migraciones. |
| [05. Gobernanza, identidad y seguridad](05-gobernanza-identidad-seguridad.md) | LATAMV, CROWN, LGS, identidad, criptografía y privacidad. |
| [06. Ciencia abierta y evidencia](06-ciencia-abierta-evidencia.md) | DOI, ORCID, ROR, repositorios de investigación, recibos y provenance. |
| [07. Librerías, estándares y plataformas](07-librerias-estandares-plataformas.md) | Dependencias versionadas, normas externas y servicios de investigación. |
| [08. Registro bibliográfico](08-registro-bibliografico.md) | Corpus BibTeX de 364 registros y referencias seleccionadas. |
| [09. Matriz de trazabilidad](09-matriz-trazabilidad.md) | Afirmaciones, fuentes, estado, límites y tareas de cierre. |
| [10. Guía de consulta y glosario](10-guia-consulta-y-glosario.md) | Rutas por perfil, FAQs y vocabulario controlado. |
| [11. Inventario y mantenimiento](11-inventario-y-mantenimiento.md) | Fuentes de verdad, actualizaciones y control de cambios. |
| [12. Taxonomías alternativas](12-propuestas-documentales-no-canonicas.md) | Modelos propuestos externos a la taxonomía canónica y reglas de adopción. |
| [13. Investigación externa y protocolo de consolidación](13-investigacion-y-protocolo-de-consolidacion.md) | Descubrimiento de fuentes públicas, estándares, literatura, estados de evidencia y procedimiento reproducible. |
| [14. Éxodo Brutal — manifiesto latinoamericano](14-exodo-brutal-manifiesto-latinoamericano.md) | Testimonio programático y memoria cultural; las afirmaciones cuantitativas conservan su estado declarado. |
| [15. Reconciliación, versiones y respaldos](15-reconciliacion-versiones-y-respaldo.md) | Gobernanza editorial, procedencia, estados de evidencia, conflictos, versiones y cierre verificable. |
| [16. Arquitectura multiuniverso de conocimiento abierto](16-arquitectura-multiuniverso-conocimiento-abierto.md) | Arquitectura federada, grafo de evidencia, ciencia abierta, simulación reproducible y plan de implementación por fases. |
| [17. HCU: perfiles de grafo, modelo federativo y reproducibilidad](12-hcu-perfiles-y-reproducibilidad.md) | Semilla histórica y perfil federativo sintético del HCU, reproducibilidad de la simulación y límites declarados. |
| [18. Registro de integración y reconciliación](18-registro-de-integracion-y-reconciliacion.md) | Decisiones de fusión, numeración, conflictos abiertos y mapa de integración. |
| [19. Secciones pendientes de integración](19-secciones-pendientes-de-integracion.md) | Secciones heredadas que aún no se han revisado contra la evidencia. No son canónicas. |
| [20. Citas, referencias y anexos no canónicos](20-anexos-no-canonicos-y-referencias.md) | Referencias, citas y material de investigación íntegro, marcado como no canónico. |
| [21. Federación, fuentes externas y contratos importados](21-federacion-fuentes-externas-y-contratos.md) | Registro de fusión controlada, manifiestos de nodo, heartbeat y contratos OpenAPI de referencia. |
| [22. Fusión de repos externos Lovable/docs y registro](22-fusion-repos-externos-lovable-y-registro.md) | Inventario observado de repos externos, exclusiones de seguridad y registro máquina-legible. |
| [23. KORIMA CODEX y corpus institucional UTAMV](23-korima-codex-y-corpus-institucional.md) | Manifiestos, reglamentos, ética y lineamientos en fuentes públicas y reglas de adopción. |
| [24. Gobernanza integral de IA (KORIMA Dominios I y VI)](24-gobernanza-integral-ia-dominios-i-vi.md) | Candados, contrato de acción, gates de ciclo de vida y mapeo a controles TAMV existentes. |
| [Suplemento A. Investigación global, evidencia y arquitectura](17-investigacion-global-evidencia-arquitectura.md) | Extensión académica: epistemología, fuentes, grafo de conocimiento, procedencia, seguridad, gobernanza y hoja de ruta. |

## Artefactos transversales de arquitectura y seguridad

- [ANUBIS SENTINEL — blueprint de ciberdefensa verificable](../security/anubis-sentinel-defense-blueprint-v1.md): arquitectura defensiva, modelo de amenazas, diagramas, runbooks y auditoría del prototipo de firma. **Especificación en revisión; no prueba despliegue.**
- [Contrato OpenAPI propuesto de ANUBIS SENTINEL](../security/openapi-anubis-sentinel-v1.yaml): contrato propuesto, no inventario de endpoints implementados.
- [Núcleo de política defensiva](../../lib/security/anubis-policy.ts) y [pruebas de regresión](../../tests/anubis-policy.test.mjs): evaluación determinista fail-closed; la autorización final y cualquier ejecución siguen requiriendo validación en servidor.

## Acceso público y sostenibilidad

- [Portal público de la enciclopedia y modelo de membresías](public-access-and-sustainability.md). El portal web está en `/enciclopedia`; los capítulos actualmente públicos no se consideran contenido premium protegido.

## Registros legibles por máquina

- [Registro interno de fuentes](evidence/source-register.json)
- [Registro de afirmaciones](evidence/claims-register.json)
- [Registro de descubrimiento externo](evidence/external-discovery-register.json)
- [Manifiesto de respaldo y procedencia de la reconciliación](evidence/reconciliation-backup-manifest.json)
- [Auditoría bibliográfica y reconciliación DOI](evidence/doi-reconciliation-audit-2026-12-02.md)
- [Manifiesto histórico del árbol Git de origen](evidence/repository-tree-manifest.json)
- [Manifiesto del árbol de integración — corte 2 de diciembre de 2026](evidence/repository-tree-manifest-reconciliation-2026-12-02.json)
- [Resumen del corpus bibliográfico](evidence/citation-corpus-summary.json)
- [Repositorios públicos relacionados](evidence/related-public-repositories.json)
- [Brechas conocidas](evidence/known-gaps.md)
- [Auditoría técnica ANUBIS SENTINEL + QIS v2.1 y blueprint defensivo](../security/anubis-sentinel-qis-audit-blueprint-v1.md)
- [Registro JSON de afirmaciones ANUBIS SENTINEL + QIS (corte 2026-12-09)](evidence/anubis-sentinel-qis-claims-2026-12-09.json)
- [Censo completo del corpus local de Downloads (corte 2026-12-04)](evidence/downloads-local-corpus-inventory-2026-12-04.json)
- [Inventario de procedencia del corpus local de Downloads (corte 2026-12-03, reemplazado por el censo)](evidence/downloads-local-corpus-inventory-2026-12-03.json)
- [Análisis de brechas del corpus local de Downloads](../audits/downloads-local-corpus-gap-analysis-2026-12-03.md)

## Convenciones de evidencia

| Etiqueta | Significado |
|---|---|
| **DECLARADO** | Una fuente del proyecto afirma una capacidad o intención. |
| **ESPECIFICADO** | Existe un contrato, esquema, procedimiento o diseño. |
| **CÓDIGO OBSERVADO** | Se localizó código relacionado; no implica ejecución. |
| **PRUEBA DOCUMENTADA** | Existe un test/vector; no implica que se haya ejecutado en este corte. |
| **PRUEBA REPRODUCIDA** | Ejecución real ligada a SHA, entorno, comando y resultado. |
| **INTEGRACIÓN DEMOSTRADA** | Un flujo entre componentes pasó pruebas explícitas. |
| **DESPLIEGUE OBSERVADO** | Un servicio se vinculó a un commit y un entorno mediante evidencia. |
| **VERIFICADO EXTERNAMENTE** | Un tercero independiente evaluó una propiedad delimitada. |
| **PENDIENTE / NO IMPLEMENTADO** | La fuente lo declara pendiente o falta evidencia para cerrarlo. |
| **[NO CONSTA EN FUENTES]** | El corpus revisado no respalda el dato. |
| **EN CONFLICTO** | Hay atribuciones incompatibles; ambas procedencias se preservan. |

## Estado de publicación y límites

El árbol fuente fijado por el manifiesto contiene 950 archivos. Se inspeccionó el árbol completo y se leyeron fuentes canónicas de alto impacto, pero no se leyó semánticamente cada archivo del árbol ni el código completo de todos los repositorios relacionados. El manifiesto fija el inventario y la matriz explica qué fuente respalda cada afirmación.

La investigación externa añadida es exploratoria: distingue fuentes localizadas de destinos pendientes de verificación directa. Las bibliotecas externas de investigación no se consideran parte de Git; su consulta no prueba sincronización, licencia de redistribución ni revisión exhaustiva. El corpus bibliográfico local conserva 364 registros, con temas que el propio índice declara inferencias editoriales.

La integración automática o bidireccional con LITLE [NO CONSTA EN FUENTES]. Para declararla pública y canónica se requieren revisión humana, revisión de derechos y privacidad, pruebas de datos/enlaces, aprobación editorial y release con SHA.


### Evidencia primaria del perfil ORCID

El fragmento de ORCID aportado por el titular se conserva como fotografía documental fechada, sin reproducir correos personales: [registro ORCID y obras visibles](./evidence/orcid-profile-snapshot-2026-12-01.md). La transcripción declara 33 obras, pero no representa una exportación completa ni valida de forma independiente la calidad, revisión por pares o estado de implementación de cada trabajo.


## Historial y rutas de legado

La navegación canónica es la tabla de capítulos anterior. Los archivos con nomenclatura de la Enciclopedia V4 se conservan provisionalmente como legado hasta revisar sus referencias entrantes y consumidores. No deben tratarse como una segunda versión canónica. El manifiesto Git incluido en los registros describe el corte histórico indicado en sus metadatos, no el árbol de esta rama.

## Control de versión editorial

La versión editorial 0.2.0 identificó el corte inicial de la estructura nativa; 0.3.0 consolidó los capítulos 14–15, la navegación y los manifiestos de procedencia/respaldo; 0.4.0 añadió la auditoría bibliográfica/DOI y fuentes editoriales/institucionales para corregir metadatos; 0.5.0 incorpora el capítulo 16, amplía cada capítulo con matrices, procedimientos y criterios de cierre, y declara de forma explícita qué sigue siendo propuesta. Ninguna versión editorial implica revisión por pares, auditoría independiente ni release de producción.

### Lector web integrado

El catálogo desplegable y las páginas de lectura se sirven desde la aplicación Next.js; no requieren que el lector abandone el sitio para consultar un capítulo.

- Catálogo: `/enciclopedia`
- Capítulos: rutas de `/enciclopedia/<slug-canónico>`, definidas mediante una lista permitida en `app/enciclopedia/[slug]/page.tsx`.
- Fuente editorial: archivos Markdown versionados bajo `docs/encyclopedia/`.
- Búsqueda y filtros: `components/encyclopedia/encyclopedia-library.tsx`.
- Estilos del catálogo, lector y observatorio HCU: capa de estilos de `app/pearl.css`.
- Pruebas de integridad documental y de cableado HCU: `pnpm docs:encyclopedia:check` y la suite `pnpm test`.

El lector renderiza Markdown mediante componentes React y no inyecta HTML arbitrario. Los capítulos son contenido público versionado en el repositorio; la lista permitida de rutas reduce la superficie de lectura a los documentos enumerados, pero no convierte el corpus en contenido privado ni implementa derechos de membresía.


### Investigación ampliada — corte 2026-12-03

Se incorpora el [capítulo 16: Arquitectura multiuniverso de conocimiento abierto](16-arquitectura-multiuniverso-conocimiento-abierto.md), que convierte literatura y estándares en una propuesta de arquitectura, criterios de aceptación, riesgos y fases de implementación. El término “multiuniverso” se usa aquí para describir espacios de conocimiento federados y modelos/simulaciones interoperables, no como afirmación sobre un multiverso físico. La propuesta no implica que todas las capas estén implementadas o desplegadas.

También se auditó el corpus documental local de `Downloads`, conservado fuera de Git. El [informe de brechas](../audits/downloads-local-corpus-gap-analysis-2026-12-03.md) y el [inventario de procedencia](evidence/downloads-local-corpus-inventory-2026-12-03.json) registran qué estaba incorporado, qué es nuevo, qué contradice al repositorio y qué se excluyó por sensibilidad. El corpus no se versionó, no se ejecutó y no modifica el marcador de preparación.

El censo del 4 de diciembre de 2026 amplía ese inventario a 15.890 archivos explorados, 846 textos únicos, 627 copias duplicadas y 40 documentos leídos semánticamente; los otros 806 no se evaluaron en profundidad. El censo completo está en [`downloads-local-corpus-inventory-2026-12-04.json`](evidence/downloads-local-corpus-inventory-2026-12-04.json) y el análisis en la sección 13.13 del capítulo 13. Distingue tres artefactos MSR con garantías distintas, confirma que ISA-FLOW y ONEX Native no se ejecutan en este repositorio y muestra que al menos 706 de los 846 textos pertenecen a proyectos hermanos o archivos de fondo. Leer un documento no lo convierte en capacidad desplegada.

Búsquedas profundas de literatura activas en Undermind:
- [TAMV Open Knowledge Multi-Universe Architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-abierta%2FTAMV%20Open%20Knowledge%20Multi-Universe%20Architecture)
- [TAMV Verifiable Governance and Reproducible Digital Twins](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-abierta%2FTAMV%20Verifiable%20Governance%20and%20Reproducible%20Digital%20Twins)


### Grafo público de evidencia en JSON-LD

- Endpoint de solo lectura: `/api/public/knowledge-graph`.
- Implementación: `lib/knowledge/public-graph.ts` y `app/api/public/knowledge-graph/route.ts`.
- Incluye nodos de afirmaciones, fuentes internas y referencias externas, además de relaciones tipadas `supportedBy` entre afirmaciones y fuentes.
- Proyección con campos permitidos, JSON-LD, caché HTTP, ETag SHA-256 y respuestas de error sin detalles internos.
- Pruebas de regresión: `tests/public-knowledge-graph.test.mjs` (integrada en la suite general `pnpm test`).

**Estado de evidencia:** código y pruebas añadidos al repositorio; ejecución de pruebas, build y despliegue todavía requieren confirmación por SHA. El hash detecta cambios en la representación, no valida la verdad de las afirmaciones.


### API pública de conocimiento en JSON-LD

- Explorador interactivo: `/multiverso` (búsqueda, filtros por tipo, inspector de metadatos y navegación por relaciones).
- Endpoint: `GET /api/public/knowledge-graph`.
- Contrato técnico y puertas de aceptación: [API pública de grafo de conocimiento v1](../api/public-knowledge-graph-v1.md).
- Proyecta afirmaciones, fuentes internas, referencias externas, repositorios catalogados, registros de descubrimiento, los 364 metadatos bibliográficos y dos modelos HCU que se mantienen separados.
- El modelo HCU federado contiene siete dominios, 21 átomos y 21 relaciones sintéticas/provisionales. La semilla histórica contiene seis dominios, 26 átomos y ocho hiperaristas y se etiqueta como no aplicada a la base de datos.
- El grafo incluye procedencia y estados; no afirma que cada repositorio esté conectado en producción ni que la bibliografía esté plenamente verificada. No distribuye texto completo de artículos protegidos.
- Estado de liberación: implementación y tests de regresión escritos; resultado de ejecución, build y despliegue pendiente de verificación por SHA.


### Biblioteca privada y autorización de membresía

- Biblioteca de acceso: `/enciclopedia/privado`.
- Editor restringido: `/portal/enciclopedia`, solo para roles `admin` y `editor`; la API editorial valida rol, origen, esquema, licencia y versión, y permite borrador/publicación/retiro.
- API de catálogo protegido: `GET /api/encyclopedia/private`; API de capítulo: `GET /api/encyclopedia/private/:slug`.
- La API verifica sesión Better Auth y suscripción individual `active` o `trialing` con periodo vigente; la ruta rechaza por defecto si la comprobación falla y responde con `Cache-Control: private, no-store`.
- Los capítulos privados se almacenan en `encyclopedia_private_content` (migración `0017_encyclopedia_private_content.sql`), nunca en los Markdown públicos. Solo se sirven registros `published` del nivel `individual`.
- **Estado de liberación:** código y migración añadidos; la migración debe aplicarse en el entorno, la tabla debe recibir contenido aprobado y las pruebas de integración/despliegue deben ejecutarse antes de considerar el acceso premium operativo. La biblioteca vacía no representa contenido premium ya disponible.


### Informe de publicación y validación — corte 2026-12-04

- [Informe de validación editorial, referencias y puertas de liberación](evidence/implementation-validation-2026-12-04.md).


Se registra la [expansión bibliográfica del 2026-12-05](evidence/bibliography-expansion-2026-12-05.md): 1247 registros candidatos importados desde un export de gestor de referencias, clasificados y deduplicados, con 664 DOI nuevos frente al corpus de soberanía digital. Son candidatos no verificados; no modifican los capítulos canónicos.


## Registro de capítulos

La enciclopedia tiene **25 capítulos** (00 a 24). Los capítulos 00 a 17 son el cuerpo canónico. El 18 registra la integración, el 19 reúne secciones pendientes de revisión, el 20 contiene citas, referencias y anexos no canónicos, y los capítulos 21 a 24 documentan federación de fuentes externas, fusión de repositorios, KORIMA CODEX y gobernanza integral de IA.

Los 13 archivos que antes compartían número se fusionaron en el capítulo 20. `evidence/chapter-registry.json` registra la clasificación documental canónica. El lector web mantiene dos listas independientes: el catálogo visible en `components/encyclopedia/encyclopedia-library.tsx` y el arreglo `chapters` de `app/enciclopedia/[slug]/page.tsx`. El campo `file` del segundo arreglo determina el Markdown que se carga; cualquier cambio de archivo debe sincronizar ambas listas. El registro JSON no actualiza esas listas por sí solo.

## Registro técnico de implementación y CI

El [capítulo 18.5 — Registro de implementación y CI (31 de diciembre de 2026)](18-registro-de-integracion-y-reconciliacion.md#185-registro-de-implementación-y-ci--31-de-diciembre-de-2026) conserva el corte histórico del 31 de diciembre de 2026, en el que los PR #129–#133 todavía no constaban fusionados. La actualización del 1 de enero de 2027 registra sus fusiones y commits; esa integración de código no sustituye la consulta de checks actuales ni certifica despliegue o producción. El capítulo 18.5 es accesible desde ambos registros del lector: el enlace del catálogo visible y el campo `file` de `chapters` en la ruta dinámica deben permanecer sincronizados.
