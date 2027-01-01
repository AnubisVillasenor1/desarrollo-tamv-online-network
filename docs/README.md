# TAMV Docs Index

This index organizes repository sources. Documentation describes contracts, decisions, evidence, and plans; it does not replace inspecting code, tests, migrations, current environment, or deployment evidence.

## Authority hierarchy

1. **Current behavior:** code under `app/`, `components/`, `lib/`, `scripts/`, `migrations/`, and executable tests under `tests/`.
2. **Technical contracts:** versioned specifications, schemas, OpenAPI, and architecture documents tied to code/tests.
3. **Operations and release:** `docs/production/`, `docs/database/`, and `docs/security/`; outcomes depend on SHA/environment and require actual evidence.
4. **Dated audits:** point-in-time records, not current state unless independently rechecked.
5. **Roadmaps, research, community proposals:** intent, not implementation or ratified policy unless approval and evidence are recorded.

## Encyclopedia and implementation evidence

- [TAMV Knowledge Encyclopedia](encyclopedia/README.md): canonical chapter registry, provenance and maturity labels.
- [Implementation and CI record — 2026-12-31](encyclopedia/18-registro-de-integracion-y-reconciliacion.md#185-registro-de-implementación-y-ci--31-de-diciembre-de-2026): dated record of PR #129–#133, CI gates, remaining review and release criteria.

## Community and research integrity

- [Community entry point](community/README.md): participation pathways, current limits, and maintainer checklist.
- [Community governance charter](community/governance-charter.md): proposed roles, RFCs, conflicts, appeals, and conditions for any future cooperative structure.
- [Research integrity protocol](community/research-integrity.md): provenance, methods, ethics, review, authorship, and correction.
- [OsoPanda1 portfolio and reuse triage](community/repository-portfolio.md): initial license-aware assessment; not a full portfolio or legal audit.
- [Community decision record template](community/decision-record-template.json): machine-readable proposal template, not approval.
- [Community module map](community/modules.md): declared vs verified modules, upstream licenses and explicit blockers.
- [Collaboration framework](collaboration/README.md): existing implementation and its actual activation blockers.
- [Licensing status](governance/licensing-status.md) and [asset/licensing map](../LICENSES/README.md): scope, exclusions, and review requirements.
- [Production integration knowledge v1](architecture/tamv-production-integration-v1.md): layers, module inventory with verified status, endpoint mapping, algorithm specs marked as spec, security and SLO targets.
- [Isabella unified model v1](architecture/isabella-unified-model.md): one runtime (ISA-API), LATIDO-G as internal sidecar, Terminus kept as reference, and what remains unverified.
- [Docker operations v1](operations/docker.md): app and sidecar images, compose stack, secrets, local start and limits.
- [TAMV heptafederation runtime v2](architecture/tamv-heptafederation-runtime-v2.md): PostgreSQL control plane, Ed25519 node identities, job leases, F5 Isabella Gateway integration, seven-node Compose overlay, deployment and verification steps.
- [Consulta pública multilingüe de Isabella](architecture/isabella-public-ask.md): `POST /api/public/ask` (12 idiomas, 8 KiB, rate limit compartido), qué se portó y qué se descartó del clon, y límites `UNVERIFIED`.
- [Canonical federation registry v2](architecture/federation-canonical-registry-v2.md): versioned F1–F7 operational profile, strict parity check, and explicit adapters for divergent taxonomies that default to `UNMAPPED`.
- [Production runbooks and checklist v1](operations/production-runbooks-v1.md): incident, audit, canary/rollback, and a script index that separates existing scripts from missing ones.
- [MSR Blockchain whitepaper v1 (draft)](institutional/msr-whitepaper-v1.md): vision draft, not approved, with open placeholders and guarantees pending evidence.

## Main entries

- [Wiki técnica (17 documentos)](wiki/Home.md): punto de entrada navegable para arquitectura, federaciones, APIs, gobernanza, Isabella/HCU/MSR, datos, operaciones y roadmap. Propuesta documental; no sustituye código/pruebas/evidencia.
- [Unificación de paquetes 2026-12-27](architecture/unificacion-paquetes-2026-12-27.md): fusión de los seis paquetes (HAAL V3.2, exportación DeepSeek saneada, Atlas Soberano `tamv777-main`, evidencia Python, TAMV Enterprise y TAMV Sonic) con destinos, pruebas y límites; registro con SHA-256 en `data/archive/unificacion-paquetes-2026-12-27.json`.
- [TAMV Governed Agent Runtime - evolution design](architecture/tamv-agent-runtime-evolution.md): capability policy primitive, Hermes-derived capability patterns, DeepSeek-derived model evaluation lessons, and explicit integration gates.
- [TAMV OpenCode Native Agents Ω 1.0 + Isabella Omega-3](architecture/tamv-opencode-native-agents-omega3.md): diez perfiles nativos con permisos diferenciados y núcleo Python de decisión de referencia, con límites de producción explícitos.
- [TAMV Agent Session Continuity](architecture/tamv-agent-session-continuity.md): host-authoritative agent sessions inspired by AHP (not AHP-compatible): channels, ordered actions, reducers, idempotent replay, reconnect cursor and immutable intent, with explicit limits.
- [Repository README and quick start](../README.md).
- [Technical reference](overview/technical-reference.md).
- [TAMV PQC Bridge — laboratorio poscuántico, ingesta en cuarentena, API local y gates de promoción](../security/pqc-bridge/README.md).
- [Auditoría operativa y deuda técnica — 2026-12-15](audits/repository-audit-2026-12-15.md).
- [Research-to-engineering implementation guide](research/RESEARCH-TO-ENGINEERING-IMPLEMENTATION-GUIDE-v0.2.md), [implementation matrix](research/implementation-matrix-v0.1.md), [evidence method](research/evidence-method.md), and [bibliography catalog](research/bibliography/README.md).
- [Historical hub unification report](history/unificacion-hub-2026-11-23.md): historical, not current deployment proof.
- [Repository audit — 2026-12-01](audits/repository-audit-2026-12-01.md).
- [Repository state — 2026-12-03](audits/repository-state-2026-12-03.md).
- [Production readiness scorecard](production/readiness-scorecard.md), [live gates](production/live-gates-runbook.md), and [deployment verification](production/deployment-verification.md).
- [Security release gates](security/release-gates.md).
- [TPVA Receipt v1](specs/tpva-receipt-v1.md) and [test vectors](specs/tpva-test-vectors/README.md).
- [TTS hybrid evidence ledger](specs/tts-hybrid-ledger/README.md): Python reference and byte-compatible TypeScript port, conformance vectors, Merkle, Ed25519 threshold, internal verify-only API, measurements, and limits.
- [Isabella Native ML master specification v1.0](specs/TAMV-ISABELLA-NATIVE-ML-MASTER-v1.0.md): consolidated specification and the Phase A executable core in [`isabella-native-ml/`](../isabella-native-ml/README.md) (fail-closed gate, bounded memory, evidence chain, logistic regression).
- [MSR v2](architecture/msr-v2.md), [transaction API](architecture/msr-v2-transactional-api.md), and [HTTP verification](architecture/msr-v2-http-verification.md).
- [Public OpenAPI contract](api/openapi-v1-ecosystem.yaml) and [API quickstart](api/public-api-quickstart.md).
- [Database migrations](database/migrations.md).
- [Native Knowledge Encyclopedia](encyclopedia/README.md).

## Map by area

| Area | Canonical entry point | Scope |
|---|---|---|
| Architecture/contracts | `architecture/` | Modules, boundaries, federation, HCU, Isabella, MSR. |
| Federation runtime | `architecture/tamv-heptafederation-runtime-v2.md` + `services/federation-node/` | Seven operational domains, signed nodes, task queue, F5 Isabella. |
| Public API | `api/` | OpenAPI and consumer guidance. |
| Identity/collaboration | `collaboration/` | APIs, architecture, security, operation, pilot. |
| Community/research | `community/` and `research/` | Participation, governance proposals, reproducibility and research records. |
| Governance | `governance/` | Policies, evolution, decisions and limits. |
| Database | `database/migrations.md` + `migrations/` | Immutable sequence and preflight. |
| Security | `security/` + `../SECURITY.md` | Controls and release gates. |
| Production/operations | `production/` and `operations/` | Readiness, verification, memberships, secrets, costs. |
| Evidence/standards | `evidence/`, `specs/`, `standards/` | Receipts, schemas, vectors and contracts. |
| Licensing | `legal/`, `governance/licensing-status.md`, `../LICENSES/README.md` | Proposed layers and review state; not legal advice. |

## Maintenance conventions

- New dated audits go in `docs/audits/`; preserve historical snapshots and their provenance.
- A dated report states cutoff, branch/SHA, scope, commands actually run, results, and limits.
- Keep one canonical source per contract; document any intentionally synchronized mirror and its test.
- Never describe a capability as implemented, verified, safe, externally reviewed, or production solely because a document, template, API route, or source file exists.
- Do not edit applied migration contents or reuse sequence numbers; add a migration and verify against the intended database before applying.
- Before removing a file, inspect imports, dynamic references, routes, generators, tests, and production use.
- Public repositories and assets are not automatically reusable; track license and provenance per file/dataset.

## Intentional duplicates

- `.mcp.json` and `.cursor/mcp.json` are equivalent configuration for different consumers.
- `examples/standard-declaration.json` and `public/standards/example-declaration.json` are editable source and published copy; tests should detect drift.
- Historical audits preserve different states and must not be collapsed by deleting dates.

## Auditoría de integraciones y trazabilidad Undermind

- [Auditoría de integraciones TAMV — 29 de diciembre de 2026](operations/INTEGRATION-AUDIT-2026-12-29.md): corte histórico con evidencias y brechas.
- [TAMV Native AI Gateway — investigación a requisitos de implementación](research/undermind/PRODUCTION-AI-GATEWAY-IMPLEMENTATION.md): arquitectura objetivo, contratos y gates.
- [Mapa de investigación a implementación — 29 de diciembre de 2026](research/undermind/RESEARCH-TO-IMPLEMENTATION-MAP-2026-12-29.md): trazabilidad de fuentes hacia componentes y pruebas.
- [Vercel, Gateway, GitHub and GitBook assessment — 29 December 2026](integrations/vercel-gateway-gitbook-2026-12-29.md): informe histórico separado del estado actual.
