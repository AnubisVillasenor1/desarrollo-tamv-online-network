# data/ingest

Manifiestos de ingesta (staging/normalización) para TAMV.

- `export-3-4.normalized.jsonl`: primera pasada normalizada desde RIS (export 3/4).
- `export-3-4.summary.json`: conteos de la misma pasada.

Regla: **no indexar a RAG/productivo** items `rejected`, `duplicate` o `secret-candidate`; `hold` requiere resolución de fuente real.
