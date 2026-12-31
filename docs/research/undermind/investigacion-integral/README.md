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

## Deep-search research snapshots

The 20 completed Undermind deep-search reports have been migrated as dated research snapshots. Each report preserves its search goal, synthesis and ranked-result context with a source path and SHA-256. They are not a complete export of every reference surfaced by the searches, and their relevance rankings are not independent validation.

### AI, Isabella and research infrastructure
- [Production-grade AI Gateway and native TAMV gateway](./deep-searches/production-grade-ai-gateway-systems-and-native-tamv-gateway-architecture.md)
- [Open Science governance and transparent AI infrastructure](./deep-searches/open-science-governance-and-transparent-ai-infrastructure.md)
- [Isabella native LLM corpus and retrieval architecture](./deep-searches/isabella-native-llm-corpus-and-retrieval-architecture.md)
- [Open-source security assessment and software provenance](./deep-searches/open-source-security-assessment-and-verifiable-software-provenance.md)
- [Trustworthy AI agents and production security](./deep-searches/undermind-search-19-ia-confiable-agentes-y-seguridad-de-produccion.md)
- [Sovereign architectures and AI governance](./deep-searches/undermind-search-20-arquitecturas-soberanas-gobernanza-ia-y-ecosistemas-digitales.md)

### Encyclopedia, open knowledge and evidence publishing
- [TAMV encyclopedia evidence audit and socio-technical governance](./deep-searches/tamv-encyclopedia-evidence-audit-and-socio-technical-governance.md)
- [Secure Encyclopedia Membership and Knowledge Commons](./deep-searches/tamv-secure-encyclopedia-membership-and-knowledge-commons.md)
- [Encyclopedia architecture and evidence publishing](./deep-searches/tamv-encyclopedia-architecture-and-evidence-publishing.md)
- [Verifiable governance and reproducible digital twins](./deep-searches/tamv-verifiable-governance-and-reproducible-digital-twins.md)
- [Open Knowledge multi-universe architecture](./deep-searches/tamv-open-knowledge-multi-universe-architecture.md)
- [Encyclopedia academic traceability and consolidation](./deep-searches/enciclopedia-tamv-trazabilidad-academica-y-consolidacion.md)
- [Web research evidence and source citations](./deep-searches/tamv-web-research-evidence-and-source-citations.md)
- [Open scientific infrastructure, provenance and verifiable evaluation](./deep-searches/undermind-search-17-infraestructura-cientifica-abierta-procedencia-y-evaluacion-verificable.md)
- [Accessible multimedia web experience and storytelling](./deep-searches/accessible-multimedia-web-experience-and-visual-storytelling.md)

### Federation, blockchain and community governance
- [Blockchain interoperability, governance, auditability and recovery](./deep-searches/blockchain-interoperability-governance-auditability-and-recovery.md)
- [Zero knowledge, privacy and post-quantum blockchain prototypes](./deep-searches/zero-knowledge-privacy-and-post-quantum-blockchain-prototypes.md)
- [Blockchain architecture and scalability prototypes 2022–2026](./deep-searches/blockchain-architecture-and-scalability-prototypes-2022-2026.md)
- [Federated interoperability, identity and API contracts](./deep-searches/undermind-search-18-interoperabilidad-federada-identidad-y-contratos-de-api.md)
- [Community platform governance and Latin American digital sovereignty](./deep-searches/undermind-search-16-gobernanza-de-plataformas-comunitarias-y-soberania-digital-latinoamericana.md)

- [Reference metadata catalog](./REFERENCES-CATALOG.json): 260 cite-keyed records with title, year and Undermind full-text-availability flag; no abstracts or PDF contents are copied. The validator checks its record count and canonical SHA-256.

## Integrity and provenance

The machine-readable [migration manifest](./MIGRATION-MANIFEST.json) records each source path and the SHA-256 of the original source body. Run `pnpm research:undermind:migration:check` to validate provenance headers and hashes. The hash confirms content integrity against the captured source body; it does not verify the truth of claims, the source's authorship, or legal rights.

## Inventory snapshot

The source workspace reported seven subfolders, 20 deep searches, 158 items in `archivos-tamv-fuente`, 260 reference records at the root research folder, and 200 bibliographic records in Isabella's corpus folder. These counts describe the source snapshot; they are not counts of unique works, reviewed licenses, imported PDFs, or production-ingested documents.

- [Source archive inventory](./SOURCE-ARCHIVE-INVENTORY.json): all 158 items in `archivos-tamv-fuente`, with source paths, categories and Undermind timestamps. This inventories metadata only; original file bytes remain unexported pending screening.

## Deliberately not copied yet

- The remaining raw source archive, including code snapshots, test logs, bibliographic export fragments and possible duplicates.
- PDF full texts and other binaries whose redistribution/retention rights have not been reviewed.
- Any item that has not passed privacy, credential and license screening.
- All remaining deep-search reports and reference records as a raw dump.

This is deliberate: the public repository must not treat access in Undermind as permission to redistribute. Remaining items require a path-level inventory, hashes, deduplication, license/privacy screening and a record of excluded items before migration.

## Engineering state

This folder is research and specification material. The codebase already contains a separate import/sync bridge, claim-ledger validation and Isabella research retrieval components. Their existence does not prove that the full Undermind workspace has been synchronized or that the 200 corpus records have been ingested into a production runtime.
