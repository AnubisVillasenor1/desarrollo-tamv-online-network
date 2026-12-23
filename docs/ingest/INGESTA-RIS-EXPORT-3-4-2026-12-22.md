# Ingesta RIS (export 3/4) — TAMV

**Fecha:** 2026-12-22  
**Estado:** `IMPLEMENTADO (primera pasada)` / `NO INGERIDO A RAG PRODUCTIVO`  
**Fuentes:** `C:\Users\tamvo\Downloads\export (3).ris`, `C:\Users\tamvo\Downloads\export (4).ris`

## Resultado (evidencia generada)

Artefactos generados en repo:
- `data/ingest/export-3-4.normalized.jsonl` (manifest normalizado, 1 registro por línea)
- `data/ingest/export-3-4.summary.json` (resumen de conteos)
- `scripts/ingest-ris-manifest.mjs` (regeneración reproducible; redacta sensibles)

Resumen (primera pasada heurística):
- Total registros: **2291** (export 3: 89, export 4: 2202)
- Resolución: **hold 1730 / duplicate 515 / rejected 46**
- Dominio: **unknown 1235 / isabella 379 / governance 278 / legal 156 / platform 122 / deploy 71 / docs 31 / xr 10 / ops 9**
- Sensibilidad: **internal 2277 / secret-candidate 9 / restricted 5**

## Qué se hizo (real)
- Parseo RIS (`TY/TI/AU/ER`) y normalización a esquema `tamv.ingest.item.v1`.
- Dedupe por título normalizado (marca `duplicate` + `duplicate_of`).
- Clasificación heurística por título (dominio/sensibilidad/resolución).
- Redacción de títulos potencialmente sensibles (credenciales/token/2FA/webhook secret) como `[REDACTED-SENSITIVE]` + `rejected`.
- Generación de manifest JSONL + resumen JSON.

## Limitaciones (honestas)
- El RIS fuente trae **metadatos insuficientes** (solo TY/TI/AU). No hay URL/DOI/fecha/resumen/hash de contenido.
- La clasificación es **heurística por palabras clave**: útil para triage, no para verdad final.
- Hay mojibake de codificación en algunos títulos fuente; se preserva `title_raw` y se normaliza `title_norm`.
- **No se ingirió contenido a RAG/index productivo** porque no hay fuentes resueltas ni gate de licencia/sensibilidad completo.

## Gate de ingesta TAMV (obligatorio antes de indexar)
Un ítem solo pasa a `INGEST-READY` cuando:
1. Fuente resuelta (`path` o `url` real) y accesible.
2. Hash de contenido calculado.
3. Tipo/MIME identificado.
4. Sensibilidad validada (sin secretos/PII no autorizada).
5. Dominio confirmado (humano o regla validada).
6. Licencia/proveniencia registrada.
7. Trazabilidad registrada (quién/cuándo/herramienta).

## Siguiente paso funcional
1. Resolver `hold` de alta prioridad (Isabella/gobernanza/deploy/docs) a archivos/URLs reales.
2. Extraer texto de fuentes resueltas (PDF/DOCX/MD/audio transcript) en staging.
3. Chunking + embeddings/indexado en pipeline separado con evidencia.
4. Bloquear `secret-candidate/rejected` en CI/lint de ingesta.
