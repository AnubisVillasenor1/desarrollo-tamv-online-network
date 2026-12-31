<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/TAMV-multiuniverso-architecture-v1.md
Migration status: curated source document; research/specification only; no implementation claim.
Content SHA-256: b7e941bca99697e3112d67017c22a1e4488ec910e16b116b3cd161e8f6eb9204
Rights status: review required before redistribution or reuse of third-party material.
-->

# TAMV — Arquitectura multiuniverso de conocimiento abierto: matriz de integración científica

**Versión:** 1.1 · **Fecha de base:** 2026-12-03 · **Actualización documental:** 2026-12-17 · **Estado:** síntesis de investigación para implementación; no es una revisión sistemática publicada ni una certificación de TAMV. Se incorpora el puente PQC como propuesta candidata, no como componente validado. Los conteos y estados de componentes describen el corte reportado el 4 de diciembre de 2026 y no se revalidaron aquí; consultar **Mapa maestro de evidencia** para las salvedades y prioridades actuales.

## Propósito
Conectar el conocimiento reunido en el proyecto con decisiones implementables en el repositorio OsoPanda1/desarrollo-tamv-online-network y los sistemas relacionados. Esta nota complementa, no reemplaza, TAMV-literature-roadmap-v1.md ni las búsquedas especializadas previas. La arquitectura pública de referencia se incorpora en docs/encyclopedia/16-arquitectura-multiuniverso-conocimiento-abierto.md.

## Búsquedas profundas nuevas
- [TAMV Open Knowledge Multi-Universe Architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Open%20Knowledge%20Multi-Universe%20Architecture) — completada; 271 trabajos relevantes en resultados consultados. Hallazgo: preferir grafos de conocimiento interoperables y espacios de datos federados con identificadores persistentes, mapeos de esquema, procedencia y validación de simulaciones; no una afirmación literal de multiverso.
- [TAMV Verifiable Governance and Reproducible Digital Twins](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Verifiable%20Governance%20and%20Reproducible%20Digital%20Twins) — completada; 271 trabajos relevantes en resultados consultados. Hallazgo: componer eventos versionados, procedencia, firmas y pruebas de inclusión con autorización por política, aislamiento por tenant y validación/UQ de gemelos; la criptografía no prueba verdad.
- Búsquedas previas consultadas: infraestructura científica abierta, procedencia y evaluación verificable; interoperabilidad federada, identidad y contratos de API; seguridad de software/procedencia; interoperabilidad blockchain, gobernanza, auditoría, recuperación y prototipos poscuánticos; gobernanza comunitaria y soberanía digital latinoamericana; enciclopedia TAMV y trazabilidad académica.

## Lectura de texto completo realizada
1. **Wilkinson et al. (2016), FAIR** — DOI 10.1038/sdata.2016.18. FAIR define encontrabilidad, accesibilidad mediante protocolos, interoperabilidad y reutilización con licencias/procedencia. No equivale a apertura irrestricta; los metadatos pueden ser públicos aunque los datos estén restringidos.
2. **Carroll et al. (2021), CARE + FAIR** — DOI 10.1038/s41597-021-00892-0. La publicación debe considerar beneficio colectivo, autoridad para controlar, responsabilidad y ética. El consentimiento y la autoridad comunitaria se aplican durante el ciclo de vida.
3. **Soiland-Reyes et al. (2022), RO-Crate** — DOI 10.3233/DS-210053. Un paquete con metadatos JSON-LD relaciona datos, código, workflows, personas, licencias y resultados. No garantiza reproducibilidad si faltan dependencias, datos o instrucciones.
4. **Collins et al. (2024), validación de modelos basados en agentes** — DOI 10.18564/jasss.5258. Métodos complementarios incluyen comparación empírica, sensibilidad, análisis de datos, visualización, trazas y revisión de stakeholders. Validez depende del propósito, no de la inmersión visual.
5. **Lin et al. (2020), TRUST** — DOI 10.1038/s41597-020-0486-7. Se incorpora como referencia de sostenibilidad y confianza de repositorios; en este turno se cotejó metadata, no se leyó el texto completo.
6. **Baseri et al. (2025), migración blockchain en era cuántica** — DOI 10.1109/COMST.2025.3621113. Revisión sobre evaluación de riesgo, arquitecturas híbridas y migración por etapas; sus propuestas conceptuales no son despliegues validados [Bas25c].
7. **Ouadrassi et al. (2026), firmas ML-DSA-65/ECDSA en Hyperledger Fabric** — DOI 10.1109/ACCESS.2026.3735938. Prototipo de firma PQ a nivel de aplicación; varias capas nativas permanecen clásicas y la evaluación es de un entorno acotado [Oua26].
8. **Das et al. (2021), PQFabric** — DOI 10.1109/ICBC51069.2021.9461070. Prototipo híbrido de firmas para Fabric, con límites de versión, alcance y evaluación; no demuestra migración productiva [Das20].

## Límites de las herramientas de investigación
- CitedEvidence recuperó registros recientes sobre objetos FAIR, repositorios y armonización de artefactos. Parte de los resultados 2025–2026 son preprints, posters o informes con pocas citas; no deben elevarse a consenso por ser recientes.
- CitedEvidence no permitió iniciar Deep Research por requisito de plan. Elicit devolvió api_access_denied porque el plan conectado no incluye acceso API. No describir esas tareas como ejecutadas.
- Wolfram contextualizó conceptos de teoría de grafos y análisis de redes, pero sus búsquedas semánticas para “multiverse” y varios términos específicos devolvieron “No Results Found”. Las referencias documentales sobre centralidad, comunidades y grafos sirven como apoyo matemático general, no como validación de la arquitectura TAMV.
- Los resultados de búsqueda automáticos son instrumentos de descubrimiento. Verificar fuentes en DOI/editorial/repositorio y conservar licencia, versión y limitaciones.

## Hallazgos de las búsquedas profundas completadas

### Grafo de ciencia abierta y reproducibilidad
- Los grafos de ciencia abierta difieren en entidades, granularidad, identificadores, licencias y modelos de datos. La interoperabilidad exige un núcleo común flexible, mapeos semánticos y adaptadores; JSON-LD/RDF o una API no resuelven por sí solos las diferencias semánticas. Referencia: Aryani et al. (2020), DOI 10.1007/978-3-030-55814-7_16.
- FAIR Computational Workflows subraya la necesidad de versionar workflows, dependencias, parámetros, entradas/salidas, entorno y procedencia. DOI 10.1162/dint_a_00033 (metadata del índice: 2019).
- RO-Crate/Workflow Run RO-Crate permiten capturar entidades, acciones y parámetros de ejecuciones, pero la cobertura de entorno/recursos puede ser parcial y la posibilidad de reejecución no equivale a reproducibilidad. Leo et al. (2024), DOI 10.1371/journal.pone.0309210.
- Los estudios de código y notebooks computacionales documentan fricción real en ejecución y reproducción; convertir “se publicó” en “es reproducible” requiere una prueba repetida con entorno, dependencias y outputs preservados.

### Gemelos digitales y credenciales
- Kapteyn et al. (2021), DOI 10.1038/s43588-021-00069-0, relaciona estado físico, observaciones, actualización del modelo, cantidades de interés y decisiones bajo incertidumbre. La demostración de operación simulada no prueba validación en el sistema real.
- La revisión de DIDs/VCs (Mazzocca et al., 2025; DOI 10.1109/COMST.2025.3543197) apoya tratar identidad y credenciales como afirmaciones que deben ser verificadas por un consumidor con política explícita; una credencial no reemplaza autorización ni validación.

### Verificación bibliográfica
CitedEvidence verificó por título y DOI siete referencias adicionales: Aryani et al. (2020), Goble et al. (2019), Leo et al. (2024), Kapteyn et al. (2021), Trišović et al. (2022), Samuel & Mietchen (2024) y Mazzocca et al. (2025). El registro de Sigstore presentó una discrepancia título/DOI en el índice y no se añadió a la bibliografía canónica hasta resolverla. El año de la versión de revista de RO-Crate se normalizó a 2022; la lectura realizada vía Undermind correspondía a una versión anterior.

## Matriz evidencia → decisión → implementación → aceptación

| Área | Fundamento | Decisión | Implementación concreta | Prueba de aceptación |
|---|---|---|---|---|
| Publicación | FAIR e identificadores persistentes | Hacer el corpus encontrable y reutilizable | Enciclopedia, catálogo de fuentes, metadatos por recurso, exportación abierta | Rutas y enlaces válidos; JSON validado; licencia visible si se conoce |
| Derechos comunitarios | CARE complementa FAIR | Apertura compatible con derechos y autoridad | Consentimiento, custodio, condición de acceso y proceso de retiro | Datos restringidos no se publican sin autorización |
| Procedencia | PROV-O y RO-Crate | Relacionar artefactos y transformaciones | Source register, claim ledger, paquetes de investigación | Tercero identifica origen, versión, transformación y dependencias |
| HCU | Validación de modelos basados en agentes | Separar visualización, hipótesis y modelo validado | Esquema versionado, fuentes y estados, laboratorio de simulación | Repetición documentada; sensibilidad e incertidumbre reportadas |
| Criptografía | Firmas, hashes y Merkle; migración PQC por etapas | Demostrar integridad y origen bajo supuestos, no verdad; no tratar el puente PQC propuesto como despliegue | Eventos canónicos, digest, actor, política, checkpoints y gates PQC versionados | Pruebas de manipulación, replay, reintentos, recuperación, interoperabilidad y revisión de protocolo |
| Federación | Investigación de APIs y OIDC | Cada dominio mantiene autoridad sobre sus recursos | Adaptadores read-only, OpenAPI, scopes, timeout y contract tests | Smoke test por runtime, autorización negativa e idempotencia |
| IA | NIST AI RMF y literatura de agentes | El modelo propone, el sistema determinista autoriza | Permisos por herramienta, aislamiento, aprobación humana y red-team | Casos de inyección, exfiltración y acción no autorizada bloqueados |
| Cadena de suministro | in-toto, Sigstore y SBOM | Vincular fuente, build y artefacto | CI provenance, lockfiles, SBOM y verificación | Artefacto vinculado al SHA y workflow; consumidor verifica policy |
| Sostenibilidad | TRUST y commons governance | Costes, responsables, métricas y apelación | Cost ledger, roadmap público y gobernanza | Coste real y proyección separados; métricas con denominadores |
| Multilingüismo | Interoperabilidad de metadatos | Conservar lengua original y traducción con procedencia | language, translatedFrom, autor y revisor de traducción | Búsqueda probada en español y portugués |

## Modelo técnico de multiuniverso
No es una afirmación de multiverso físico. Es una colección de espacios con límites de confianza explícitos: documental, técnico, evidencia, gobernanza, territorial, simulación y federación. Cada espacio tiene custodios, reglas, esquema y madurez propios. Una conexión no crea confianza transitiva ni concede permisos.

Nodos sugeridos: Claim, Source, Dataset, SoftwareArtifact, ExperimentRun, Policy, Decision, Repository, Deployment, Model, Community, License, Review. Relaciones sugeridas: cites, derivedFrom, implements, testedBy, deployedAs, contradicts, supersedes, governedBy, derivedInRun, authorizedBy. Las relaciones que expresan afirmaciones necesitan fuente y fecha.

## Estados de evidencia
- **Propuesto:** idea o hipótesis sin contrato aprobado.
- **Especificado:** requisitos y comportamiento documentados.
- **Implementado:** código/artefacto existe en un commit identificable.
- **Probado:** pruebas ejecutadas y resultados preservados.
- **Desplegado:** entorno verificado sirve el artefacto o commit.
- **Validado externamente:** entidad independiente evaluó alcance, método y resultado.
- Excepciones: bloqueado, fallido, desactualizado o retirado.

La progresión no es automática. Un hash no prueba veracidad; una firma no prueba competencia; un despliegue no prueba eficacia científica.

## Roadmap
### P0 — Reconciliar y preservar
Inventariar repositorios, fuentes, archivos, licencias, DOI/PID, dependencias, artefactos publicados y estado de despliegue. Deduplicar por identidad, no por nombre; conservar historial y conflictos.

### P1 — Publicar conocimiento público
Enciclopedia navegable, bibliografía verificable, registro de afirmaciones, metodología, historial de cambios y licencias. Mantener público lo autorizado; no exponer secretos ni datos personales.

### P2 — Grafo de evidencia navegable
Consulta desde afirmación a fuente, requisito, código, prueba y despliegue. Exportación abierta, relaciones tipadas y filtros por estado. No llamar al HCU grafo completo hasta tener esquema y persistencia probados.

### P3 — Paquetes reproducibles
Piloto RO-Crate para 1–3 experimentos con código, datos permitidos, dependencias, semilla, instrucciones, salida y entorno. CI limpia y comparación de outputs.

### P4 — Simulador HCU
Definir propósito del modelo, sistema representado, fuentes, supuestos, incertidumbre, calibración, sensibilidad y validación. No denominar gemelo digital operativo sin vínculo medido con sistema real y sincronización.

### P5 — Federación
Comenzar con adaptadores read-only y contratos por runtime; después escritura bajo permisos mínimos, idempotencia, compensación y auditoría. Un inventario de repositorios no equivale a integraciones operativas.

### P6 — Gobernanza y sostenibilidad
Publicar quién decide, apela y audita; incorporar CARE para datos comunitarios; calcular costes reales; medir contribuciones, uso y calidad sin extrapolaciones no demostradas.

### Migración criptográfica PQC propuesta
La propuesta *TAMV_PQC_Bridge_Propuesta_Final_v1.1* y su integración **Puente PQC de TAMV** agregan gates P0–P6 para inventariar el uso criptográfico, probar transporte y firmas híbridas, revisar el sobre de mensajes, validar retención/rotación y planear el retiro de algoritmos heredados. Este plan no sustituye los gates de arquitectura anteriores y todavía requiere ajuste al inventario real y aprobación de gobernanza.

La literatura recomienda tratar la transición como un problema de sistemas: combinadores, políticas de downgrade, identidad, transporte, almacenamiento y capacidad importan junto con el algoritmo [Bas25c]. Un prototipo de Fabric demuestra una integración PQ de capa de aplicación, pero mantiene clásicas capas nativas y no es una validación para TAMV [Oua26].

Antes de convertir la propuesta en requisitos técnicos, reconciliar los informes de 7/7 y 17/17 pruebas del sobre, fijar código y entorno, revisar codificación canónica, autenticación y ciclo de vida de claves, y demostrar persistencia anti-replay. La referencia con CLI y archivos temporales, las pruebas reportadas y los perfiles propuestos no acreditan producción ni seguridad independiente.

## Estado técnico al corte de integración

La enciclopedia pública, el capítulo de arquitectura, la API GET /api/public/knowledge-graph y el explorador /multiverso ya tienen código registrado en el repositorio. El índice actual contiene 40 fuentes internas, 49 referencias externas, 40 afirmaciones, 38 repositorios deduplicados, 51 registros de descubrimiento, 364 registros bibliográficos y dos modelos HCU separados. Wolfram recalculó los conteos esperados de la proyección: **673 nodos y 680 relaciones**, con 52 relaciones de afirmación-fuente. Son conteos de metadatos, no medidas de calidad científica ni prueba de despliegue.

La UI consume la API real, permite búsqueda por metadatos, filtro por tipo, inspección y recorrido de relaciones. El contrato de la API incluye ETag SHA-256, caché y proyección de campos permitidos. **La ejecución de tests, typecheck, build y despliegue del SHA final aún no están verificados**; por tanto, la capacidad se clasifica como implementada en código pero no certificada en producción.

## Gates de publicación mundial
- Fuente con metadatos suficientes, enlace estable y licencia/condición de uso declarada.
- Revisión de derechos, privacidad y consentimiento.
- Afirmación con estado y limitación; ninguna capacidad descrita como operativa sin prueba.
- Citas y DOI cotejados cuando estén disponibles.
- Paquetes reproducibles para resultados computacionales relevantes.
- Tests de enlaces, esquemas, accesibilidad y seguridad en CI.
- Despliegue enlazado al SHA, con resultado y fecha.
- Proceso de corrección, apelación y retiro.
- Exportación a formatos abiertos para reducir dependencia del proveedor.

## Fuentes primarias clave
- Wilkinson et al. (2016), https://doi.org/10.1038/sdata.2016.18
- Carroll et al. (2021), https://doi.org/10.1038/s41597-021-00892-0
- Soiland-Reyes et al. (2021), https://doi.org/10.3233/DS-210053
- Collins et al. (2024), https://doi.org/10.18564/jasss.5258
- Lin et al. (2020), https://doi.org/10.1038/s41597-020-0486-7
- Page et al. (2021), PRISMA 2020, https://doi.org/10.1136/bmj.n71

## Declaración de integridad
Esta nota es una síntesis de literatura aplicada y un plan de ingeniería. No es una revisión sistemática publicada, auditoría independiente ni certificación. No implica que TAMV tenga hoy una red de consenso, un gemelo digital validado, federación universal o pipeline de experimentos reproducibles en todos sus módulos. La implementación debe demostrarse por artefacto, pruebas y despliegue.
