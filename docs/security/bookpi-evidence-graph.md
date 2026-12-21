# BookPI Evidence Graph (mínimo implementado)

## Qué es
Cadena append-only de evidencia (hash SHA-256 encadenado) con sello opcional Ed25519.
Tipos: `decision`, `code_change`, `evidence`, `test`, `deployment`, `result`.
Estados: `declared`, `verified`, `failed`, `superseded`.

## Código
- `lib/evidence/graph.ts` — modelo + store JSONL + verificación.
- `lib/evidence/graph-db.ts` — store Postgres (transacción + FOR UPDATE).
- `migrations/0061_bookpi_evidence_graph.sql` — tabla `public.bookpi_evidence_nodes`.
- `app/api/v1/governance/evidence/route.ts` — GET/POST protegidos (bearer secret, rate-limit, no-store).
- `app/gobernanza/evidencia/page.tsx` — vista read-only local.
- `scripts/bookpi-evidence.mjs` — CLI local (verify/append).

## Configuración
- `TAMV_EVIDENCE_GRAPH_STORE=file|db` (default file)
- `TAMV_EVIDENCE_GRAPH_FILE=./data/security/evidence-graph.jsonl`
- `TAMV_EVIDENCE_GRAPH_SECRET=` (>=32 chars, requerido para API)
- Sellado opcional: `TAMV_INTEGRITY_SIGNING_PRIVATE_KEY_PEM` / `TAMV_INTEGRITY_KEY_ID`

## Límites
- Store file es local/efímero en serverless.
- Migración 0061 no aplicada automáticamente en DB objetivo.
- No es prueba de producción ni auditoría externa.
