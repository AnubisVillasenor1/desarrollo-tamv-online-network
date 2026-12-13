# TAMV Docs Index

This index organizes repository sources. Documentation describes contracts, decisions, evidence, and plans; it does not replace inspecting code, tests, migrations, current environment, or deployment evidence.

## Authority hierarchy

1. **Current behavior:** code under `app/`, `components/`, `lib/`, `scripts/`, `migrations/`, and executable tests under `tests/`.
2. **Technical contracts:** versioned specifications, schemas, OpenAPI, and architecture documents tied to code/tests.
3. **Operational evidence:** dated CI, deployment, database, and external-provider records tied to an exact commit and environment.
4. **Roadmaps and proposals:** future intent only; not proof of implementation.

## Architecture and runtime

- [TAMV Governed Agent Runtime — evolution design](architecture/tamv-agent-runtime-evolution.md) — TAMV-native capability policy, bounded agent/skill patterns, research-derived model evaluation guidance, and phased integration gates.
- [Isabella governance core](architecture/isabella-governance-core.md)
- [Isabella native ML runtime](architecture/isabella-native-ml-runtime.md)
- [Technical debt register](architecture/technical-debt-register.md)
- [MSR v2 architecture](architecture/msr-v2.md)
- [Transactional MSR v2 API](architecture/msr-v2-transactional-api.md)

## Operations, security and evidence

- [Production readiness scorecard](production/readiness-scorecard.md)
- [Release readiness and security](security/release-readiness.md)
- [Database migration contract](database/migrations.md)
- [MSR repository audit — 2026-12-13](audit/2026-12-13-msr-repository-audit.md)

## API and product surfaces

- [OpenAPI: Isabella lexical search](api/openapi-isabella-search-v1.yaml)
- [Community and forum](community/foro-tamv.md)

## Contribution and licensing

- [Licenses by scope](../LICENSES.md)
- [Security policy](../SECURITY.md)
- [Contribution guide](../CONTRIBUTING.md)
