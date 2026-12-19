# Isabella BiblioGraph V3 — first executable vertical slice

This module is the governed knowledge-graph core for the existing TAMV Next.js repository. It is intentionally not a claim that the complete monorepo architecture is implemented.

## Implemented in this slice

- Versioned entity and relation catalogs.
- Typed temporal metadata and optimistic revision checks.
- Entity creation always starts in `DISCOVERED`; caller input cannot set a privileged state.
- Relation endpoint validation for critical relations, plus evidence requirements for scientific/provenance-sensitive edges.
- Authorization is requested from an injected trusted server boundary. A caller-supplied decision is never accepted as the authorization input.
- Fail-closed checks for principal/resource/action binding, policy version and expiry.
- Defensive copies on reads.
- Hash-chained audit receipts with integrity verification.
- No database writes, external search, or network behavior inside the graph core.

## Explicit limitations

- The current implementation stores graph objects and audit events in process memory. It does **not** survive restarts or coordinate concurrent application instances.
- The audit chain is tamper-evident only while its events and trusted checkpoint are retained; an in-memory attacker able to rewrite the entire chain can reconstruct hashes.
- Authorization security depends on the injected `AuthorizationBoundary` implementation being server-owned and correctly connected to TAMV policy infrastructure. This core cannot prove that an arbitrary adapter is trustworthy.
- The relation-pair catalog is intentionally partial. An unlisted relation is accepted only if its endpoints exist and the relation is in the registered enum; add pair constraints before enabling that relation in production.
- A state called `VERIFIED` means only that the graph's configured policy accepted a state transition with evidence references. It does not establish scientific truth.
- Canonical serialization here is deterministic for the supported JSON-like values but is not represented as RFC 8785 conformance.

## Next integration steps

1. Add Drizzle/PostgreSQL persistence with unique constraints, foreign keys, and serializable or optimistic concurrency controls.
2. Bind the authorization boundary to the canonical TAMV authorization service, never to client-provided JSON.
3. Store audit events durably and verify the chain against a trusted checkpoint.
4. Adapt normalized records from `lib/isabella/literary-engine.ts` into document entities and provenance records.
5. Add evidence spans, contradiction records, bundle import quarantine, and conformance tests before exposing write tools or MCP endpoints.
