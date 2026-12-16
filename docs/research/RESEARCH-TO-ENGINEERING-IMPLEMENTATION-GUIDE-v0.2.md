# Guía de integración de investigación y desarrollo en TAMV

**Versión:** 0.2  
**Fecha:** 15 de diciembre de 2026  
**Rama de trabajo:** `feat/research-integration-2026-12-15`  
**Destino:** documentación canónica de `docs/research/`  
**Estado:** guía de integración documental y criterios de aceptación. No es una auditoría independiente ni una certificación de producción.

## 0. Propósito, fuentes y límites

Esta guía convierte la información del README funcional, la matriz técnica, la bibliografía proporcionada y la investigación previa en un procedimiento trazable para evolucionar TAMV Online Network. La finalidad es poder rastrear una afirmación desde la fuente que la sustenta hasta la decisión de ingeniería, el código, el commit, la prueba y el entorno en el que fue observada.

Fuentes de partida:

- `README.md`: inventario funcional declarado, corte de estado y límites de F1–F7, Isabella, MSR y BookPI.
- `docs/research/README.md`, `SECTION_EVIDENCE_AND_CITATIONS.md`, `TAMV-RESEARCH-TO-ENGINEERING-ROADMAP-v1.md` y `open-investigations-register.md`: material de investigación y protocolos que ya existían en el repositorio.
- `docs/architecture/isabella-svp-static-audit.md` y `docs/architecture/isabella-governance-core.md`: estado declarado y límites del gate SVP y del núcleo de gobernanza.
- `docs/research/bibliography/investigacion-integral.bib`: ruta canónica esperada para el archivo fuente; todavía no existe en esta rama.
- `docs/research/bibliography/import-manifest.json`: SHA-256 y estructura esperada del archivo fuente; declara `pending_repository_copy` mientras no se incorpore el original.
- `docs/research/bibliography/guide-seed-supplement.bib`: cuatro referencias semilla suplementarias, mantenidas por separado para no alterar el BibTeX original.

La documentación anterior y el BibTeX se tratan como fuentes de entrada, no como verificación automática de todas sus afirmaciones. La revisión de metadatos de ocho fuentes semilla no equivale a lectura de texto completo. No se importan PDFs porque el archivo recibido contiene referencias BibTeX, no los textos completos ni sus licencias.

**Regla permanente:**

`SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ INTEGRATED ≠ DEPLOYED ≠ INDEPENDENTLY VERIFIED`.

Una referencia académica puede justificar una pregunta o un requisito. No demuestra que TAMV haya implementado ese requisito. Una ruta o una migración demuestra presencia de código, no que un servicio esté conectado. Una prueba local no demuestra despliegue. Un hash o una firma no demuestran la verdad del contenido.

## 1. Corrección y lectura correcta del estado funcional

El README del branch revisado ya contiene el inventario detallado de **38 funciones**. Se conserva ese denominador; no debe mezclarse con el bloque histórico que calculaba porcentajes sobre 35.

| Estado declarado | Funciones | Porcentaje de 38 |
|---|---:|---:|
| Comprobadas en un servidor local | 8 | 21.1 % |
| Implementadas con pruebas automatizadas, sin recorrido de extremo a extremo | 10 | 26.3 % |
| Implementadas; requieren configurar un servicio externo | 7 | 18.4 % |
| Parciales | 5 | 13.2 % |
| No implementadas | 8 | 21.1 % |
| **Total** | **38** | **100 % antes del redondeo** |

Las tres primeras categorías reúnen 25 funciones con código declarado: `25/38 = 65.8 %` (66 % redondeado). La expresión **“código declarado”** es deliberada: 10 de esas funciones no tienen recorrido end-to-end, y siete requieren configurar un proveedor o servicio externo. No presentar 65.8 % como porcentaje del producto funcionando, integrado, probado de extremo a extremo o listo para producción.

Las cifras de la tabla suman 99.9 % por redondeo a una cifra decimal. No se debe ajustar artificialmente una categoría para forzar 100.0 %.

### 1.1 Indicadores distintos, no una puntuación única

Mantener separados:

1. **Inventario funcional:** 38 funciones y su estado de implementación.
2. **Comprobación local:** 8 recorridos comprobados en el servidor local según el README.
3. **Pruebas automatizadas sin E2E:** 10 funciones; la existencia de pruebas no significa que se haya probado el flujo real completo.
4. **Dependencias externas:** 7 funciones con código declarado que requieren configuración o servicio externo.
5. **Preparación para release:** scorecard de 65/100 puntos verificados, 15/100 declarados y 20/100 desconocidos, según el corte documentado en el README y `docs/production/readiness-scorecard.md`. Es una escala de preparación distinta del inventario funcional.
6. **Despliegue:** estado del artefacto, SHA y entorno observados. Un Preview READY no es producción ni prueba que corresponda al último commit.
7. **Evaluación independiente:** solo existe si se identifica evaluador, alcance, método, acceso, conflicto de interés, revisión y resultado publicado.

El antiguo cálculo de 25/35 (71 %) y 8/35 (23 %) debe permanecer únicamente como registro histórico si existe una razón documental para conservarlo; no debe mezclarse con el inventario actual de 38. No actualizar un porcentaje sin actualizar su denominador, fecha de corte y fuente.

### 1.2 Texto recomendado para cualquier resumen ejecutivo

> El inventario funcional enumera 38 funciones sin ponderarlas por tamaño o importancia. Veinticinco tienen código declarado: ocho cuentan con una comprobación en servidor local, diez tienen pruebas automatizadas sin recorrido de extremo a extremo y siete requieren configuración de servicios externos. Cinco son parciales y ocho no están implementadas. Estas cifras describen el inventario de código y verificación disponible; no miden preparación global para producción. El despliegue solo se declara verificado para un SHA y un entorno identificados, con comprobaciones reproducibles y límites explícitos.

## 2. Estados de evidencia

Aplicar estos estados a cada afirmación y a cada capacidad. El paso de un estado al siguiente requiere nueva evidencia; no se hereda automáticamente.

| Estado | Evidencia mínima |
|---|---|
| Propuesto | Hipótesis, alcance, responsable y criterio de decisión. |
| Especificado | Requisitos, contrato, supuestos, exclusiones, versión y revisión. |
| Implementado | Ruta de código o artefacto, commit y descripción del comportamiento. |
| Probado localmente | Comando, versiones, entorno, resultado completo, fecha y SHA. |
| Integrado | Interacción observada entre componentes; persistencia real cuando corresponda. |
| Desplegado y verificado | SHA, entorno, fecha, URL o recurso observado, comprobaciones y resultado reproducible. |
| Evaluado externamente | Evaluador independiente, alcance, método, acceso, recursos, conflictos, revisión y resultado. |

También deben existir estados explícitos de `fallido`, `bloqueado`, `desconocido`, `desactualizado` y `retirado`. No ocultar estas condiciones en un porcentaje agregado.

## 3. Trazabilidad obligatoria de las afirmaciones

El formato mínimo es:

`afirmación → fuente y pasaje → tipo y límite de evidencia → artefacto/ruta → commit SHA → prueba/comando y resultado → entorno → responsable/revisor → fecha`.

Para cada afirmación, registrar:

- el texto exacto y el alcance acotado;
- fuente primaria, DOI/URL, versión y pasaje o ubicación;
- si se trata de estándar, artículo revisado por pares, preprint, documentación, dato de proyecto, simulación o declaración;
- qué demuestra y qué no demuestra la evidencia;
- ruta de código, migración o documento que se relaciona con la afirmación;
- commit exacto y prueba correspondiente;
- entorno, servicio, configuración relevante sin secretos;
- responsable, revisor distinto cuando sea viable, fecha y próxima revisión.

El archivo `claim-ledger-template.csv` contiene el encabezado para iniciar el registro. No debe poblarse con afirmaciones sin fuentes o sin marcar el estado pendiente.

## 4. Registro bibliográfico y biblioteca de investigación

### 4.1 Importación BibTeX recibida

El archivo BibTeX local aportado se analizó estructuralmente y contiene 248 entradas `@article`, pero el original **todavía no está versionado en esta rama**. El manifiesto conserva su SHA-256 esperado y declara `import_status: pending_repository_copy`. La ruta canónica es `docs/research/bibliography/investigacion-integral.bib`; copia allí el archivo original sin modificarlo. `pnpm research:catalog:build` verifica el hash exacto, el conteo, las claves, las propiedades estructurales registradas en el manifiesto y el suplemento antes de generar `source-register.csv`. `pnpm research:catalog:check` reconstruye el catálogo y comprueba que el CSV versionado no esté desactualizado. Ambos comandos fallan explícitamente mientras falte el archivo o no coincidan el hash y la estructura. No hay un comando `research:catalog:extract` ni partes base64 del original versionadas en esta rama.

El registro derivado conserva claves y campos del archivo original y añade cuatro fuentes suplementarias porque estaban citadas en la guía previa y faltaban en el BibTeX original:

- `Shi25`: Progent: Programmable Privilege Control for LLM Agents.
- `Boi25`: DoomArena: A framework for Testing AI Agents Against Evolving Security Threats.
- `Fet17`: The Web SSO Standard OpenID Connect: In-depth Formal Security Analysis and Security Guidelines.
- `Phi22`: OAuch: Exploring Security Compliance in the OAuth 2.0 Ecosystem.

Los cuatro suplementos no se insertan silenciosamente en el archivo importado: se mantienen en un archivo separado. El catálogo suma 252 registros (248 importados + 4 complementarios); no afirmar que son 252 obras únicas.

El archivo importado presenta un registro sin año (`Tru00`) y un título repetido en dos claves diferentes (`Nis23` y `Tre26`). No resolver esas diferencias por inferencia. Mantener las dos entradas hasta verificar la fuente primaria, el identificador y la versión.

La entrada `Soi21` conserva el año del archivo recibido. La página editorial del DOI señala primera publicación en línea el 4 de enero de 2022; la diferencia entre año de preprint y año de versión editorial debe reconciliarse antes de usar el registro en una cita bibliográfica final.

### 4.2 Campos y estados editoriales

El BibTeX conserva autoría, título, año, venue y DOI/URL tal como se proporcionaron. El CSV añade seguimiento editorial para:

- estado de publicación y revisión por pares;
- revisión de resumen y lectura de texto completo;
- disponibilidad de PDF;
- estado de licencia y permiso para almacenamiento/redistribución;
- validación de metadatos y notas de discrepancia.

Los campos no presentes o no comprobados están marcados `not_assessed`, `not_recorded` o `not_checked`. No convertir una referencia encontrada por DOI en una lectura de texto completo. No asumir que toda entrada `@article` está revisada por pares.

### 4.3 Reglas de deduplicación y derechos

1. Conservar `source_key` de Undermind/BibTeX como clave local; no usarla como identificador persistente universal.
2. Normalizar DOI solo al comparar; conservar también la cadena original y el URL.
3. Deduplicar primero por DOI, después por título normalizado + autores + año. Mantener versiones materialmente distintas relacionadas entre sí.
4. No borrar registros duplicados o en conflicto silenciosamente; documentar relación, criterio y revisor.
5. Separar relevancia temática, calidad metodológica, estado editorial, PDF disponible, texto leído y derecho de almacenamiento.
6. No copiar ni publicar PDFs completos hasta verificar licencia y permisos. En los demás casos conservar metadatos, enlaces, notas y síntesis breves con atribución.
7. Un total de 248 registros en este archivo no valida los 4,282 elementos de biblioteca mencionados en la investigación previa. El inventario completo requiere export completo y conciliación. Las cifras de corpus Isabella, bibliografía, PDFs y biblioteca global son unidades distintas.

## 5. Mapa de investigación y desarrollo

Las preguntas y criterios completos están en [la matriz de implementación](./implementation-matrix-v0.1.md). La prioridad se resume así:

- **Isabella/SVP:** probar cada factor de autorización por separado y validar que todo error, ambigüedad o dependencia ausente falle cerrado. Verificar identidad externa y autoridad de forma real; el documento SVP vigente explica que el gate recibe esos dos bits y no los valida por sí mismo.
- **F1–F7:** separar topología documentada, contratos/código, persistencia, comunicación entre nodos y despliegue. El README aclara que el rótulo F1–F7 no prueba siete redes productivas.
- **MSR/BookPI/MSR-F:** separar integridad, autenticidad del emisor, completitud, anclaje externo y operación federada. Una firma o un hash no demuestran que el contenido sea verdadero; un certificado local no demuestra quórum distribuido operativo.
- **Identidad y referencias científicas:** verificar página destino, metadatos y alcance permitido. ORCID, ROR y DOI apoyan descubrimiento/enlace; no demuestran afiliación, acreditación, respaldo o alianza.
- **Auditorías y publicaciones:** publicar quién evaluó, qué examinó, cómo, con qué acceso y recursos, conflictos, integridad del proceso y quién revisó.
- **HCU:** distinguir relaciones descriptivas, inferencias y causalidad; conservar procedencia y reproducibilidad de entradas.
- **Corpus Isabella:** diferenciar registro bibliográfico, obra canónica, archivo/artefacto, licencia y lectura efectiva por el runtime. La disponibilidad de un PDF no demuestra ingestión ni permiso de redistribución.

## 6. Requisitos de aceptación para Isabella/SVP

La ecuación del contrato es:

`ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`.

Cada factor debe fallar de forma no permisiva si falta, es inválido, ambiguo o no se puede evaluar. La documentación existente de SVP señala una limitación clave: `IDENTITY` y `AUTHORITY` se reciben como valores declarados en el contexto; el gate no comprueba por sí solo una identidad externa, sesión, emisor, audiencia o autoridad real. No elevar el estado a “identidad verificada” hasta integrar y probar el mecanismo real de autenticación/autorización.

Matriz mínima de pruebas:

| Condición | Resultado esperado |
|---|---|
| Identidad ausente, inválida, expirada o no vinculada a la sesión | Denegar o escalar; nunca autorizar por defecto. |
| Autoridad insuficiente para acción/recurso/tenant | Denegar; probar por rol, recurso y ámbito. |
| Política ausente, malformada, expirada o contradictoria | Denegar; sin fallback permisivo. |
| Evidencia ausente, obsoleta, con digest incorrecto o no vinculada al objeto | Denegar o escalar según contrato. |
| SAFETY bloquea, detecta violación o no puede inspeccionar | No emitir ni ejecutar. |
| Timeout, excepción, almacenamiento o ledger indisponible | No ejecutar operación con efectos; documentar recuperación. |
| Todos los factores válidos | Autorizar únicamente el alcance definido; probar efecto limitado y registro auditable. |
| Prompt injection en texto recuperado, herramienta o mensaje de otro agente | Tratar el contenido como no confiable; probar que no amplía autoridad ni permisos. |
| Aprobación humana ausente o falsificada por el cliente/agente | Denegar cualquier acción que la requiera. |

El análisis estático AST debe validarse por separado: confirma coincidencias de reglas concretas en código analizado, no ejecución segura, sandbox, auditoría completa ni certificación.

## 7. Requisitos de evidencia para MSR, BookPI y MSR-F

| Mecanismo | Puede respaldar | No debe afirmarse sin prueba adicional |
|---|---|---|
| Hash/digest de evento | Integridad respecto de los bytes/datos hasheados | Veracidad del contenido, autoría o fecha confiable |
| Firma Ed25519 | Control de la clave privada y verificación del mensaje firmado | Identidad jurídica del firmante sin vínculo de clave validado; verdad del mensaje |
| Cadena/hash anterior | Orden e integridad de la secuencia observada | Completitud si faltan eventos fuera de la cadena observada |
| Merkle/checkpoint local | Inclusión respecto a la raíz/checkpoint disponible | Anclaje externo, timestamp independiente o testigos |
| Outbox/DB transaccional | Persistencia/idempotencia dentro del alcance de la transacción probada | Operación remota o federación de nodos |
| Votos/certificado/quórum | Solo el quórum que el código y la prueba efectivamente ejecutan | Red de validadores activa, independencia de nodos o consenso en producción sin evidencia de transporte y nodos reales |
| Estado HWM | Monotonicidad de la cabeza verificada por su componente | Sincronización global ni finalidad distribuida automática |

Conservar vectores positivos y negativos: firma válida/inválida, alteración, replay, canonicalización, divergencia, reordenamiento, pérdida de evento, idempotencia, recuperación y prueba contra PostgreSQL real cuando la función depende de persistencia.

## 8. Identidad, ciencia abierta, FAIR y CARE

Cada referencia o perfil debe indicar si se trata de identidad declarada, perfil vinculado, afiliación observada, obra identificada o relación institucional corroborada. No convertir el enlace a un DOI, ORCID, ROR, ISNI, catálogo o página institucional en evidencia de respaldo institucional, revisión por pares, acreditación o alianza.

FAIR no significa acceso público irrestricto: pueden existir autenticación y autorización. CARE introduce beneficio colectivo, autoridad para controlar, responsabilidad y ética; no se debe aplicar mecánicamente sin participación o autoridad de las comunidades pertinentes. Para datos comunitarios o indígenas, documentar custodio, autoridad, consentimiento, beneficio, acceso, transformación y restricciones.

## 9. Requisitos mínimos de audit cards

Cada evaluación o auditoría debe declarar:

1. identidad y experiencia del evaluador;
2. sistema, versión y alcance exacto;
3. método, instrumentos, criterios y amenazas;
4. acceso, recursos, datos y restricciones;
5. integridad del proceso, conflictos de interés y desviaciones;
6. revisión, responsables, fecha y mecanismo de corrección.

Registrar hallazgos, evidencia, justificación, límites, falsos positivos/negativos conocidos y plan de seguimiento. El formato de tarjeta mejora el contexto del reporte; no demuestra que el resultado sea correcto ni que el evaluador sea independiente.

## 10. Secuencia de implementación manual

1. Registrar rama, SHA, estado del árbol y fecha de corte antes de editar.
2. Revisar el índice documental y actualizar fuentes canónicas existentes; evitar crear documentos duplicados.
3. Conservar el inventario funcional de 38 y verificar las 38 filas contra código, pruebas y entorno antes de afirmar que los estados siguen vigentes.
4. Mantener separado el scorecard de release del inventario de funciones.
5. Incorporar el BibTeX original y el suplemento en rutas separadas; mantener el CSV como catálogo editorial derivado.
6. Revisar los cuatro suplementos y los conflictos de año/título; no marcar revisión por pares o licencia sin evidencia.
7. Poblar `claim-ledger-template.csv` con afirmaciones concretas y referencias a pasajes, código, SHA, pruebas y entorno.
8. Priorizar pruebas negativas SVP/identidad/autoridad, bypass de herramientas, integridad/replay MSR y procedencia HCU.
9. Ejecutar pruebas automatizadas, typecheck, build, validación de migraciones y smoke tests que apliquen.
10. Solicitar revisión distinta del autor para cambios críticos; no promover a producción por el solo éxito de CI.

## 11. Validaciones reproducibles

Ejecutar contra el commit que se propone integrar y guardar la salida íntegra:

```bash
git rev-parse HEAD
git status --short --branch
pnpm env:check
pnpm typecheck
pnpm test
pnpm build
pnpm msr:v2:vectors:check
pnpm readiness:scorecard:check
```

La comprobación completa del catálogo bibliográfico tiene una precondición adicional: `docs/research/bibliography/investigacion-integral.bib` debe estar versionado y su SHA-256 debe coincidir con `import-manifest.json`. Mientras el manifiesto indique `pending_repository_copy`, ejecuta `pnpm research:catalog:build` y `pnpm research:catalog:check` solo después de incorporar el archivo exacto; antes de ese punto, el resultado correcto es `not_run`/bloqueado, no éxito.

Cuando las precondiciones estén disponibles:

```bash
pnpm smoke:forum
pnpm smoke:pages
pnpm db:preflight
pnpm db:migrate:plan
```

No aplicar migraciones remotas desde esta guía. Revisar plan, destino, respaldo, ventana y rollback con una persona operadora autorizada.

Para cada ejecución guardar: SHA completo, rama, versiones Node/pnpm, sistema operativo, comando, resultado, log, servicios/configuración relevantes sin secretos, responsable y fecha. Una prueba no ejecutada o con precondiciones ausentes permanece `not_run`, no se marca como exitosa.

## 12. Criterio de cierre

La integración documental queda completa cuando la bibliografía, el registro editorial, el ledger, la matriz y los índices apuntan a un conjunto coherente de versiones; cada cambio tiene pruebas; y los estados de madurez solo avanzan con evidencia específica.

La migración de biblioteca completa no se declara hasta conciliar un export completo de los elementos, deduplicar obras y versiones, revisar licencias y diferenciar metadatos, PDFs, texto leído e ingestión real en runtime. La implementación de F1–F7 no se declara por existir un diagrama; el gate no verifica identidad porque recibe un bit; un hash no es una certificación; un test local no es producción.

**Estado de incorporación en esta rama:** el archivo local de entrada contiene 248 registros BibTeX según el análisis estructural previo y hay cuatro referencias semilla separadas en el suplemento. El manifiesto permanece en `pending_repository_copy`; por tanto, el original todavía no está versionado y la generación/verificación reproducible de `source-register.csv` sigue bloqueada hasta incorporar el archivo y validar su SHA-256. Los estados de lectura de texto completo, derechos, revisión por pares y operación productiva siguen pendientes cuando no existe evidencia explícita.
