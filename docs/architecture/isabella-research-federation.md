# TAMV ↔ Isabella research federation contract

**Status:** contract and first API surfaces are present on feature branches. Automated Figshare-to-RAG ingestion, durable corpus persistence and production deployment are **not** established.

## Component ownership

| Component | Responsibility | Credential boundary |
|---|---|---|
| TAMV Next.js application | User session, administrator authorization, Figshare private account metadata, private draft creation | `FIGSHARE_API_TOKEN` stays in TAMV server environment only |
| Isabella V6 runtime | Research corpus validation, chunking, deduplication, retrieval and epistemic metadata | `GENESIS_ADMIN_API_TOKEN` stays in the Isabella runtime environment only |
| Research register / evidence ledger | Canonical source identifiers, hashes, license review, version and publication status | Do not treat a DOI, hash or catalog entry as proof of license or scientific truth |

The TAMV private Figshare bridge is in [PR #179](https://github.com/OsoPanda1/desarrollo-tamv-online-network/pull/179). The Isabella hybrid RAG and JSONL ingestion work is in [PR #66](https://github.com/OsoPanda1/ISABELLA-VERSION-TERMINUS-V6/pull/66). Both are draft/pending validation. These are related components, not yet a live end-to-end federation.

## Safe ingestion sequence

1. An authenticated TAMV administrator lists or reads private Figshare article metadata.
2. A human verifies the record's DOI, title, authors, publication state, source URL and license/rights.
3. Only approved source files are extracted into a bounded JSONL corpus. Store the original source hash, extractor version and provenance.
4. Run `scripts/ingest-isabella-corpus.mjs --file <approved.jsonl> --dry-run` in the Isabella V6 repository.
5. Ingest only after the dry-run passes. The current `SovereignRagStore` is process-local memory; accepted records are not durable across restarts or shared across serverless instances.
6. Create a private Figshare draft separately if a curated release needs to be prepared. Publishing and file upload remain explicit human-controlled steps.
7. Record the result as distinct states: `DISCOVERED → RIGHTS_REVIEWED → EXTRACTED → INGESTED_IN_PROCESS → DURABLE_INDEXED → DRAFTED → PUBLISHED`. Do not skip states or infer a later state from an earlier one.

## API boundaries

TAMV exposes admin-only routes:

- `GET /api/integrations/figshare/status`
- `GET /api/integrations/figshare/articles?page=1&pageSize=20`
- `GET /api/integrations/figshare/articles/:id`
- `POST /api/integrations/figshare/drafts`

Isabella V6 currently documents `POST /api/v1/isabella/rag/add` for validated JSONL record ingestion. A server-to-server orchestrator between these services has **not** been implemented. Do not make TAMV proxy arbitrary requests to the Isabella host. A future orchestrator must use a dedicated, least-privilege bridge credential, a fixed HTTPS destination, an allowlisted operation, idempotency, bounded payloads, request timeouts, audit events and a replay-safe durable queue.

## Invariants

- `FIGSHARE_API_TOKEN` is never sent to Isabella or the browser.
- `GENESIS_ADMIN_API_TOKEN` is never reused as a Figshare token.
- Public metadata search does not grant private account access.
- A private draft is not a publication and does not prove DOI minting.
- Metadata ingestion is not full-text ingestion.
- Hash integrity is not proof of source truth, rights, authorship or external timestamping.
- The corpus must not mark a source verified merely because a provider API returned it.
- `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DURABLE ≠ DEPLOYED ≠ INDEPENDENTLY VERIFIED`.

## Release gates

Before describing the federation as operational, require green CI for both PRs, typecheck/build/test evidence on their current head commits, Vercel environment confirmation without revealing secrets, a live authenticated Figshare read, a bounded ingestion dry run, a durable persistence design, and a staging end-to-end test with redacted audit evidence.
