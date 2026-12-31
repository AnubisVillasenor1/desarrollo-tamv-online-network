# Undermind `investigacion-integral` — curated migration

**Source workspace:** [TAMV Online Network — Investigación científica aplicada y evolución de producción](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2F)

This directory contains a curated migration of six high-value research and implementation-planning documents from Undermind. It is not a complete workspace export.

## Migrated documents

- [Code implementation map](./MAPA-IMPLEMENTACION-CODIGO-TAMV-2026-12-18.md) — translates research families into modules, APIs, acceptance tests and explicit non-claims.
- [Master evidence map](./MAPA-MAESTRO-EVIDENCIA.md) — evidence maturity, claims and verification boundaries.
- [Research integration guide](./GUIA-INTEGRACION-INVESTIGACION-TAMV.md) — protocol for connecting source claims to requirements, code, tests and deployment evidence.
- [Undermind ↔ GitHub ↔ Isabella bridge contract](./PUENTE-UNDERMIND-GITHUB-ISABELLA-2026-12-18.md) — documents the existing bridge and its dependency on a separately authorized export endpoint.
- [Isabella 200-record corpus readiness](./CORPUS-ISABELLA-200-READINESS.md) — corpus ingestion, rights gates and retrieval acceptance criteria.
- [Academic case study](./ESTUDIO-CASO-ACADEMICO-TAMV.md) — research framing and verification limits.

## Integrity and provenance

The machine-readable [migration manifest](./MIGRATION-MANIFEST.json) records each source path and the SHA-256 of the original source body. Run `pnpm research:undermind:migration:check` to validate provenance headers and hashes. The hash confirms content integrity against the captured source body; it does not verify the truth of claims, the source's authorship, or legal rights.

## Inventory snapshot

The source workspace reported seven subfolders, 20 deep searches, 158 items in `archivos-tamv-fuente`, 260 reference records at the root research folder, and 200 bibliographic records in Isabella's corpus folder. These counts describe the source snapshot; they are not counts of unique works, reviewed licenses, imported PDFs, or production-ingested documents.

## Deliberately not copied yet

- The remaining raw source archive, including code snapshots, test logs, bibliographic export fragments and possible duplicates.
- PDF full texts and other binaries whose redistribution/retention rights have not been reviewed.
- Any item that has not passed privacy, credential and license screening.
- All remaining deep-search reports and reference records as a raw dump.

This is deliberate: the public repository must not treat access in Undermind as permission to redistribute. Remaining items require a path-level inventory, hashes, deduplication, license/privacy screening and a record of excluded items before migration.

## Engineering state

This folder is research and specification material. The codebase already contains a separate import/sync bridge, claim-ledger validation and Isabella research retrieval components. Their existence does not prove that the full Undermind workspace has been synchronized or that the 200 corpus records have been ingested into a production runtime.
