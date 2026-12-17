---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/investigacion-abierta/TAMV Encyclopedia Architecture and Evidence Publishing"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Encyclopedia%20Architecture%20and%20Evidence%20Publishing"
license_status: unknown_unverified
---

# TAMV Encyclopedia Architecture and Evidence Publishing

/investigacion-integral/investigacion-abierta/TAMV Encyclopedia Architecture and Evidence Publishing (status: completed, finished: 2026-12-04)
  Research goal:
  ```
  Investigate the best-supported architecture for a public, living technical encyclopedia that integrates a project's own repositories, research publications, bibliographic corpus, structured claims, evidence levels, citations, software releases, datasets, and governance records. Prioritize scholarly knowledge graphs, FAIR metadata, CARE/community governance, W3C PROV-O, JSON-LD, schema.org, RO-Crate, Software Heritage, Zenodo, ORCID, ROR, research software citation, versioned APIs, and reproducible computational research. Identify primary sources, official standards, open-access peer-reviewed papers, practical schemas, licensing limits, and concrete validation methods. Produce a prioritized architecture for TAMV, with distinctions between literature-backed requirements and design hypotheses, tests, threats, implementation phases, and known uncertainties. Do not assume TAMV features are deployed.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  A standards-based, federated knowledge graph with immutable, citable snapshots is the best-supported foundation for TAMV—not a monolithic database or an assumption that TAMV already has these capabilities [Wil16, Aue23b, Soi21].
  
  #### Priority architecture
  - Model publications, repositories, releases, datasets, people and organizations as linked entities with persistent identifiers; use ORCID/ROR where available and DOI records through Zenodo for citable releases. Cite exact software versions, and add Software Heritage identifiers for source snapshots and integrity checking [Mea19, Smi16, Cos20b].
  - Publish a lightweight JSON-LD graph using schema.org/RO-Crate profiles for project and evidence bundles; represent derivation and change with PROV-O. Model each claim as an attributed, source-anchored assertion with supporting, conflicting evidence and explicit assessment status—not a bare “truth” label [Soi21, Leb13, Cla13, Bru16].
  - Offer versioned read APIs and archived releases; preserve a mutable current view separately from immutable snapshots. This is a design hypothesis for TAMV, consistent with versioned scholarly knowledge practice [Har22].
  
  #### Requirements, tests and risks
  FAIR metadata, provenance, software citation, and human curation are literature-backed requirements; the specific TAMV schema, evidence tiers, update cadence and API contract remain design hypotheses. Validate records with SHACL, identifier/link checks, license review, and sampled claim-to-source audits; test workflow reruns where inputs, environments and permissions permit [Wil19, Leo23, Tri21].
  
  Licenses must be assessed separately for code, data, metadata and quoted text; “publicly accessible” does not mean reusable [Lab20b]. CARE requires community authority, purpose limits and governance—not simply open publication—where Indigenous data or knowledge is implicated [Car20, Car21]. Phase delivery: identifiers and source inventory; graph, provenance and validation; versioned API and release packaging; then governance review and reproducibility tests. Coverage, rights, evidence-rating validity and long-term service sustainability remain uncertain.
  ```
  Relevant Papers (showing 1-10 of 229):
    [Soi21] r=1.433 - Packaging research artefacts with RO-Crate (2021)
    ArXiv
    By Stian Soiland-Reyes, ..., and C. Goble - 299 citations - 56 cit./yr
    Full text ✓
    Full text summary: This paper introduces RO-Crate as a linked-data approach for packaging research artefacts and assesses its use across several domains.
    + Provides practical JSON-LD and schema.org conventions linking software, data, publications, identifiers, licences and provenance.
    + Describes a repository demonstrator indexing RO-Crate metadata, with versioned preservation and a public portal.
    + Discusses validation through profiles, JSON schemas and RDF shapes, alongside workflow testing and monitoring tools.
    • RO-Crate supports linked PROV-O records but does not provide a complete encyclopedia, claims or governance architecture.
    [Aue23b] r=1.405 - Organizing Scholarly Knowledge in the Open Research Knowledge Graph An Open-Science Platform for FAIR Scholarly Knowledge (2023)
    Proceedings of the Conference on Research Data Infrastructure
    By S. Auer, ..., and Anna-Lena Lorenz - 7 citations - 2.1 cit./yr
    Full text ✓
    Full text summary: This paper describes the Open Research Knowledge Graph (ORKG), a collaborative platform for representing research contributions, papers, datasets, and methods as structured knowledge and comparing findings across studies.
    + Its RDF-based, extensible model and reusable templates offer a relevant precedent for organizing scholarly claims and domain-specific vocabularies.
    • The paper says NLP tools assist with creating structured representations, but does not detail their performance.
    − This is a high-level platform overview, not a detailed architecture or evaluation; it does not establish standards or validation methods for provenance, releases, or governance.
    [Cos20b] r=1.394 - Referencing Source Code Artifacts: A Separate Concern in Software Citation (2020)
    Computing in Science & Engineering, pp. 33-43
    By R. Di Cosmo, Morane Gruenpeter, S. Zacchiroli - 31 citations - 4.5 cit./yr
    Full text ✓
    Full text summary: This paper explains how Software Heritage uses Merkle-graph, content-derived identifiers to reference source-code artifacts at specific versions or finer granularity and verify their integrity.
    + Offers a concrete, operational model for persistent, independently verifiable references to archived source files, directories, commits, releases, and repository snapshots.
    + Clarifies that artifact references for reproducibility complement, rather than replace, software citations for credit.
    • Its 2020 identifier specification uses SHA-1; assess current Software Heritage guidance before adopting implementation details.
    − It addresses source-code identification and archival, not an integrated encyclopedia architecture, broader research metadata, evidence claims, or community governance.
    [Soi25] r=1.377 - Practical webby FDOs With RO-Crate and FAIR Signposting Experiences and Lessons Learned (2025)
    Open Conference Proceedings
    By Stian Soiland-Reyes, ..., and H. van de Sompel - 4 citations - 2.3 cit./yr
    Full text ✓
    [Wil16] r=1.360 - The FAIR Guiding Principles for scientific data management and stewardship (2016)
    Scientific Data
    By M. Wilkinson, ..., and B. Mons - 18476 citations - 1718 cit./yr
    Full text ✓
    [Cla13] r=1.349 - Micropublications: a semantic model for claims, evidence, arguments and annotations in biomedical communications (2013)
    Journal of Biomedical Semantics, pp. 28 - 28
    By Tim Clark, P. Ciccarese, C. Goble - 161 citations - 12 cit./yr
    Full text ✓
    [Cos23b] r=1.337 - The Software Heritage Open Science Ecosystem (2023)
    ArXiv
    By R. Di Cosmo, S. Zacchiroli - 10 citations - 3.2 cit./yr
    Full text ✓
    [Soi22] r=1.321 - Creating lightweight FAIR Digital Objects with RO-Crate (2022)
    Research Ideas and Outcomes
    By Stian Soiland-Reyes, ..., and Paul Groth - 17 citations - 4.1 cit./yr
    Full text ✓
    [Sto23] r=1.315 - FAIR scientific information with the Open Research Knowledge Graph (2023)
    FAIR Connect
    By Markus Stocker, ..., and S. Auer - 52 citations - 13 cit./yr
    Full text X
    [Lei20] r=1.309 - The role of metadata in reproducible computational research (2020)
    Patterns
    By Jeremy Leipzig, ..., and J. Greenberg - 133 citations - 20 cit./yr
    Full text ✓


