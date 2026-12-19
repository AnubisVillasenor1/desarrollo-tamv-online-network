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
- PostgreSQL schema/migration for entities, edges and audit receipts; tenant-scoped foreign keys and database uniqueness constraints.
- A PostgreSQL adapter that creates an entity and appends its audit receipt in one transaction, using a per-owner advisory transaction lock to serialize audit sequence allocation.
- External literature retrieval remains in `lib/isabella/literary-engine.ts`; no search/network behavior is embedded in the graph core.

## Explicit limitations

- `BiblioGraphCoreV3` remains an in-memory reference implementation for deterministic unit tests. `PostgresBiblioGraphStore` provides a durable create/read vertical slice, but edge writes, state transitions, full graph queries and audit verification are not yet wired to PostgreSQL.
- The migration has been authored but must pass the repository migration bootstrap/replay CI before it can be considered validated against a real PostgreSQL instance.
- The durable audit chain is append-oriented at the schema/service level, but no database trigger or privilege boundary yet forbids direct SQL mutation. Tamper-evidence requires verification and a trusted checkpoint; hashes alone do not prove authenticity.
- Authorization security depends on the injected `AuthorizationBoundary` implementation being server-owned and correctly connected to TAMV policy infrastructure. This core cannot prove that an arbitrary adapter is trustworthy.
- The relation-pair catalog is intentionally partial. An unlisted relation is accepted only if its endpoints exist and the relation is in the registered enum; add pair constraints before enabling that relation in production.
- A state called `VERIFIED` means only that the graph's configured policy accepted a state transition with evidence references. It does not establish scientific truth.
- Canonical serialization here is deterministic for the supported JSON-like values but is not represented as RFC 8785 conformance.

## Next integration steps

1. Extend PostgreSQL persistence to edge writes, state transitions, scoped graph queries and transactional bundle imports with optimistic revision checks.
2. Bind the authorization boundary to the canonical TAMV authorization service, never to client-provided JSON.
3. Verify the durable audit chain against a trusted checkpoint and add database privilege/trigger controls against UPDATE/DELETE.
4. Adapt normalized records from `lib/isabella/literary-engine.ts` into document entities and provenance records.
5. Add evidence spans, contradiction records, bundle import quarantine, and conformance tests before exposing write tools or MCP endpoints.
