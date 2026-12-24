# TAMV requirements and tests inventory

**Inventory schema:** `tamv.requirements-inventory.v1`  
**Inventory version:** `1.0.0`  
**Status:** `blocked_source_catalog`  
**Expected catalog size:** 120 requirements  
**Imported requirements:** 0  
**Implemented claims added by this inventory:** 0

## Integrity rule

The original 120-improvement catalog has not been located in the repository or in the retrievable project context. This inventory intentionally does not invent requirement titles, IDs, priorities, tests, or implementation status. Import is blocked until the source catalog is available and can be mapped losslessly.

## Required record fields

Each imported requirement must retain its source identifier and title and include:

- `id`: stable ID, not reused after retirement.
- `title` and `description`: source wording plus any normalized clarification.
- `source`: file/document, version, section/page, and SHA-256 when available.
- `area`, `priority`, `acceptanceCriteria`.
- `implementationStatus`: `not_implemented | partial | implemented`.
- `verificationStatus`: `not_tested | passed | failed | blocked`.
- `productionStatus`: `not_verified | verified`.
- `implementationRefs`: exact repository paths and line/symbol references.
- `testRefs`: exact test paths and test names.
- `evidenceRefs`: CI run, commit SHA, test report, or runtime evidence.
- `lastReviewedAt` and `owner`.

## Status semantics

| Status | Meaning | Minimum evidence |
|---|---|---|
| SPECIFIED | Requirement is documented | Source reference |
| IMPLEMENTED | Code for the requirement exists | Code reference and review |
| TESTED | Required tests were executed successfully | Test run and commit SHA |
| PRODUCTION | Production behavior was observed | Deployment/runtime evidence |
| BLOCKED | A dependency prevents verification or implementation | Explicit blocker and owner |
| NOT_IMPLEMENTED | Capability is not present | Audit finding; no implementation claim |

A requirement can be implemented but not tested; tested in isolation but not in production; or blocked by an external dependency. Do not collapse these dimensions into a single percentage.

## Import and release gates

1. Hash and archive the source catalog before transforming it.
2. Import all 120 entries and compare count, IDs, titles, and ordering against the source.
3. Reject duplicate IDs and missing source records.
4. Attach executable tests and acceptance criteria where meaningful.
5. Generate coverage reports from real test results; never infer completion from documentation.
6. Review changes in a pull request before merging.
