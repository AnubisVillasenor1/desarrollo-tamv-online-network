# Archivo DeepSeek saneado — 2026-12-27

Ingesta documental de la exportación `deepseek_data-2026-12-27` (formato de exportación v3) dentro del
repositorio, generada con `tools/deepseek-archive/build-deepseek-archive.mjs` y verificada por
`tests/deepseek-archive.test.mjs`.

## Contenido

| Archivo | Qué contiene |
|---|---|
| `manifest.json` | Esquema, conteos, lenguajes y SHA-256 de cada archivo. |
| `sessions.index.json` | Metadatos por sesión: título, fechas, mensajes, lenguajes, extractos saneados, encabezados de respuesta y número de correos detectados. |
| `sessions.digest.md` | Índice legible agrupado por año con el arranque de cada conversación. |
| `code-catalog.jsonl` | Un registro por bloque de código único (2.636): sesión, mensaje, lenguaje, líneas, hash, flags de riesgo y estado `candidate-unverified` u `hold`. |
| `code-candidates.jsonl` | 841 bloques funcionales (Python, TypeScript, JavaScript, SQL, Solidity, Rust; ≥15 líneas; sin secretos, PII ni patrones peligrosos) con su contenido. |

## Límites (léase antes de reutilizar)

- **No se copian conversaciones completas ni archivos adjuntos.** El texto original (≈7,1 M caracteres)
  y los adjuntos de la exportación (38 MB) permanecen fuera del repositorio por tamaño y datos personales.
- Los extractos tienen correos redactados y espacios normalizados; los teléfonos no se redactaron en
  texto libre porque el detector produce falsos positivos sobre fechas e identificadores.
- **Los candidatos de código son material de archivo NO verificado.** No se importan desde `app/`,
  `lib/` ni `services/`; no se ejecutaron ni se probaron. Cualquier reutilización debe pasar por
  revisión, pruebas y la compuerta de procedencia (TOIP/BookPI) del repositorio.
- Los bloques con secretos, `eval`, `new Function`, `execSync`, HTML inyectado, SQL destructivo o
  correos quedan en estado `hold` y su contenido no se publica en este archivo.
- Los conteos son de la exportación del 2026-12-27; no describen el estado actual de ningún sistema.
