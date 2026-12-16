# TAMV research and evidence repository

This directory is the versioned home for selected research artifacts, scholarly drafts, review outputs, and evidence-to-engineering mappings used by TAMV Online Network.

## Provenance rule

A research artifact is not implementation evidence. Preserve the distinction:

**SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DEPLOYED ≠ INDEPENDENTLY VERIFIED.**

Every imported artifact records its originating Undermind workspace and source path in an HTML comment at the beginning of the file. That metadata is provenance for the import, not an endorsement of every claim in the source.

## Imported source artifacts

| Repository artifact | Origin | Status |
|---|---|---|
| [TAMV literature roadmap](./undermind/TAMV-literature-roadmap-v1.md) | Undermind workspace `35383148-1cf7-4662-8e78-a2ce27051a53`, including search `1e30da1b-caab-42ca-b740-6a337165247d` | Initial synthesis plus a dated supplemental review of open infrastructure, FAIR/CARE/TRUST, research-software maturity, AI auditing, federation, and cryptographic evidence; based on the supplied extract, not full-text verification |
| [Frontiers Vol. II manuscript — English v0.1.1](./undermind/TAMV_Frontiers_Vol_II_Manuscript_EN_v0.1.1.md) | Undermind workspace `5a993225-4386-4dcd-918d-518f6c8ad5e4` | Structured draft; not submission-ready or accepted |
| [Frontiers Vol. II manuscript — Spanish v0.1.0](./undermind/TAMV_Frontiers_Vol_II_Manuscrito_ES_v0.1.0.md) | Same workspace | Structured draft; author and editorial fields require confirmation |
| [Sovereign dossier — Frontiers Vol. II v0.2](./undermind/TAMV-Dossier-Soberano-Unificado-Frontiers-Vol-II-v0.2.md) | Same workspace | Research/design dossier; not legal advice or an independent audit |
| [TAMV Frontiers Vol. II public-evidence dossier](./undermind/TAMV-Frontiers-Vol-II-public-evidence-dossier.md) | Same workspace | Public-footprint review; not independent corroboration |
| [Ethics Web3 and TAMV literature review](./undermind/Etica-Web3-y-TAMV-literature-review.md) | Same workspace | Literature review; source and editorial claims require current verification |
| [ADR-0006 Quantum Provider Boundary](./undermind/ADR-0006-Quantum-Provider-Boundary.md) | Same workspace | Architecture decision record; does not itself prove provider deployment |
| [Academic Writing Toolkit citation audit](./reviews/academic-writing-toolkit-citation-audit-2026-12-13.md) | Academic Writing Toolkit | Machine-assisted triage; source-matching limitations documented |
| [Academic Writing Toolkit citation QA follow-up](./reviews/academic-writing-toolkit-citation-audit-2026-12-15.md) | Academic Writing Toolkit | Targeted citation alignment and reproduced parser limitations; manual review still open |

## User-provided architecture source reviewed

The user-provided “Isabella Villaseñor AI Genesis — Native Governed ML Platform” v2.0.0 blueprint was reviewed and reconciled against repository evidence in [Isabella Native ML Runtime](../architecture/isabella-native-ml-runtime.md#reconciliation-with-the-supplied-native-governed-ml-blueprint). The original DOCX is not committed to this public repository; its SHA-256 and the adopted/proposed/not-verified boundaries are recorded in that review.

## External source workspaces

- [Undermind — TAMV research and production evolution](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53)
- [Undermind — TAMV licensing, IP and governance research](https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4)

The workspaces remain the upstream research record. The seven research artifacts above are a curated, versioned import, not a claim that every file, search, paper, or private note in both workspaces has been exported. Additional legacy files were screened and withheld where they contained credential-shaped examples, private-key fields, personal data, or potentially sensitive material. Those sources require redaction, license review, and provenance checks before any public import. Personal CVs, private correspondence, unreviewed legal material, and unrelated notes must not be copied into this public repository without a separate rights/privacy review.

## Research-to-code protocol

For each claim intended to influence implementation, record:

1. claim and scope;
2. source and stable identifier (DOI, standard URL, commit, or document version);
3. evidence strength and known limitations;
4. TAMV component or requirement affected;
5. test or validation procedure;
6. result, commit SHA, and deployment evidence where applicable;
7. owner and next review date.

Do not treat paper counts, repository catalog entries, hashes, model-generated summaries, or CI status alone as proof of correctness or production readiness.

## Editorial quality gates

- Verify bibliographic metadata and DOI resolution before submission.
- Distinguish peer-reviewed papers, preprints, standards, law, and TAMV first-party statements.
- Confirm author identities, affiliations, co-author contributions and consent.
- Confirm the current target venue's article type, instructions, and declarations before submission.
- Do not rewrite source manuscripts automatically based on a citation-audit heuristic; triage findings and resolve them against the original bibliography and publisher requirements.
