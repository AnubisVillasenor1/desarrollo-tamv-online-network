<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Guía manual de integración de investigación TAMV
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: 8e82b915f65792c03c5f4c96cf5ba8b8d7c1ee4ef5a85a2a5408fc7c415b3499
-->

# Guía manual de integración de investigación y desarrollo en TAMV

**Versión:** 0.2  
**Fecha:** 17 de diciembre de 2026  
**Destino previsto en GitHub:** `docs/research/` — ruta propuesta; verificar el árbol del repositorio antes de crearla.  
**Estado:** guía de implementación manual basada en el README y el estado del proyecto que compartió el usuario. No es una auditoría del checkout actual, una revisión independiente del código ni una certificación.

## Propósito y límites

Esta guía organiza cómo incorporar al repositorio TAMV la investigación académica que fundamenta decisiones de arquitectura, seguridad, identidad, gobernanza, evidencia y corpus. El objetivo es que una persona pueda seguir la relación entre una afirmación pública, su fuente, la decisión técnica correspondiente, el código, las pruebas y el estado de despliegue.

El README compartido describe un repositorio con aplicaciones web, APIs, persistencia PostgreSQL/Drizzle, Better Auth, Isabella, SVP, MSR/BookPI, MSR-F, HCU, utilidades, migraciones, documentación y pruebas. Las rutas mencionadas en esta guía provienen de ese README; no se pudieron cotejar con el árbol actual de GitHub. Las rutas bajo `docs/research/` son propuestas, no archivos cuya existencia esté confirmada.

La investigación bibliográfica orienta preguntas y controles, pero no prueba que TAMV implemente una capacidad. Tampoco deben confundirse una especificación, un registro bibliográfico, una prueba local, un despliegue activo y una evaluación independiente. Esta distinción es especialmente importante para F1–F7, Isabella, MSR-F y el corpus Isabella.

## Alcance de la base de investigación

Al corte indicado, el workspace de investigación registra 19 búsquedas profundas completadas, 248 registros asociados directamente a la carpeta principal y 200 registros en la carpeta del corpus Isabella. Son conteos de registros, no necesariamente de obras únicas; los resultados de búsquedas se solapan. El conteo de 4.282 elementos de biblioteca mencionado por el usuario requiere un export completo para poder deduplicar e inventariar cada registro; no se debe declarar una migración completa a partir de los conteos parciales.

Las líneas temáticas que deben conservarse al organizar el repositorio son:

1. **Blockchain:** arquitectura, escalabilidad, consenso, interoperabilidad, privacidad, pruebas de conocimiento cero, auditoría y recuperación.
2. **Federación:** identidad, contratos de API, seguridad de software, procedencia y separación de autoridad entre servicios.
3. **Gobernanza comunitaria:** plataformas cooperativas, soberanía digital, participación y autoridad sobre datos en contextos latinoamericanos.
4. **IA, agentes y gobernanza:** autorización, ataques, evaluación, auditoría y controles del ciclo de vida.
5. **Investigación abierta:** publicación de evidencia, reproducibilidad, FAIR/CARE, procedencia y gobernanza del conocimiento.
6. **Corpus Isabella:** deduplicación, derechos, ingestión, recuperación, atribución de fuentes y evaluación del runtime.
7. **Criptografía poscuántica:** inventario de algoritmos y datos, migración por gates, crypto-agility, custodia de claves y pruebas de interoperabilidad.

El documento **Mapa maestro de evidencia** conserva la síntesis transversal; **TAMV-literature-roadmap-v1** vincula literatura con prioridades de ingeniería; **CORPUS-200-READINESS** registra límites del corpus Isabella. En el repo, el índice de investigación debe enlazar esos documentos canónicos o sus versiones migradas, no duplicarlos sin control de versión.

## Corrección prioritaria del estado funcional

El README suministrado contiene dos denominadores incompatibles. Un bloque calcula porcentajes sobre 35 funciones; el inventario detallado enumera 38. Según las categorías de ese inventario, la aritmética consistente es:

| Estado declarado | Funciones | Proporción de 38 |
|---|---:|---:|
| Comprobadas en un servidor local | 8 | 21,1 % |
| Implementadas con pruebas automatizadas, sin recorrido de extremo a extremo | 10 | 26,3 % |
| Implementadas, requieren configurar un servicio externo | 7 | 18,4 % |
| Parciales | 5 | 13,2 % |
| No implementadas | 8 | 21,1 % |

Las categorías suman 38. Las primeras tres reúnen 25 funciones con código declarado, es decir, 25/38 = 65,8 %. Ese valor **no** significa que 65,8 % del producto esté probado, integrado o listo para producción: incluye siete funciones que requieren configuración externa y diez sin recorrido de extremo a extremo.

El bloque anterior de 25/35 = 71 % y 8/35 = 23 % debe retirarse o marcarse claramente como un corte histórico, no mezclarse con el inventario de 38. El indicador “65 % verificado + 15 % declarado + 20 % desconocido” también debe definirse con unidades, denominador, regla de clasificación y evidencia por elemento. Si es un conteo mixto, presentarlo como distribución de estados, no como una puntuación de preparación para producción.

### Texto recomendado para sustituir el resumen de porcentajes

> **Estado funcional declarado — corte y commit por completar**
>
> El inventario actual enumera 38 funciones, sin ponderarlas por tamaño o importancia. De ellas, 25 tienen código declarado en el repositorio; ocho cuentan con una comprobación en servidor local. Diez tienen pruebas automatizadas, pero no un recorrido de extremo a extremo; siete requieren configuración de servicios externos; cinco son parciales y ocho no están implementadas. Estas cifras describen categorías de código y verificación local; no miden preparación global para producción.
>
> El despliegue productivo solo se informa como verificado cuando se registra el SHA, el entorno, la fecha, las comprobaciones y el resultado observado. La existencia de una ruta, migración, insignia o prueba local no demuestra por sí sola una integración remota o un servicio activo.

Antes de publicar este bloque, actualizar `corte y commit` con el checkout real. El README entregado incluye un corte histórico de `main` en `f35f3f6320aa797a3f0de55c2ee513b5db7d64e2`, fechado el 13 de diciembre de 2026; no asumir que ese es el SHA actual.

## Estados de evidencia que debe usar el repositorio

Aplicar estas etiquetas por afirmación o capacidad. No avanzar una afirmación de nivel solo porque exista una documentación o una prueba de otra capa.

| Estado | Evidencia mínima que debe conservarse |
|---|---|
| Propuesto | Hipótesis, responsable y alcance declarado. |
| Especificado | Requisitos, contrato, supuestos, exclusiones y versión del documento. |
| Implementado | Ruta del artefacto, commit y descripción de la función. |
| Probado localmente | Comando, entorno, resultado íntegro y fecha de ejecución. |
| Integrado | Evidencia de interacción entre componentes y de persistencia real cuando corresponda. |
| Desplegado y verificado | SHA, entorno identificado, fecha, observación reproducible y límites. |
| Evaluado externamente | Evaluador independiente, acceso, método, conflictos, alcance y resultados publicados. |

Registrar también estados no exitosos o no concluyentes: **fallido**, **bloqueado**, **desconocido**, **desactualizado** y **retirado**. Estos estados no deben ocultarse dentro de una puntuación agregada.

## Estructura documental sugerida

Primero revisar el índice canónico de documentación y el contenido existente de `docs/`. Si ya hay documentos equivalentes, actualizar esos archivos y enlazarlos; evitar crear una segunda fuente canónica.

Si no existe una estructura equivalente, incorporar bajo `docs/research/`:

| Archivo propuesto | Función |
|---|---|
| `README.md` | Índice de investigación; enlaces a documentos canónicos y estado de cada línea temática. |
| `source-register.csv` | Registro bibliográfico, versión, DOI/URL, tipo de fuente, revisión de texto completo, licencia y limitaciones. |
| `claim-ledger.csv` | Registro de afirmaciones públicas o técnicas vinculadas a fuentes, rutas, pruebas y estado. |
| `evidence-method.md` | Criterios para clasificar fuentes, evidencia, versiones y evaluaciones. |
| `implementation-matrix.md` | Matriz entre preguntas de investigación, componentes, pruebas y criterios de aceptación. |
| `areas/` | Síntesis por línea: Isabella/SVP, MSR/BookPI/MSR-F, F1–F7, HCU, corpus, investigación abierta y gobernanza. |

En el índice de documentación existente, añadir un enlace a `docs/research/README.md` solo después de verificar la ruta real. Mantener allí el inventario de estudios y las reglas de evidencia; no copiar al README principal toda la revisión bibliográfica.

## Registro bibliográfico y de afirmaciones

### Campos del registro bibliográfico

El registro debe conservar, como mínimo:

```text
source_id, undermind_key, title, authors, year, version, venue,
publication_status, doi_or_url, source_type, peer_review_status,
abstract_reviewed, full_text_reviewed, pdf_status, license_status,
language, topic, methods, main_claim, limitations, added_date
```

`undermind_key` conserva la correspondencia con la biblioteca de investigación; no debe ser el único identificador fuera de Undermind. Conservar DOI o URL canónica, versión del preprint y datos de publicación. Distinguir preprint, artículo de conferencia, artículo de revista, estándar, informe y documentación de proyecto.

### Campos del registro de afirmaciones

```text
claim_id, exact_claim, claim_type, evidence_keys, evidence_location,
limitations_or_counterevidence, repo_path, commit_sha, test_command,
test_result_id, environment, evidence_status, reviewer, reviewed_at
```

Una fila describe una afirmación acotada, no una conclusión general sobre todo TAMV. Por ejemplo:

- “F1–F7 es un modelo documentado” puede marcarse como **especificado** si se enlaza al documento correspondiente; no como siete redes operativas.
- “El gate SVP existe en el repositorio” requiere localizar los archivos en el SHA indicado; no demuestra que cubra todas las herramientas o verifique identidad externa.
- “Un recibo MSR fue firmado” debe identificar clave, payload canónico y verificador; no implica verdad, completitud, anclaje externo ni consenso.
- “Un trabajo tiene DOI o aparece en un catálogo” describe un identificador o registro; no demuestra revisión por pares, respaldo institucional ni alianza.

No incluir secretos, tokens, datos personales ni contenido protegido en los registros. Para artículos de terceros, conservar metadatos y síntesis con atribución; almacenar o redistribuir PDFs completos solo cuando la licencia y los permisos aplicables lo autoricen.

## Matriz inicial de investigación a implementación

Las rutas siguientes aparecen en el README compartido. Confirmarlas antes de editar; el análisis de esta guía no ejecutó ni inspeccionó esos archivos.

| Frente y evidencia | Trabajo manual en el repositorio | Criterio de aceptación |
|---|---|---|
| **Isabella/SVP** — [Shi25, Boi25] | Revisar `lib/isabella/svp-gate.ts`, `lib/isabella/static-audit.ts` y `POST /api/isabella/svp/audit`. Documentar la definición de cada predicado del gate y el límite de cobertura de llamadas. | Cada factor ausente, inválido, denegado o en error produce una salida no permisiva; demostrar que las operaciones con efectos no evaden el gate; guardar pruebas y SHA. |
| **Evaluación de agentes** — [Boi25, Sta25c] | Definir amenazas concretas por entrada no confiable, herramientas, datos recuperados y efectos externos. Separar la tasa de bloqueo de la finalización legítima de tarea. | Para cada escenario guardar componente atacable, ataque, condición de éxito, resultado de seguridad, utilidad, versión de modelo, entorno y límites. |
| **Identidad federada** — [Fet17, Phi22] | Verificar contratos y configuración de cada flujo. Mantener separadas la prueba formal de un protocolo y la conformidad de un proveedor real. | Pruebas negativas de emisor, audiencia, firma, expiración, estado/nonce según el flujo y autorización por recurso; registrar el proveedor y configuración probados. |
| **MSR/BookPI/MSR-F** — [Soi21] | Revisar rutas declaradas como `lib/msr/v2/federation-runtime.ts`, endpoints de votos/certificados/marcas y migraciones asociadas. Relacionar recibo, evento, clave, checkpoint y persistencia. | Vectores de canonicalización; firma válida e inválida; rechazo de alteración y replay; idempotencia y recuperación en base persistente. No afirmar anclaje externo, testigos independientes o consenso sin evidencia específica. |
| **HCU** | Revisar `GET /api/v1/hcu/spec`, `POST /api/v1/hcu/lint` y `POST /api/v1/hcu/replay`. | Salidas deterministas para entradas equivalentes, procedencia de afirmaciones y separación explícita entre relaciones descriptivas, inferencia y causalidad. No presentar visualización como predicción validada. |
| **Ciencia abierta y datos** — [Wil16, Car21, Soi21] | Registrar procedencia, licencia, custodio, condiciones de acceso y transformaciones de cada dato o paquete de investigación. | Metadatos descubribles y reglas de acceso claras. FAIR no significa acceso irrestricto; CARE no se debe aplicar mecánicamente sin autoridad y participación comunitaria. |
| **Corpus Isabella** | Usar `CORPUS-200-READINESS` como antecedente, actualizarlo con el inventario del repo y enlazar cada elemento a fuente, versión, deduplicación y derecho de uso. | No llamar “ingestado” a un registro bibliográfico o PDF disponible: comprobar texto, almacenamiento persistente, índice, lectura en runtime y evaluación de recuperación. |
| **Migración PQC** — [Bas25c, Oua26, Das20] | Incorporar *TAMV_PQC_Bridge_Propuesta_Final_v1.1* y **Puente PQC de TAMV** como propuesta candidata. Inventariar algoritmos, endpoints, claves y vida útil de los datos; separar transporte, firmas, sobre de mensajes y evidencia duradera. | No declarar producción por una prueba aislada. Reconciliar suites 7/7 y 17/17; identificar commit/comando/entorno; revisar canonicalización, combiner, autenticación y rotación de claves, downgrade y replay persistente; exigir interoperabilidad, pruebas negativas, medición y revisión independiente. |

### Puerta de integración para la propuesta PQC

La propuesta *TAMV_PQC_Bridge_Propuesta_Final_v1.1* debe integrarse con el mismo control de evidencia que el resto de TAMV. Sus gates P0–P6 son un plan propuesto, no una autorización ni un calendario aprobado. El primer paso es producir el inventario P0; los perfiles F1–F7 no deben darse por elegidos antes de conocer algoritmos actuales, vida útil de datos, dependencias, custodios y necesidades de recuperación.

| Etapa | Acción manual | Evidencia que debe guardarse |
|---|---|---|
| P0 — Inventario | Localizar RSA, ECC, DH, Ed25519, hashes y protocolos; clasificar activos y vida útil | Repositorio/commit, servicio, propietario, dato protegido y prioridad |
| P1–P2 — Pilotos | Probar transporte híbrido y firmas duales en entornos aislados | Capturas de negociación, vectores válidos/ inválidos, métricas y resultados negativos |
| P3 — Sobre | Revisar y probar el formato de mensaje y el combiner | Especificación versionada, revisión independiente, fuzzing, interoperabilidad y política anti-downgrade |
| P4–P5 — Retención y agilidad | Probar rotación, verificación histórica y cambio de algoritmo | Procedimiento de recuperación, pruebas históricas y ausencia de downgrade |
| P6 — Retiro | Proponer desactivación de algoritmos anteriores | Fuentes oficiales verificadas y decisión de gobernanza registrada |

La referencia entregada informa 7/7 pruebas en la sección principal y 17/17 en el Anexo A. Aclarar si una suite amplía a la otra y vincular ambas con artefactos reproducibles. El ejemplo del contador anti-replay no demuestra persistencia o atomicidad; las pruebas deben cubrir reinicio, concurrencia, múltiples réplicas y recuperación. La función llamada `jcs` debe evaluarse contra una codificación canónica especificada, no aprobarse por su nombre. La CLI de OpenSSL con archivos temporales es referencia de sandbox, no código desplegable.

Un estudio de Fabric respalda que una capa de firma PQ puede probarse de manera incremental, pero deja las capas nativas de identidad, endorsement y TLS clásicas y su benchmark es acotado [Oua26]. La revisión de diseños híbridos advierte que el combiner y la política frente a downgrade afectan las garantías [Bas25c]. Estos trabajos fundamentan qué evaluar, no sustituyen pruebas del repositorio TAMV.

### Requisitos de prueba para el gate SVP

La siguiente matriz es un plan de pruebas, no una afirmación de que esas pruebas existan. Adaptar estados y nombres a la implementación real.

| Condición | Resultado de seguridad esperado | Evidencia a guardar |
|---|---|---|
| Identidad ausente, inválida o no vinculada a la sesión | No autorizar; responder según el contrato existente | Prueba, ruta, código de respuesta y log redactado |
| Autoridad insuficiente para la acción o recurso | No autorizar | Prueba positiva y negativa por rol/recurso |
| Política ausente, malformada, expirada o contradictoria | No autorizar; no usar un valor permisivo por defecto | Pruebas de parsing y de error |
| Evidencia requerida ausente, obsoleta o no vinculada al objeto | No autorizar o derivar a revisión conforme al contrato | Caso, fuente y regla que falla |
| Control de seguridad bloquea la acción | No autorizar; conservar motivo auditable sin secretos | Resultado y evidencia de no ejecución |
| Error inesperado, timeout o dependencia no disponible | No autorizar operaciones con efectos | Prueba de fallo y verificación de ausencia de efecto |
| Todos los predicados válidos | Autorizar solo el alcance permitido | Prueba positiva con efecto limitado y datos de auditoría |

El componente estático debe evaluarse por separado del gate de autorización. Verificar que el análisis AST inspecciona entradas sin ejecutar el código candidato, que sus reglas se versionan y que los resultados distinguen hallazgo, limitación y falso positivo. Una auditoría estática no equivale a sandbox, revisión humana ni certificación.

Progent aporta un ejemplo de autorización determinista por herramienta y de actualizaciones que no amplían permisos sin aprobación; su garantía depende de que todas las llamadas relevantes pasen por el control y no demuestra que la política inicial sea correcta [Shi25]. DoomArena recomienda modelar explícitamente el componente atacable, el ataque y el resultado que cuenta como éxito, y evaluar seguridad junto con utilidad [Boi25]. Sus resultados tampoco sustituyen pruebas de TAMV.

### Requisitos de evidencia para evaluaciones

Al publicar un resultado de prueba o auditoría, registrar los seis campos propuestos por las *audit cards*: quién evaluó, qué sistema y versión se evaluaron, cómo se evaluó, con qué acceso y recursos, qué conflictos o restricciones existieron, y quién revisó los resultados. Documentar además justificación, supuestos y limitaciones. El marco de [Sta25c] organiza información de reporte; no demuestra que la evaluación sea correcta ni que usar el formato mejore por sí solo la calidad.

## Incorporación de la biblioteca completa

La meta de incluir la investigación en el repositorio debe ejecutarse mediante un inventario versionado, no copiando automáticamente cada PDF. Para migrar el conjunto de 4.282 elementos mencionado por el usuario:

1. Exportar el listado completo en RIS, BibTeX, CSV u otro formato con DOI, título, autores, año, fuente, resumen, cite key y estado de PDF.
2. Normalizar DOI y otros identificadores persistentes; deduplicar por DOI y, si falta, por título normalizado, autores y año. Mantener versiones distintas cuando sean materialmente diferentes, enlazadas como preprint/publicación.
3. Guardar cada registro con `undermind_key`, identificador canónico, fecha de importación y estado de revisión. Registrar duplicados y conflictos; no borrar filas silenciosamente.
4. Clasificar por línea primaria y permitir líneas secundarias justificadas. La suma de carpetas no debe presentarse como número de obras únicas.
5. Separar relevancia temática, calidad metodológica, estado editorial, disponibilidad del PDF, lectura de texto completo y permiso de almacenamiento. Son atributos distintos.
6. Incluir texto completo solo con licencia o permiso confirmado. En los demás casos, almacenar metadatos, enlace persistente, notas originales y resumen con citas.
7. Para el corpus Isabella, mantener por separado `bibliographic_record`, `canonical_work`, `artifact`, `license_review` e `runtime_ingestion`. La readiness existente indica 200 registros con PDF disponible, derechos no verificados y cero textos cuya ingestión al runtime haya sido comprobada; actualizar esos valores solo con evidencia nueva.

La disponibilidad de un PDF dentro de una herramienta de investigación no establece permiso para guardarlo o redistribuirlo. FAIR permite autenticación y autorización; no exige que todo dato sea abierto [Wil16]. Para datos indígenas o comunitarios, CARE coloca autoridad, beneficio colectivo, responsabilidad y ética en el centro; sus principios requieren la participación de las comunidades pertinentes [Car21].

## Validaciones manuales por iteración

Los comandos siguientes aparecen en el README compartido. Son instrucciones para ejecutar, no resultados confirmados por esta guía. Correrlos en el SHA que se pretende integrar y guardar salida, fecha y entorno:

```bash
pnpm env:check
pnpm typecheck
pnpm test
pnpm build
pnpm msr:v2:vectors:check
pnpm readiness:scorecard:check
```

Cuando apliquen y estén configuradas sus precondiciones:

```bash
pnpm smoke:forum
pnpm smoke:pages
pnpm db:preflight
pnpm db:migrate:plan
```

No aplicar migraciones remotas como parte de esta guía. Revisar el plan, respaldo, destino y autorización operacional con una persona mantenedora autorizada. No inferir la causa de una falla de CI sin logs; no tratar una prueba de contrato como prueba end-to-end.

Para cada ejecución conservar: SHA completo, rama, versión de Node/pnpm, sistema operativo, comando, resultado, log, servicios y configuración relevantes sin secretos, y responsable. En la documentación pública, reportar por separado fallos, bloqueos y pruebas no ejecutadas.

## Secuencia de implementación manual

1. **Fijar el estado inicial:** registrar rama y SHA; crear una rama de trabajo; revisar el estado del árbol y no incluir secretos.
2. **Inventariar documentación:** revisar `README`, índice canónico y archivos bajo `docs/`; identificar duplicados y documentos históricos. No reemplazar rutas hasta cotejarlas con el árbol real.
3. **Corregir métricas:** unificar el inventario de 38 funciones; retirar o fechar el bloque de 35; definir la base de cada métrica y separar código, pruebas, integración y producción.
4. **Crear o actualizar el índice de investigación:** enlazar los documentos existentes y las siete líneas temáticas; registrar fecha de corte y alcance.
5. **Poblar el registro de fuentes:** importar el export completo, preservar cite keys de Undermind y agregar identificadores canónicos, estado editorial, método, limitaciones y licencia.
6. **Poblar el ledger de afirmaciones:** comenzar por F1–F7, SVP, MSR/MSR-F, HCU, las plataformas externas nombradas y estado del corpus Isabella.
7. **Añadir pruebas faltantes de mayor riesgo:** priorizar denegación por defecto y bypass del gate; después identidad/API, integridad/rollback de MSR y procedencia de afirmaciones HCU.
8. **Ejecutar validaciones:** guardar resultados contra un SHA exacto; actualizar estados solo según la evidencia obtenida.
9. **Revisar el cambio:** asegurar que cada afirmación tiene fuente y alcance; que no hay PDFs sin permisos, secretos, métricas contradictorias o promesas de producción no probadas.
10. **Integrar y fechar:** enlazar desde los índices canónicos, registrar cambios y conservar el historial de versiones. No declarar migrados los 4.282 elementos hasta conciliar el export completo.
11. **Para PQC, detenerse en cada gate:** actualizar estados solo con evidencia reproducible y una decisión humana registrada; no convertir los escenarios cuánticos ni los perfiles sugeridos en garantías o fechas de despliegue.

## Fuentes académicas semilla para el registro

Estas fuentes sustentan principios metodológicos y diseños de evaluación; no validan por sí solas el código TAMV. Guardar sus metadatos completos en el registro del repositorio y conservar el cite key para correspondencia con la biblioteca.

| Clave | Uso acotado en esta guía | Identificador bibliográfico |
|---|---|---|
| [Shi25] | Control determinista de llamadas de herramientas y restricción de expansiones de permisos; no prueba que TAMV esté cubierto. | arXiv:2504.11703 |
| [Boi25] | Modelado explícito de amenazas y medición conjunta de seguridad y utilidad en agentes. | DOI: 10.48550/arXiv.2504.14064 |
| [Sta25c] | Campos de reporte para contexto, método, acceso, integridad y revisión de evaluaciones; propuesta no validada como intervención. | DOI: 10.48550/arXiv.2504.13839 |
| [Fet17] | Propiedades formales de OIDC bajo un modelo y supuestos definidos; no certifica proveedores desplegados. | DOI: 10.1109/CSF.2017.20 |
| [Phi22] | Diagnóstico puntual de 100 proveedores públicos OAuth/OIDC en 2022; no es medida actual universal. | DOI: 10.1145/3545948.3545955 |
| [Soi21] | RO-Crate como descripción y empaquetado de artefactos/procedencia; no establece verdad, reproducibilidad ni derechos. | DOI: 10.3233/DS-210053 |
| [Wil16] | FAIR: accesibilidad mediante protocolos, con autenticación/autorización permitidas; no certifica calidad ni exige acceso irrestricto. | DOI: 10.1038/sdata.2016.18 |
| [Car21] | CARE + FAIR para futuros de datos indígenas; autoridad y participación comunitarias, no aplicación mecánica. | DOI: 10.1038/s41597-021-00892-0 |

## Criterio de cierre

La integración está completa únicamente para el alcance que tenga inventario, documentación y evidencia verificable. La propuesta PQC v1.1 está documentada como línea de trabajo, no como migración ya ejecutada. Un índice bibliográfico no equivale a revisión completa; una síntesis no equivale a auditoría; la existencia del código no equivale a prueba; la prueba local no equivale a producción; una firma o hash no equivale a verdad o certificación; un modelo federativo no equivale a una federación activa.

La guía se preparó a partir del README compartido y de materiales existentes en el workspace. Antes de aplicarla, cotejar todos los nombres de archivo, rutas, comandos, conteos y estados contra el checkout actual del repositorio y actualizar la fecha y SHA de cada evidencia nueva.
