# Importación de conocimiento desde Undermind

**Corte de migración:** 15 de diciembre de 2026  
**Repositorio destino:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**Rama de trabajo:** `research/undermind-library-import-2026-12-15`

Esta carpeta registra una importación versionada de dos espacios de trabajo Undermind vinculados al programa TAMV Online Network. La fuente no expuso una carpeta llamada literalmente `General`, `/General/` ni `/biblioteca/`; el inventario parte de las raíces y carpetas temáticas que la integración sí devolvió.

## Descripción académica de `investigacion-integral`

`investigacion-integral` es el repositorio central de investigación interdisciplinaria sobre las bases científicas, técnicas y sociopolíticas de TAMV e Isabella. Integra búsquedas bibliográficas, registros académicos, textos completos disponibles y documentos de síntesis para relacionar la literatura con preguntas de arquitectura, seguridad, gobernanza, interoperabilidad, procedencia y evaluación. Su función no es acumular referencias, sino organizar una base de conocimiento trazable que permita fundamentar decisiones, identificar vacíos y distinguir lo que la evidencia respalda de lo que sigue siendo una propuesta.

El trabajo se organiza en seis líneas:

1. **Blockchain:** escalabilidad, consenso, privacidad, pruebas de conocimiento cero, interoperabilidad y recuperación.
2. **Federación:** identidad, contratos de API, procedencia y seguridad de software.
3. **Gobernanza comunitaria:** plataformas cooperativas y soberanía digital, con atención a contextos latinoamericanos.
4. **IA, agentes y gobernanza:** seguridad, autorización, evaluación y auditoría de sistemas agénticos.
5. **Investigación abierta:** publicación de evidencia, reproducibilidad, FAIR/CARE y gobernanza del conocimiento.
6. **Corpus Isabella:** organización del corpus, recuperación de información y arquitectura de un LLM nativo.

Al corte del **15 de diciembre de 2026**, el espacio principal reúne 19 búsquedas profundas completadas, un mapa maestro de evidencia, una hoja de ruta y documentos de arquitectura y preparación del corpus. El espacio complementario contiene nueve búsquedas de licenciamiento híbrido, propiedad intelectual y gobernanza. Las cifras de referencias son registros, no necesariamente obras únicas: los resultados de búsquedas se solapan entre sí y con las carpetas temáticas. La inclusión de una publicación tampoco implica que se haya leído su texto completo ni que tenga igual fuerza probatoria que las demás.

El criterio rector es mantener explícita la cadena entre **fuente, afirmación, método, contexto, limitación e implicación**. Se distingue entre estudios empíricos y propuestas conceptuales, resultados formales y pruebas de implementación, así como preprints y publicaciones revisadas por pares. También se separa la evidencia que orienta el diseño de TAMV de la evidencia que demostraría que una función está implementada, probada, desplegada o evaluada de manera independiente.

En consecuencia, esta colección es una **base de investigación en desarrollo**, no una revisión sistemática exhaustiva de todo su contenido, una auditoría técnica de los sistemas TAMV ni una certificación de sus resultados. Su propósito es hacer posible una investigación acumulativa, crítica y verificable, y dejar visibles tanto los fundamentos disponibles como las incertidumbres y tareas de validación pendientes.

## Fuentes

- [Investigación científica aplicada y evolución de producción](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53)
- [Licenciamiento híbrido, propiedad intelectual y gobernanza](https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4)

## Contenido importado

| Activo | Resultado de esta importación |
|---|---|
| Pertenencias bibliográficas de las carpetas curadas del espacio principal | 480 filas de pertenencia, 476 claves de cita únicas; todas las rutas de carpeta inspeccionadas fueron paginadas. |
| Metadatos de la biblioteca curada | 476 registros con año, título, medio, autoría, disponibilidad de PDF y DOI cuando el origen lo proporcionó. |
| Resultados de búsquedas profundas | 28 informes completados importados en Markdown con el objetivo, informe, citas/ranking visible y enlace de origen. |
| Cobertura adicional del segundo espacio | 157 claves únicas de las primeras 20 referencias expuestas en modo estándar en sus nueve búsquedas profundas. |
| Catálogo combinado | 633 referencias únicas por pareja `workspace_id + cite_key`; 583 con DOI en el índice combinado. Las claves de cita son locales al espacio y no deben considerarse globalmente únicas. |
| Documentos de trabajo | 62 documentos copiados desde un inventario de 64 documentos visibles; 10 fueron importados con redacción automática de patrones de credenciales. |
| Material excluido por privacidad | `CV.txt` y `Carta_YUN_Anubis.txt` quedaron registrados pero no fueron copiados al repositorio. |
| Artículos en PDF | Los cuerpos de los PDF no se redistribuyen en este repositorio. El catálogo conserva metadatos, DOI, estado de disponibilidad y referencias al origen. |

## Navegación

- [Índice bibliográfico JSON](library/references-index.json)
- [Metadatos bibliográficos del espacio científico](library/references-metadata.csv)
- [Metadatos de citas de búsquedas en el espacio de licenciamiento](library/workspace-5a993225-references-metadata.csv)
- [Pertenencias por carpeta (CSV)](library/folder-membership-index.csv)
- [Manifiesto de archivos de origen](source-file-index.csv)
- [Notas de alcance y privacidad del manifiesto](source-file-index.md)
- [Informes de búsqueda profunda](deep-searches/)
- [Documentos importados](source-documents/)

La página de la aplicación que permite consultar y filtrar el catálogo es **[`/estudio/biblioteca`](../../app/estudio/biblioteca/page.tsx)**. Esta ruta busca localmente sobre el índice JSON incluido en el repositorio; no realiza llamadas ocultas a Undermind ni necesita una sesión del proveedor para mostrar los registros ya importados.

## Fidelidad, derechos y límites

1. El índice de 476 referencias curadas procede del árbol de carpetas expuesto por Undermind y está completo respecto a las páginas/rangos consultados en esa estructura.
2. Para las nueve búsquedas profundas del espacio de licenciamiento, se importaron las referencias que el modo estándar expuso en sus primeras 20 posiciones. **No se declara que el índice de esas búsquedas sea exhaustivo** sobre todas las posiciones ni que cubra la biblioteca global completa de Undermind.
3. La indicación de que existe un PDF es un metadato del proveedor, no una licencia de republicación. Los PDF permanecen en el sistema de origen.
4. La redacción de credenciales fue automática y conservadora; no sustituye una auditoría profesional de secretos. Antes de hacer merge, los documentos importados deben revisarse con los escáneres secretos/licencias y el pipeline de CI del repositorio.
5. El CV y la correspondencia privada se excluyeron por privacidad. Su contenido requiere aprobación explícita y una decisión de campo por campo antes de cualquier publicación.
6. Los informes de literatura comparan TAMV con investigaciones externas; **no certifican, avalan ni validan de forma independiente** las implementaciones del proyecto.
7. El contenido quedó en una rama separada para revisión. Ni el archivo del repositorio ni un PR abierto constituyen confirmación de despliegue en Vercel o publicación en producción.

## Auditoría de importación

- [CSV de pertenencias bibliográficas](library/folder-membership-index.csv) registra la fuente exacta por fila.
- [CSV de documentos fuente](source-file-index.csv) registra la ruta de Undermind, el destino del repositorio, el estado de importación y el enlace de origen.
- [JSON bibliográfico](library/references-index.json) preserva el identificador del espacio, fuente del registro, DOI y rutas de carpeta cuando están disponibles.
- Cada informe de búsqueda en `deep-searches/` incluye su ruta de origen y enlace Undermind en el encabezado.

**Regla de publicación:** `DECLARADO ≠ ESPECIFICADO ≠ IMPLEMENTADO ≠ PROBADO ≠ DESPLEGADO ≠ VERIFICADO INDEPENDIENTEMENTE`. La migración de conocimiento conserva la procedencia de las afirmaciones; no eleva su nivel de evidencia por el mero hecho de copiarlas.
