<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/TAMV Open Knowledge Multi-Universe Architecture
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 4527dfcd030d2c40b43e2c879e73ef4ee9ec7cf599f13ea098516e964f9f09ba
-->

/investigacion-integral/investigacion-abierta/TAMV Open Knowledge Multi-Universe Architecture (status: completed, finished: 2026-12-04)
  Research goal:
  ```
  Develop a comprehensive, evidence-led map of scholarly literature needed to design and implement TAMV Online Network as a real public knowledge infrastructure. Prioritize knowledge graphs and ontology alignment; FAIR and open science; research data and software provenance; linked open data; reproducible computational workflows; data spaces and FAIR Digital Objects; federated identity and verifiable credentials; append-only ledgers, hash chains, signatures and Merkle proofs; digital twins and multi-agent simulations with empirical validation and uncertainty quantification; AI agents and governance; privacy, security, threat modeling and consent; commons governance and sustainable open research infrastructure; and Latin American community knowledge preservation. Identify foundational and current primary research, standards, real operational deployments, negative results, unresolved questions, and measurable implementation criteria. Explicitly distinguish a metaphorical 'multiverse' from technically defensible multi-layer graphs, federated knowledge spaces, simulation ensembles and interoperable digital twins. The intended output should guide repository implementation, not merely describe aspirations. Favor evidence that is openly accessible and cite sources accurately.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  TAMV is most defensibly designed as a federated, versioned knowledge infrastructure—interoperable graph layers and governed data spaces connected through persistent identifiers, provenance-bearing research objects, and validated simulation ensembles—not as literal “multiple universes” [Ary20, Soi23, Bac24c].
  
  #### Build around interoperable, inspectable objects
  - Use domain graphs with explicit ontology mappings, preserving source assertions and mapping provenance rather than forcing one universal schema [Och18, Ary20]. Publish datasets, software, models, workflows, and their relations as persistent, versioned objects; PROV-O and RO-Crate offer practical provenance and packaging foundations with operational workflow-system adoption [Leb13, Soi21, Leo23]. FDOs and data spaces remain evolving approaches, not settled specifications [Soi23, Blu24].
  - Treat FAIR as machine-actionable stewardship, not a mandate for unrestricted access; apply access conditions and community authority explicitly [Wil16, Car20]. For Indigenous and Latin American knowledge, CARE, consent, benefit-sharing, and community-led governance must shape what is represented and shared [Car21, Bei22, Her22].
  - A digital twin requires a defined referent, data/model connection, intended decision use, empirical validation, and quantified uncertainty; a collection of alternative simulations is an ensemble, not automatically a twin [Jon20d, Kap20, Col24].
  
  #### Acceptance tests and risks
  Measure PID resolution, metadata/profile conformance, provenance completeness, workflow rerun success, access-policy enforcement, and independent integrity verification. Re-execution studies show that deposits alone do not ensure reproducibility: most sampled research R files failed initial execution [Tri21], and only 879 of 10,388 runnable biomedical notebooks reproduced reported outputs exactly [Sam22]. Signatures and append-only logs establish integrity and accountability—not the truth of claims [Cro09b, New22]. Agent actions should be permission-bounded and auditable; retrieved content is an attack surface [Abd23, Deb24].
  ```
  Relevant References (showing 1-20 of 271):
    [Wil16] r=1.433 - The FAIR Guiding Principles for scientific data management and stewardship (2016)
    Scientific Data
    By M. Wilkinson, ..., and B. Mons - 18948 citations - 1755 cit./yr
    Full text ✓
    Full text summary: This paper formally introduces the FAIR principles for making research outputs findable, accessible, interoperable and reusable by people and machines.
    + Provides foundational repository requirements covering persistent identifiers, searchable metadata, shared vocabularies, licensing and provenance.
    + Applies the principles to software and workflows as well as data, and describes deployments including Dataverse and Open PHACTS.
    + Distinguishes FAIR from open access: sensitive data can remain restricted while discoverable metadata describes access conditions.
    − The principles are not a technical specification; implementation choices and operational assessment methods require additional sources.
    [Car20] r=1.405 - The CARE Principles for Indigenous Data Governance (2020)
    Data Sci. J., pp. 43
    By S. Carroll, ..., and M. Hudson - 1511 citations - 246 cit./yr
    Full text ✓
    Full text summary: This paper articulates the CARE Principles—Collective Benefit, Authority to Control, Responsibility, and Ethics—as a people- and purpose-oriented framework for Indigenous data governance that complements FAIR.
    + Directly informs governance requirements for repositories handling Indigenous or community knowledge, including control, collective benefit, participation, and minimizing harm.
    + Connects the principles to FAIR and describes early institutional and research-community adoption examples.
    • The authors identify implementation across repositories and existing systems as unresolved work, rather than evaluating mature deployments.
    − It provides no technical specifications, implementation metrics, or tested mechanisms for knowledge graphs, provenance, identity, or repository workflows.
    [Leb13] r=1.377 - PROV-O: The PROV Ontology (2013)
    Unknown Journal
    By Timothy Lebo, ..., and Jun Zhao - 957 citations - 70 cit./yr
    Full text X
    Abstract-only summary: This paper defines an OWL 2 ontology that encodes the PROV data model so systems can represent and exchange provenance, with room for domain-specific extensions.
    + Directly relevant foundation for interoperable research-data and software provenance in a knowledge infrastructure.
    + Its extensible classes and properties can support provenance models tailored to repository domains.
    • Provides a vocabulary for describing provenance, rather than a repository, workflow system, or operational deployment.
    [Soi21] r=1.349 - Packaging research artefacts with RO-Crate (2021)
    ArXiv
    By Stian Soiland-Reyes, ..., and C. Goble - 317 citations - 59 cit./yr
    Full text ✓
    [Soi22] r=1.337 - Creating lightweight FAIR Digital Objects with RO-Crate (2022)
    Research Ideas and Outcomes
    By Stian Soiland-Reyes, ..., and Paul Groth - 17 citations - 4.0 cit./yr
    Full text ✓
    [Bil15] r=1.321 - Principles for Open Scholarly Infrastructures-v1 (2015)
    Figshare, pp. 1-5
    By G. Bilder, Jennifer Lin, C. Neylon - 44 citations - 3.7 cit./yr
    Full text X
    [Bac24c] r=1.304 - What are data spaces? Systematic survey and future outlook (2024)
    Data in Brief
    By M. Bacco, ..., and P. Barsocchi - 75 citations - 33 cit./yr
    Full text ✓
    [Blu24] r=1.292 - FAIR Digital Objects for the Realization of Globally Aligned Data Spaces (2024)
    2024 IEEE International Conference on Big Data (BigData), pp. 374-383
    By Nicolas Blumenröhr, ..., and A. Streit - 7 citations - 3.3 cit./yr
    Full text ✓
    [Ary20] r=1.281 - Open Science Graphs Must Interoperate! (2020)
    ADBIS/TPDL/EDA Workshops, pp. 195-206
    By A. Aryani, ..., and Markus Stocker - 11 citations - 1.7 cit./yr
    Full text ✓
    [Soi23] r=1.276 - Evaluating FAIR Digital Object and Linked Data as distributed object systems (2023)
    PeerJ Computer Science
    By Stian Soiland-Reyes, C. Goble, Paul Groth - 22 citations - 6.2 cit./yr
    Full text ✓
    [Zlo25] r=1.270 - Research Knowledge Graphs: The Shifting Paradigm of Scholarly Information Representation (2025)
    ArXiv
    By Matthäus Zloch, ..., and S. Dietze - 10 citations - 6.4 cit./yr
    Full text ✓
    [Gob20] r=1.264 - FAIR Computational Workflows (2020)
    Data Intelligence, pp. 108-121
    By C. Goble, ..., and Daniel Schober - 239 citations - 34 cit./yr
    Full text ✓
    [Sme20] r=1.264 - FAIR Digital Objects for Science: From Data Pieces to Actionable Knowledge Units (2020)
    Publ., pp. 21
    By Koenraad J M J De Smedt, D. Koureas, P. Wittenburg - 145 citations - 21 cit./yr
    Full text ✓
    [Wil24] r=1.259 - Applying the FAIR Principles to computational workflows (2024)
    Scientific Data
    By Sean R. Wilkinson, ..., and C. Goble - 115 citations - 51 cit./yr
    Full text ✓
    [Leo23] r=1.253 - Recording provenance of workflow runs with RO-Crate (2023)
    PLOS ONE
    By Simone Leo, ..., and Stian Soiland-Reyes - 105 citations - 34 cit./yr
    Full text ✓
    [Maz24b] r=1.248 - A Survey on Decentralized Identifiers and Verifiable Credentials (2024)
    IEEE Communications Surveys & Tutorials, pp. 3641-3671
    By Carlo Mazzocca, ..., and M. Conti - 165 citations - 57 cit./yr
    Full text ✓
    [Soi25] r=1.242 - Practical webby FDOs With RO-Crate and FAIR Signposting Experiences and Lessons Learned (2025)
    Open Conference Proceedings
    By Stian Soiland-Reyes, ..., and H. van de Sompel - 5 citations - 2.8 cit./yr
    Full text ✓
    [Yan26q] r=1.236 - Digital twins as decision infrastructure: evolution, architecture, and research roadmap (2026)
    Big Earth Data
    By C. Yang, ..., and Junghwan Kim - 12 citations - 21 cit./yr
    Full text X
    [Kap20] r=1.231 - A probabilistic graphical model foundation for enabling predictive digital twins at scale (2020)
    Nature Computational Science, pp. 337 - 347
    By Michael G. Kapteyn, J. Pretorius, K. Willcox - 424 citations - 70 cit./yr
    Full text ✓
    [Bar22] r=1.225 - Introducing the FAIR Principles for research software (2022)
    Scientific Data
    By M. Barker, ..., and Tom Honeyman - 560 citations - 133 cit./yr
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
