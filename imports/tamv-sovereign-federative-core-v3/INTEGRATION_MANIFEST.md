# TAMV Sovereign Federative Core V3 — Integration Manifest

## Estado
- **Clasificación:** importado como snapshot de referencia (no cableado al runtime Next.js/TAMV).
- **Fuente local:** `C:\Users\tamvo\Downloads\Descargar TAMV Sovereign Federative Core V3.zip` (importado por solicitud del usuario).
- **Fecha de importación:** 2026-03-29 (sesión local).

## Contenido observado
- `TAMV_Unified_Native/federative_core/` — MVP Python: `CROWN`, `BookPI` (SQLite hash chain + HMAC), pipeline hexagonal hot/cold, `HyperCoreTriplet`, `FederativeRuntime`, tests (`unittest`).
- `TAMV_Unified_Native/native_cloud/` — registro/passes nativos (Python) + tests.
- `TAMV_Unified_Native/transfer/` — transferencia/backup/restore (Python) + tests.
- `TAMV_Unified_Native/skillgateway/` — variante Python de SkillGateway + SQL/script/tests.

## Integración realizada (quirúrgica)
- Snapshot copiado a `imports/tamv-sovereign-federative-core-v3/` para trazabilidad y evaluación técnica.
- Sin cableado a `app/`, `lib/`, `scripts/` de producción, ni a CI/deploy.
- `imports/` ya está excluido por `tsconfig.json` (sin impacto en typecheck del runtime).

## No integrado / límites (UNVERIFIED / no reclamado)
- **No desplegado, no producción, no certificación, no SSAC, no cumplimiento legal.**
- No se integró al runtime TS/Next.js por duplicación/conceptos ya existentes en TAMV (CROWN/BookPI/federación/hypercore/SkillGateway TS v0.2 en `tools/tamv-skillgateway`).
- La variante SkillGateway Python del ZIP **no reemplaza** `tools/tamv-skillgateway` (V0.2 TS, ya verificada con tests).
- No se ejecutaron pruebas Python del snapshot en esta integración (entorno Python/pruebas no ejecutadas aquí).
- No se verificó seguridad criptográfica, persistencia PostgreSQL/RLS, mTLS, aislamiento de plugins, recuperación ante fallos, carga ni auditoría independiente.
- El ejemplo de clave `b"k"*32` del blueprint/código es demostrativo; no usar en despliegue real.

## Revisión de seguridad (observada, limitada)
- No se detectaron archivos `.env`/credenciales reales dentro del ZIP por inspección de nombres.
- No se copió PII/identificadores personales.
- Cualquier uso futuro debe pasar revisión de secretos y no exponer claves/material criptográfico.

## Siguiente paso seguro (si se solicita)
1. Extraer solo deltas no duplicados (p. ej. contrato de transfer/registry) con adaptador TS y tests.
2. Comparar modelo CROWN/BookPI del snapshot contra implementación TAMV existente antes de portar lógica.
3. No tocar `services/isabella/`; ejecutar gates (`typecheck`, `security:secrets`, tests relevantes) tras cualquier cableado real.
