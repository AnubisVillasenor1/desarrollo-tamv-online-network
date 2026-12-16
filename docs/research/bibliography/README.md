# Catálogo bibliográfico y procedencia

**Corte de importación:** 2026-12-15  
**Fuente original:** archivo de usuario `investigacion-integral.bib`  
**SHA-256 del archivo original:** `7525a146608dc10590a46749f267873f163d481dae21de5651015cbcccd42d79`

## Archivos

- `archive/investigacion-integral.bib.gz.part-01.b64` … `part-06.b64`: partes base64 del archivo gzip original. Concatenadas en orden y descomprimidas, preservan byte por byte el BibTeX del usuario. El SHA-256 publicado corresponde al BibTeX descomprimido.
- `guide-seed-supplement.bib`: cuatro fuentes mencionadas en la guía previa pero ausentes del archivo original.
- `archive/source-register.csv.gz.part-01.b64` … `part-03.b64`: partes base64 del catálogo CSV comprimido, derivado de ambos BibTeX; conserva clave, origen, título, año, identificador y estados de revisión.
- `claim-ledger-template.csv`: encabezado para vincular afirmaciones con fuentes, código, commit y pruebas.

Para extraer copias de trabajo sin alterar los archivos archivados, ejecuta `pnpm research:catalog:extract`. El comando concatena las partes `.b64`, valida base64/gzip y materializa `investigacion-integral.bib` y `source-register.csv`. Para validar las nueve partes, el SHA-256 original, los conteos, claves y correspondencia entre BibTeX y CSV, ejecuta `pnpm research:catalog:check`. El comando de validación también corre en CI.

## Resultado estructural de la importación

| Indicador | Resultado |
|---|---:|
| Entradas originales | 248 |
| Claves BibTeX repetidas en el archivo original | 0 |
| Entradas originales con DOI | 219 |
| Entradas originales con URL y sin DOI | 29 |
| Entradas sin DOI ni URL | 0 |
| DOI repetidos en el archivo original | 0 |
| Entradas sin año | 1 (`Tru00`) |
| Títulos repetidos con claves distintas | 1 par (`Nis23`, `Tre26`) |
| Suplementos de la guía previa | 4 (`Shi25`, `Boi25`, `Fet17`, `Phi22`) |
| Registros en el catálogo resultante | 252 |

Las 248 entradas originales se guardan intactas en partes base64 del archivo gzip; el validador confirma el SHA-256 del BibTeX descomprimido y `pnpm research:catalog:extract` materializa una copia sin modificar los bytes de origen. Los cuatro suplementos se mantienen en archivo separado para que el origen de cada registro sea auditable. El título repetido no se deduplica automáticamente: puede corresponder a una versión distinta o a metadatos duplicados y requiere revisión.

## Validación de metadatos

Se realizó cotejo web de metadatos de ocho fuentes semilla: Shi25, Boi25, Sta25c, Fet17, Phi22, Soi21, Wil16 y Car21. Esto no equivale a comprobar todas las 248 referencias ni a leer el texto completo.

Notas específicas:

- `Shi25`: el registro arXiv identifica el trabajo como *Progent: Programmable Privilege Control for LLM Agents*.
- `Boi25`: el registro de proyecto/arXiv identifica *DoomArena: A framework for Testing AI Agents Against Evolving Security Threats* y su lista de autores.
- `Fet17` y `Phi22`: títulos, autores, conferencia y DOI cotejados contra IEEE y la ficha de OAuch/RAID.
- `Sta25c`, `Wil16` y `Car21`: metadatos cotejados contra arXiv, PubMed y la página editorial.
- `Soi21`: la entrada del archivo conserva año 2021, mientras la página editorial del DOI señala primera publicación en línea el 4 de enero de 2022. Revisar si se está citando el preprint o la versión editorial antes de corregir el año.

El resto del catálogo permanece `not_checked` en validación externa. Un DOI sintácticamente válido no acredita que autor, título, año, venue y DOI correspondan entre sí. `metadata_validation_status=web_metadata_crosschecked` en cuatro registros suplementarios y en las fuentes semilla cotejadas significa cotejo de metadatos, no revisión de texto completo.

## Lo que no se afirma

- No se afirma que todos los registros sean obras únicas.
- No se afirma que todas las obras sean revisadas por pares.
- No se afirma que se hayan leído los resúmenes o textos completos.
- No se afirma disponibilidad ni permiso de redistribución de los PDFs.
- No se afirma que los 4,282 elementos mencionados en el workspace estén migrados.
- No se equipara este catálogo con el corpus de runtime Isabella ni con un conteo de PDFs.

Antes de una publicación académica, comprobar la ficha del editor, versión, DOI, año, autoría, tipo de publicación, licencia y cualquier diferencia. Cuando un PDF no pueda almacenarse legalmente, conservar metadatos, URL persistente y notas con atribución.
