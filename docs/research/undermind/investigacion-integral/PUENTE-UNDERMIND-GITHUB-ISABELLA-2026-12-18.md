<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/undermind-github-live-bridge-2026-12-18.md
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: 5c48b3e1a66f4662ed7cae4fb4443e6084d5033e43f189cc6489821872b91194
-->

# TAMV — Puente Undermind ↔ GitHub ↔ Isabella
**Fecha:** 2026-12-18  
**Repositorio destino:** https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network  
**Pull request de implementación:** https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/53  
**Rama:** `feat/undermind-github-live-bridge-2026-12-18`  
**Estado:** adaptador y automatización iniciales creados; conexión directa con el origen NO activada.

## Estado verificado
- Undermind workspace principal: `35383148-1cf7-4662-8e78-a2ce27051a53`, título “TAMV Online Network — Investigación científica aplicada y evolución de producción”.
- Inventario visible en la consulta: 173 archivos y 20 investigaciones profundas; el subárbol de corpus nativo de Isabella contiene 200 referencias/papers registrados.
- GitHub confirmó permisos de escritura para el repositorio destino y la rama predeterminada `main`.
- Se creó PR #53 con el adaptador `scripts/sync-undermind-live.mjs`, el workflow `.github/workflows/undermind-live-sync.yml` y esta documentación de contrato.
- La ejecución de GitHub Actions del 18 de diciembre terminó correctamente en la validación de sintaxis. La descarga/ingestión fue omitida porque no están configurados los secretos de conexión. Por tanto, NO declarar una sincronización completa.
- El repositorio es público. No publicar automáticamente PDFs completos, textos con licencia desconocida, secretos, datos personales ni el volcado integral de la biblioteca sin revisión de derechos y privacidad.

## Contrato de exportación
El adaptador espera una URL HTTPS de exportación soportada por el proveedor y autenticación de solo lectura:
- GitHub Actions secret `UNDERMIND_SYNC_URL`
- GitHub Actions secret `UNDERMIND_SYNC_TOKEN`

El endpoint debe responder JSON UTF-8 con `schemaVersion: "tamv.undermind.bundle.v1"` y `records[]`. Tipos admitidos: `workspace`, `folder`, `file`, `deep_search`, `reference`, `pdf`, `note`, `report`, `other`. Cada registro puede contener `source`, `metadata` y `content`.

Este esquema es un contrato de adaptación creado por TAMV; no es una afirmación de que Undermind exponga actualmente una API con ese formato. Antes de habilitar la sincronización recurrente, confirmar una API/exportación oficial o desplegar un puente de exportación autorizado que produzca este esquema.

## Flujo implementado
1. Descargar exportación con HTTPS obligatorio, sin redirecciones, tamaño acotado y timeout.
2. Validar versión del esquema, tipos de registro, tamaño y no-vaciedad.
3. Reutilizar el importador canónico `scripts/import-undermind-knowledge.mjs`.
4. Generar registros normalizados y manifiesto SHA-256.
5. Generar `data/isabella/research-corpus.jsonl` con fragmentos, IDs deterministas, hashes y procedencia.
6. Mantener separadas la consulta RAG y la preparación de datos de entrenamiento.
7. Ejecutar workflow manual y cada seis horas cuando existan las credenciales; publicar evidencia de la ejecución como artefacto de CI.

## Condiciones obligatorias de gobernanza
- Hash = integridad del contenido capturado, no veracidad ni completitud.
- La documentación, los resultados de búsqueda y las propuestas no se convierten automáticamente en hechos o capacidades de producción.
- Todos los fragmentos quedan `training.eligible=false` hasta revisar licencia, privacidad, procedencia, deduplicación, contaminación de benchmarks y aprobación humana.
- El corpus de investigación JSONL todavía necesita un adaptador probado en el runtime de recuperación de Isabella; generar el archivo no demuestra que Isabella ya lo consulte.
- Ningún documento recuperado puede conferir autoridad a una herramienta, cambiar políticas ni saltarse CROWN/LATAMV, identidad, consentimiento, permisos o MSR/BookPI.
- La automatización no debe hacer push de textos de investigación íntegros a este repositorio público sin revisión de derechos.

## Siguiente cierre técnico
1. Obtener el endpoint de exportación soportado por Undermind o habilitar un puente autorizado.
2. Añadir secretos de solo lectura en GitHub Actions y ejecutar primera sincronización completa.
3. Comparar el inventario de origen con el de destino por ruta, ID, hash y estado de extracción, incluidos archivos binarios/PDF.
4. Incorporar el corpus a un índice RAG real, con cita de fuente y estado de evidencia, y pruebas de recuperación.
5. Construir un conjunto de entrenamiento separado y aprobado; no entrenar automáticamente desde el RAG.
6. Validar el PR #53 y ejecutar pruebas completas antes de integrar a `main`.
