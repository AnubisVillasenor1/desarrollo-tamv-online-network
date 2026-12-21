# MD-X4 — Kernel de soberanía y federación (especificación declarada)

**Estado:** `SPECIFIED / DECLARED` (ingestado desde perfil público OsoPanda1).  
**No es:** implementación completa verificada en producción.

## Rol declarado

MD-X4 es el kernel de coordinación, contrato y ejecución soberana del ecosistema TAMV.

## Responsabilidades objetivo

- Firmar, versionar y validar contratos de datos e interfaces intermodulares.
- Federar nodos con límites de aislamiento de fallos.
- Controlar migraciones y compatibilidad.
- Mitigar regresiones arquitectónicas.
- Aplicar políticas de soberanía antes de transmitir datos.
- Coordinar reintentos, timeouts, circuit breakers y recuperación.

## Mapeo actual en este repo (evidencia parcial)

- Contratos/schemas/OpenAPI: `public/openapi.yaml`, `schemas/`, tests de contrato.
- Rate-limit y controles HTTP: `lib/rate-limit/`, `lib/http/`.
- Migraciones/versionado: `migrations/`, `scripts/db-migration-*`.
- Gobernanza/evidence: `lib/governance/`, `lib/msr/`, `lib/evidence/`.

## Brechas

- No existe un runtime MD-X4 único etiquetado como tal con frontera ejecutable completa.
- Falta matriz formal de contratos productor/consumidor por módulo.
- Falta evidencia de federación multi-nodo en operación real.

## Criterio de aceptación futuro

- Contratos versionados + pruebas consumidor/productor.
- Políticas de soberanía aplicadas en rutas de salida de datos.
- Circuit breakers/timeouts/retries con métricas y pruebas de falla.
- Registro BookPI por cambio de contrato.
