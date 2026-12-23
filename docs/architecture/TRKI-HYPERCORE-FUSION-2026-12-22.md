# TRKI + HyperCore Turbo Ω∞ — Consolidación (TAMV)

**Fecha:** 2026-12-22  
**Estado:** `ESPECIFICADO / MAPEO PARCIAL` (no implementado completo, no producción certificada)  
**Fuentes ingeridas:** propuesta TRKI (12 subsistemas) + fusión 24 subsistemas/F1-F7 + contratos OpenAPI/SQL/FastAPI/Docker propuestos + auditoría HyperCore Turbo Ω∞ + nota de viabilidad CPU/GPU.

## Decisión de arquitectura (canónica para TAMV)

1. **TRKI** = capa institucional de conocimiento/investigación (contratos y subsistemas).  
2. **HyperCore Turbo** = capa transversal de ejecución/optimización gobernada (**no** subsistema 25, **no** autoridad).  
3. **Isabella** = motor de inteligencia conectado, sujeto a gates; no autoriza por sí misma.

Cadena obligatoria para operaciones sensibles:
`authn -> tenant+scopes -> CROWN -> consent -> risk -> hypercore mode -> authorized cache -> retrieval -> execution (CPU/GPU) -> Veritas -> final authz -> BookPI/MSR receipt -> delivery`.

## Mapeo honesto a este repo (Next.js/TS)

| Capa | Estado real en repo | Nota |
|---|---|---|
| Identidad/auth | Parcial | rutas/auth y lib/auth existen; no OIDC/PKCE TRKI completo. |
| Gobernanza/CROWN/policy | Parcial | `lib/governance/*`, gates/policy, HAAL policy. |
| Isabella cognitive/mission/HAAL | Parcial/implementado local | `lib/isabella/*` + APIs + tests locales; no modelo multimodal real conectado. |
| BookPI/MSR/ledger/evidence | Parcial | `lib/ledger/*`, `lib/bookpi/*`, `lib/msr/*`, migraciones 0061/0062/0063/0064. |
| Observabilidad | Parcial | métricas/insights nativas + endpoints health/ready/observability. |
| HyperCore (vendoreado) | Primitivas/orquestador en fuente | `services/isabella/src/hypercore/*`, `services/isabella/src/performance/*` (no tocar sin autorización; no producción certificada). |
| TRKI 24 subsistemas | Especificado | contrato canónico en `lib/trki/contract.ts` y endpoint `GET /api/v1/trki/contract`. |
| FastAPI/pgvector/docker TRKI (propuesto) | No integrado | propuesta externa; este repo es Next.js/TS. Requiere decisión de stack antes de código. |

## 24 subsistemas (F1-F7) — estado de consolidación

El catálogo ejecutable está en `lib/trki/contract.ts` (`tamv.trki.contract.v1`).
- Total: 24
- Implementación completa: 0
- Parcial (mapeado a componentes TAMV existentes): 12
- Especificado/no implementado: 12

## Hallazgos P1 que se conservan como backlog (no cerrados aquí)

1. **Cache antes de policy** en variantes HyperCore v1.0.0 (evidencia aportada por auditoría): mover policy/consent antes de cache hit.
2. **Deadlines reales**: `AbortSignal` no basta si adapter no coopera; usar carrera de deadline + estado reconciliable.
3. **Veritas no auto-certificado**: eliminar `pass` preasignados; veredictos independientes con evidencia/versiones.
4. **Auth por defecto** para capacidades sensibles/memoria/side-effects.
5. **Durabilidad/restore** BookPI/MSR: backup/restore/RPO/RTO/WORM solo si se prueba.

## Viabilidad de cómputo (decisión práctica)

- **CPU**: gobernanza, auth, APIs, DB, auditoría, orquestación, caches ligeras, pruebas.
- **GPU NVIDIA**: solo para cargas ML/tensor/multimodal pesadas medidas e integradas (infer/embeddings/training).
- **Apple Silicon**: dev local/pruebas ligeras, no objetivo principal de producción.

## Seguridad/cripto (regla de verdad)

- No presentar HMAC, AES-GCM, Ed25519, SHA-256/512 o “watermark invisible” como equivalentes.
- No validar firmas por longitud; verificar criptográficamente.
- No marcar “supported” sin evidencia documental enlazada y verificación.
- No exponer secretos/2FA/tokens en manifests, logs ni docs.

## Próximos pasos implementables (repo actual)

1. Añadir endpoint OpenAPI para `/api/v1/trki/contract` y smoke test.
2. Definir esquema `tamv.research.document.v1` (TS/Zod) antes de DB.
3. Diseñar migración append-only para catálogo documental/evidencia (después de 0064, con prefijo único).
4. Integrar CROWN+BookPI+rate-limit en cualquier endpoint TRKI nuevo.
5. Conectar verificador/procedencia real solo con evidencia de artefacto/SHA.
