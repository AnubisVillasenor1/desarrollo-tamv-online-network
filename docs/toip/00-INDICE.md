# TOIP · TAMV Origin Integrity Protocol — Documentación 0.2

**Titular:** TAMV Online Network · **Versión del protocolo:** 0.2 · **Fecha:** 24 de diciembre de 2026
**Estado:** especificación y prototipo de referencia. No es una infraestructura certificada ni desplegada.

| Documento | Contenido |
| --- | --- |
| 01-CONCEPTUAL-FILOSOFICO | Visión, ideales, misión, principios, motivos y repercusiones |
| 02-PROTOCOLO | Definiciones, requisitos normativos, tipos de registro, algoritmos, estados de verificación |
| 03-ARQUITECTURA | Blueprint, componentes, flujos, límites de confianza, árbol del proyecto |
| 04-API | Interfaz HTTP y de biblioteca |
| 05-FORMATOS-JSON | Formato de cada registro, con ejemplos generados por el código |
| 06-INTEGRACION-TAMV | Unificación propuesta con BookPI, MSR, Isabella, HAAL, TINA y el monorepo |
| 07-SEGURIDAD | Modelo de amenazas, límites y requisitos de producción |
| 08-PRUEBAS | Matriz de pruebas automatizadas y su resultado |
| 09-HOJA-DE-RUTA | Etapas, criterios de aceptación y pendientes |

## Estados de verificación usados en toda la documentación

| Estado | Significado |
| --- | --- |
| Identificado | Se conoce el componente por la descripción del autor |
| Propuesto | Hay diseño de integración, sin código acoplado |
| Comprobado | Implementado y ejecutado en el prototipo con pruebas |
| Validado | Probado en el entorno real con criterios de aceptación |

## Estado real de este paquete

- **Comprobado — implementación de referencia (`services/toip/`, Python):** serialización canónica, firmas Ed25519, hashes SHA-256 y SHA-512, genealogía documental, regla PNSAO, árbol de Merkle con pruebas de inclusión, log append-only con cadena de hashes, verificación de contenido, puntos de control firmados, capa de afirmaciones (SPE) de línea base, API HTTP de extremo a extremo, vectores de prueba reproducibles.
- **Comprobado — port TypeScript en este repositorio (`lib/toip/`):** núcleo, almacén en memoria y PostgreSQL (`PostgresToipStore`), migración `0066_toip_provenance_log.sql` con triggers append-only, adaptador BookPI sobre el registro de evidencias existente y adaptador de anclaje al diario `toip_checkpoints`.
- **Comprobado — API y sitio:** rutas `app/api/v1/toip/*` (verificación pública sin estado; escritura solo con sesión de moderación y origen same-origin), ruta pública `/toip` en el sitio y contrato en `public/openapi.yaml`. Ver `04-API.md` y `06-INTEGRACION-TAMV.md`.
- **Comprobado — pruebas:** `tests/toip-*.test.mjs` (Node) y `services/toip/tests/` (pytest) usando los mismos vectores.
- **Propuesto:** integración con Isabella/HAAL y TINA como consumidores del SPE, perfil poscuántico (ML-DSA), anclaje externo real (sello de tiempo de terceros o cadena), exportador W3C PROV y puente a C2PA.
- **No implementado:** marca de agua, análisis semántico probabilístico, gestión empresarial de identidades, revocación de claves, acreditación de emisores por política formal, sello de tiempo de terceros.
