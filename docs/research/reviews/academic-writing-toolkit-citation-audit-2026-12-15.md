# Academic Writing Toolkit — citation QA follow-up

**Date:** 15 December 2026  
**Manuscripts:** `TAMV_Frontiers_Vol_II_Manuscript_EN_v0.1.1.md` and `TAMV_Frontiers_Vol_II_Manuscrito_ES_v0.1.0.md`  
**Style parameter sent to tool:** Harvard author-date  
**Bibliography entries per manuscript:** 15  
**Disposition:** targeted citation alignment completed; automated multi-source audit remains unreliable; manual source and journal-style review remains open.

## Changes made in this follow-up

The previous bibliography included sources that were discussed in the body but lacked a nearby author-date citation or were not linked to the exact claim. Both manuscripts now cite sources already present in their respective reference lists:

- Goldberg and Schär (2023) alongside the DAO-governance statement.
- Dobson and Fernandez (2023) alongside the caution about Indigenous data sovereignty and Web3.
- W3C (2022; 2025) for DID and Verifiable Credentials specifications.
- IETF (2020) next to RFC 8785 and JSON canonicalization.
- Mexico (2025) / México (2025) next to the Mexican private-sector data protection law.
- European Union (2024), NIST (2023), UNESCO (2021), and W3C (2022; 2025) in the regulatory-context paragraph.
- Wilkinson et al. (2016) as a source for evaluating whether a publication snapshot's data and metadata are findable, accessible, interoperable, and reusable. The text describes FAIR as a target to assess, not as a capability already demonstrated.

The EU AI Act reference now identifies the original act (13 June 2024) and points to the EUR-Lex consolidated record dated 27 July 2026, accessed 15 December 2026: https://eur-lex.europa.eu/eli/reg/2024/1689.

## Automated audit results

The historical run on 13 December returned 14 flags for each manuscript. That output is retained in [the historical report](academic-writing-toolkit-citation-audit-2026-12-13.md); it used reading notes derived from the English reference list for both language versions.

For this follow-up, notes were rebuilt independently from each manuscript's own 15 bibliography entries. The Academic Writing Toolkit was run on both the full manuscript and the body-only text:

| Audit input | English | Spanish | Interpretation |
|---|---:|---:|---|
| Full manuscript + 15 normalized source records | 23 issues | 23 issues | Includes bibliography text and body citations; not a confirmed-defect count. |
| Body-only text + 15 normalized source records | 21 issues | 21 issues | High-severity unmatched-source flags persist despite matching references. |

These counts should not be interpreted as the number of actual bibliography defects.

## Tool limitations reproduced

1. **Multi-source matching failure:** a controlled reading-note set containing more than one valid `**Source**:` block still produced a false `phantom` flag for a cited source appearing after the first source. A one-source control with the same source returned no missing-source finding.
2. **Bibliography/body conflation:** when the full manuscript was passed as the chapter text, the tool interpreted author-year entries in the bibliography as if they were in-text citations, creating extra false positives.
3. **Organization-name parsing:** the multiword author label “European Union” was reported as unused in a controlled test even when `(European Union, 2024)` was in the test text.
4. **Style assumption:** controlled one-source tests returned a low-severity `format-comma` warning for common author-date citations. The current [Frontiers in Blockchain author guidelines](https://www.frontiersin.org/journals/blockchain/for-authors/author-guidelines) explicitly show Harvard in-text examples with a comma between author and year (e.g. `(Sondheimer and Lindquist, 2000)`). The generic warning is therefore a false positive for that documented Harvard form. The target must still confirm whether the specific submission uses Harvard or Vancouver.

One-source controls were run for the bibliography's author/year keys, including Al-Kfairy (2025), Cox (2024), Dobson and Fernandez (2023), Goldberg and Schär (2023), Nair (2023), Patlan (2025), Rahartomo (2025), W3C (2025; 2022), IETF (2020), European Union (2024), NIST (2023), UNESCO (2021), Mexico/México (2025), and Wilkinson et al. (2016). Most source records were recognized in isolation; the European Union parser behavior was a documented exception.

## Interpretation and open items

- **Resolved by source-to-text comparison:** relevant sources already in the bibliography are now cited adjacent to the directly related claims.
- **Not resolved by the batch audit:** high-severity `phantom` results caused by the multi-source parser. They remain open review flags, not proof that a reference is missing or fabricated.
- **Not automatically changed:** comma-format warnings. Frontiers' own Harvard reference example includes the author-year comma, so the generic warning is a false positive for that documented Harvard style. Confirm whether this specific submission uses Harvard or Vancouver before any final formatting pass: https://www.frontiersin.org/journals/blockchain/for-authors/author-guidelines.
- **Not certified here:** that every scholarly source exists and supports its associated claim, peer-review status for each item, complete DOI/title/author/venue metadata, legal applicability to TAMV's actual processing, or editorial acceptance.

A batch attempt to run CitedEvidence `verify_references` against the full bibliography was blocked because the CitedEvidence server rejected the connection. No comprehensive DOI/title verification result is therefore claimed; only the official-source spot checks listed above are recorded as checked.

## Official-source spot checks

| Source | Official record | Scope note |
|---|---|---|
| W3C Verifiable Credentials Data Model v2.0 | https://www.w3.org/TR/vc-data-model/ | Cited as the 15 May 2025 Recommendation. |
| W3C Decentralized Identifiers v1.0 | https://www.w3.org/TR/did/ | Cited version is the 19 July 2022 Recommendation; later work on the specification does not silently replace the stated version. |
| RFC 8785 | https://www.rfc-editor.org/rfc/rfc8785.html | Published June 2020; informational, not on the IETF standards track. It is not claimed to guarantee application security. |
| EU AI Act | https://eur-lex.europa.eu/eli/reg/2024/1689 | EUR-Lex consolidated text dated 27 July 2026; official status shown as in force but changed. No legal opinion on TAMV obligations is made. |
| NIST AI RMF | https://www.nist.gov/itl/ai-risk-management-framework | AI RMF 1.0 (2023) is identified specifically; NIST indicates that revision work is under way. |
| UNESCO AI ethics recommendation | https://www.unesco.org/en/legal-affairs/recommendation-ethics-artificial-intelligence | Adopted 23 November 2021. |
| Mexican private-sector data protection law | https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf | Official consolidated source; the new law was published in the DOF on 20 March 2025. Applicability depends on actual data, roles, and processing. |

## Required final human review

1. Confirm the specific Frontiers in Blockchain style (Harvard or Vancouver) and apply only its current official rules.
2. Verify every scholarly source against its publisher page/DOI record and check that it supports the exact sentence.
3. Review Spanish translation of legal and normative names for accuracy.
4. Preserve unresolved automated findings until each receives a documented human disposition; do not fabricate item-level resolutions or declare the manuscripts publication-ready.

**Release boundary:** this is focused citation alignment and source spot-checking, not a full peer review, comprehensive DOI validation, legal opinion, or confirmation of acceptance.
