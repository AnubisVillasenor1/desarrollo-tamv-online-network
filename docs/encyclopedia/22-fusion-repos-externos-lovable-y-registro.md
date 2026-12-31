# 22. Fusión controlada de repos externos (Lovable/docs) y registro de fuentes

## Estado

- **Clasificación:** registro de integración / inventario de fuentes externas
- **Evidencia:** observada por inspección de estructura y conteo de archivos (2026-12-30)
- **Verificación operativa:** UNVERIFIED

## Propósito

Documentar la segunda ola de fusión controlada solicitada para ampliar la enciclopedia y orientar mejoras de APIs/código, sin importar secretos, PII ni binarios no auditados.

## Fuentes revisadas

| Repositorio | Observado | Integración |
|---|---|---|
| `OsoPanda1/repo-docs-hub` | App Vite/React/shadcn (110 `.tsx`, 19 `.ts`), `supabase/`, **`.env` presente** | **No importado al runtime.** Contiene stack Supabase/Lovable ajeno a la política TAMV (sin Supabase/OpenAI directo como base nueva). `.env` no leído/copied. |
| `OsoPanda1/analiza-este-lovable-tamv` | 80 `.docx`, 5 `.txt`, imágenes, `.rdp/.lnk` | **Solo indexado.** Binarios/documentos personales no importados por riesgo de PII/no auditoría. |
| `OsoPanda1/new-beginnings` | Mezcla grande: 205 `.tsx`, 162 `.docx`, 66 `.ts`, media/zip/crdownload, colisión de rutas `README.md`/`readme.md` | **Solo indexado.** Se excluyeron binarios/media/docx y contenido potencialmente personal. Código no fusionado por conflicto de arquitectura y falta de auditoría. |

## Artefactos TAMV creados

- `data/federation/external-sources.json` — registro máquina-legible de fuentes externas, conteos observados, política de importación y exclusiones.
- `app/api/federation/heartbeat/route.ts` — expone presencia del registro de fuentes (mejora API local, read-only).

## Política aplicada

- **Secretos:** prohibido copiar/leer/exponer (`.env` u otros).
- **PII/binarios personales:** no importar `.docx`/media/zip/RDP/LNK sin revisión manual.
- **Código:** solo deltas nativos aislados y compatibles con TAMV; no fusionar apps Lovable/Supabase completas.
- **Afirmaciones:** importación = referencia/índice; no equivale a despliegue, certificación ni funcionalidad productiva.

## Siguientes extracciones seguras (propuestas)

1. Extraer solo especificaciones técnicas/API de texto (no binarios) tras revisión.
2. Convertir ideas de `new-beginnings/src/core/*` en módulos TAMV nativos pequeños con pruebas, sin copiar árbol completo.
3. Revisar `repo-docs-hub` por componentes UI reutilizables y reimplementarlos en Next/TAMV (sin Supabase/.env).
4. Mantener registro de procedencia por archivo importado.
