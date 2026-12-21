# Isabella BiblioGraph Governance Contracts v1

This implementation slice translates the licensing, attribution, contribution, governance, operations and compatibility requirements into executable TypeScript contracts.

## Runtime module

`lib/isabella/biblio-graph/governance-v1.ts`

## Implemented contracts

- **License assignment validation:** constrained SPDX identifiers and expressions; explicit rights basis; required contract/instrument references for commercial or service-contract records; third-party rights are not silently converted into TAMV ownership; private data cannot be marked for public distribution.
- **Authorship manifests:** schema, required attribution fields, SHA-256 digest format, canonical ORCID/ISNI formatting, and optional Ed25519 detached-signature verification.
- **Artifact integrity:** `verifyArtifactHash` compares actual artifact bytes with the manifest digest. Signature verification binds the artifact digest into the signed payload. A valid signature is evidence that the supplied public key signed the payload; it is not proof of legal ownership or academic validation.
- **Contribution acceptance:** explicit state transitions; technical, security and license review gates; commit and affected-file checks; recorded rights declaration.
- **Governance decisions:** decision rationale, effective timestamp, evidence requirements for sensitive decision classes, and a check against self-approval as the sole approver.
- **Operational state:** aggregate status uses the most severe component state, so security lockdown or recovery-required status is not hidden by healthy components.
- **Telemetry hygiene:** sensitive metadata keys are removed before operational-event hashing.
- **Compatibility and federation:** versioned compatibility contract and a typed federation adapter interface.

## Deliberate limitations

1. The SPDX parser is deliberately limited to an allowlist. It is not a complete SPDX implementation; unsupported identifiers and `WITH` exceptions are rejected.
2. Validation is not a legal opinion. License assignments must be approved against actual ownership, contributor grants, third-party terms and applicable law.
3. A manifest is provenance metadata, not conclusive evidence of authorship, ownership, ORCID identity, or scientific truth.
4. Ed25519 verification requires a separately trusted public key and key-rotation/revocation policy. This module does not establish a trust root.
5. The module defines contracts and validation functions; it does not yet persist decisions, enforce database immutability, manage cryptographic keys, or connect the federation interface to F1–F7.
6. Operational metadata filtering is defense in depth, not a substitute for schema-level data minimization and log access/retention controls.

## Verification

The test suite is `tests/isabella-biblio-graph-governance-v1.test.mjs`. CI must pass the repository's typecheck, test, migration and production-build gates before the slice can be considered integrated. No production readiness or external conformity level is claimed.
