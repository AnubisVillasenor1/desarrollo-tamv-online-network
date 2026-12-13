# TAMV Codex capability catalog

State: `draft | engine-generated`. This catalog maps the twenty requested
capability families to source paths, master federations, an evidence status and
a known boundary. It is a discovery and reconciliation surface; it does not
grant permissions or establish that a feature is deployed.

## API

Both routes require the `GENESIS_ADMIN_API_TOKEN` bearer token and are
rate-limited:

- `GET /api/v1/codex/capabilities` lists all catalog entries and counts by
  status and master federation.
- `GET /api/v1/codex/capabilities?status=partial` filters by one of
  `code-present`, `partial`, `provider-dependent` or `design-only`.
- `GET /api/v1/codex/capabilities/{id}` returns a single entry.
- `GET /api/v1/codex/capabilities/{id}/knowledge-preview` runs the IKES
  release-readiness pipeline on an ephemeral, unverified catalog claim. It
  writes no memory, registers no evidence and cannot release the claim.

The `sourcePaths` and `apiSurfaces` lists are a reviewed crosswalk, not a runtime
dependency graph or a promise of full feature coverage. They can become stale
when code moves. The source consistency checker catches missing paths, API
methods/routes not found in source, duplicate IDs, invalid statuses and invalid
federation names:

```powershell
pnpm --dir services/isabella codex:catalog:verify
```

Build and distribution-build commands run this checker before compiling.
Both build commands also write `dist/codex-capability-evidence.json`; the API
loads it and returns per-capability source and handler-file SHA-256 values,
the catalog fingerprint, build time, and Git revision/dirty state. Set
`CODEX_CAPABILITY_EVIDENCE_PATH` only when the manifest is stored elsewhere.
When the manifest is missing or its catalog fingerprint does not match the
running catalog, the API reports `unavailable` or `stale-catalog` instead of
asserting source evidence.

Passing the checker proves that the catalog shape, declared paths and declared
API surfaces exist in the checkout. The manifest ties hashes to the build
snapshot; neither proves handler reachability, authorization policy correctness,
credentials, provider health, persistence, deployment or production behavior.
An empty `apiSurfaces` list means no route has been mapped for that family in
this crosswalk. The catalog API is admin-only to avoid exposing internal source
layout publicly.

The admin-only `GET /api/v1/integrations/graph` reports the catalog, IKES
preview and heptafederated preflight as wired route surfaces. Its `WIRED` label
means a code path is registered; the response separately states that provider
health and production readiness require runtime evidence.

Regenerate the static endpoint inventory and OpenAPI crosswalk with
`pnpm --dir services/isabella routes:inventory`. This inventory records whether
each HTTP method and path has an OpenAPI route contract; it does not run handlers.
