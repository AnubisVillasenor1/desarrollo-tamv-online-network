# 09 · Hoja de ruta

| Etapa | Entrega | Criterio de aceptación |
| --- | --- | --- |
| 0.2 (actual) | Núcleo, API de referencia, SPE de línea base, documentación | Suite pytest de `services/toip/tests/` aprobada |
| 0.4 (actual, comprobado) | Port TypeScript, API Next.js, PostgreSQL con triggers append-only, adaptadores BookPI y anclaje local, página `/toip`, Dockerfile y perfil de compose | Los mismos vectores pasan en Node (`tests/toip-*.test.mjs`); rutas y contrato OpenAPI en el repo |
| 0.3 | Revocación y rotación de claves; segunda firma poscuántica; sello de tiempo de tercero; pruebas de consistencia del log | Pruebas de revocación y de consistencia; vectores nuevos |
| 0.5 | SPE con modelo vía HAAL; revisión humana; métricas de calidad de juicios | Evaluación con banco etiquetado y umbrales fijados antes |
| 0.6 | Exportador W3C PROV; puente a C2PA; marca de agua como señal complementaria | Documentos exportados validan contra los esquemas |
| 1.0 | Auditoría externa; política de acreditación; licencia definida | Informe de auditoría sin hallazgos críticos |

## Pendientes inmediatos
- Definir la licencia con asesoría legal.
- Decidir el proceso de acreditación de emisores y de disputa de origen.
- Elegir el sistema de anclaje externo (el actual es un diario local en PostgreSQL).
- Exponer un flujo administrativo para `accreditIssuer()` (hoy solo existe en la capa de servicio).
