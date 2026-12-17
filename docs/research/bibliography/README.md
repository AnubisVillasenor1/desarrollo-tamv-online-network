# Catálogo bibliográfico y procedencia

**Corte de importación:** 2026-12-15  
**Archivo fuente aportado:** `investigacion-integral.bib`  
**SHA-256 del archivo fuente:** `7525a146608dc10590a46749f267873f163d481dae21de5651015cbcccd42d79`  
**Estado de incorporación:** hay seis partes base64 archivadas para el BibTeX original, pero su flujo gzip falla al descomprimirse (`invalid distance too far back`). No se considera verificado el SHA-256 del BibTeX. Por separado, el archivo comprimido del registro bibliográfico heredado sí se reconstruye y valida por SHA-256; conserva 252 registros en un esquema antiguo de 11 columnas.

## Archivos

- `archive/investigacion-integral.bib.gz.part-*.b64`: partes archivadas del BibTeX original; el flujo está actualmente corrupto/incompleto y no puede descomprimirse. Se conservan para recuperación, no como fuente verificada.
- `archive/source-register.csv.gz.part-*.b64`: snapshot comprimido del registro heredado de 252 registros; SHA-256 del contenido descomprimido `b0519e7458c587d78d0b9c1860a540180f3376ffca1886c5ed098f927e9d055b`. Tiene 11 columnas y no equivale al registro actual de 16 columnas.
- `guide-seed-supplement.bib`: cuatro fuentes citadas por la guía previa, ausentes de la bibliografía original y mantenidas aparte para conservar su procedencia.
- `import-manifest.json`: SHA-256 esperado, conteos estructurales y estado explícito de importación.
- `source-register.csv`: salida derivada que genera `pnpm research:catalog:build` cuando el archivo original esté en la ruta canónica.
- `claim-ledger-template.csv`: plantilla para relacionar afirmaciones con fuentes, pasajes, código, commit, pruebas y entorno.

## Procedimiento de importación

1. Para regenerar el catálogo canónico, recupera el BibTeX original íntegro y colócalo sin editar en `docs/research/bibliography/investigacion-integral.bib`.
2. Comprueba que su SHA-256 coincida con el manifiesto.
3. Mientras el original no se recupere, `pnpm research:catalog:build` solo restaura el snapshot heredado de 252 filas y deja explícito que la importación original no está verificada.
4. Ejecuta `pnpm research:catalog:check` para validar la copia del snapshot heredado; no lo interpretes como una reimportación del BibTeX.
5. Después de recuperar el original, reconstruye el registro actual de 16 columnas y verifica todas las discrepancias.

Comandos:

```bash
sha256sum docs/research/bibliography/investigacion-integral.bib
pnpm research:catalog:build
pnpm research:catalog:check
```

El builder distingue dos estados: un archivo original íntegro permite regenerar el registro canónico de 16 columnas; sin él, solo puede restaurar el snapshot legado de 11 columnas si su hash y recuento coinciden. No declara que el BibTeX original haya sido importado/verificado en modo snapshot.

## Resultado estructural declarado para el BibTeX original; requiere restauración para verificación independiente

| Indicador | Resultado |
|---|---:|
| Entradas BibTeX originales | 248 |
| Claves duplicadas en el original | 0 |
| Entradas originales con DOI | 219 |
| Entradas originales con URL y sin DOI | 29 |
| Entradas sin DOI ni URL | 0 |
| DOI repetidos | 0 |
| Entradas sin año | 1 (`Tru00`) |
| Títulos repetidos bajo claves diferentes | 1 par (`Nis23`, `Tre26`) |
| Suplementos de la guía | 4 |
| Total esperado del registro | 252 |

El total 252 representa registros bibliográficos, no obras únicas. El título repetido no se deduplica automáticamente porque podría corresponder a versiones diferentes o a metadatos duplicados.

## Cuatro fuentes semilla suplementarias

- `Shi25`: Progent: Programmable Privilege Control for LLM Agents, arXiv:2504.11703.
- `Boi25`: DoomArena: A framework for Testing AI Agents Against Evolving Security Threats, arXiv:2504.14064.
- `Fet17`: The Web SSO Standard OpenID Connect: In-depth Formal Security Analysis and Security Guidelines, DOI 10.1109/CSF.2017.20.
- `Phi22`: OAuch: Exploring Security Compliance in the OAuth 2.0 Ecosystem, DOI 10.1145/3545948.3545955.

Estos cuatro registros se mantienen separados del BibTeX original. El suplemento no sustituye la verificación de la ficha editorial en el momento de citar.

## Notas de validación y límites

Se cotejaron metadatos de ocho fuentes semilla (`Shi25`, `Boi25`, `Sta25c`, `Fet17`, `Phi22`, `Soi21`, `Wil16`, `Car21`). Ese trabajo no equivale a revisar las 248 referencias ni a leer los textos completos.

- `Soi21` conserva el año del registro original; la ficha editorial indica primera publicación en línea el 4 de enero de 2022. Verificar si se cita preprint o versión editorial.
- El resto del catálogo permanece pendiente de cotejo externo.
- No se afirma que todas las referencias sean revisadas por pares.
- No se afirma disponibilidad de PDF, lectura de texto completo ni permiso de almacenamiento o redistribución.
- La cifra de 4,282 elementos de biblioteca mencionada en la investigación previa requiere un export íntegro y una conciliación independiente.
- Esta bibliografía no equivale al corpus de runtime Isabella y no demuestra ingestión de textos por el runtime.

No copiar PDFs completos a este repositorio hasta verificar licencia y permisos. En ausencia de permiso, conservar metadatos, DOI/URL, notas y síntesis breve con atribución.
