<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/TAMV encyclopedia evidence audit and socio-technical governance
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 46aeeaf362424c33e876bc7e9a91a4d76489417747387d075a94c9bdd440783e
-->

/investigacion-integral/investigacion-abierta/TAMV encyclopedia evidence audit and socio-technical governance (status: completed, finished: 2026-12-09)
  Research goal:
  ```
  Conduct a comprehensive scholarly literature review to support an academically rigorous, technically operational, living encyclopedia for the TAMV Online Network project. Examine: epistemology and claim-level evidence/provenance; FAIR/CARE/POSI and open science; knowledge graphs and semantic web; W3C PROV-O, JSON-LD, RO-Crate, schema.org, SHACL; research software citation, DOI/ORCID/ROR, software preservation and reproducibility; secure community forums, moderation, trust and safety, privacy, identity, access control and audit trails; federated governance and digital commons; AI governance, human oversight, risk management and bias; cryptographic event logs, hash chains, Merkle trees, digital signatures and limits of tamper evidence; software supply chain security, SBOM, SLSA, CI/CD, threat modeling and secure SDLC; accessibility and multilingual design; preservation, licensing and sustainable scholarly infrastructure; evaluation metrics and methods for Design Science Research. Prioritize peer-reviewed papers, official standards, primary sources and authoritative documentation. Produce a critical synthesis and actionable requirements, distinguish normative standards from design choices, identify counter-evidence and limits, and never claim TAMV itself implements any feature without repository evidence. Include bibliographic metadata and DOI/official URLs where available. Explicitly consider Latin American open science and community sovereignty.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  The literature is rich in interoperable data and provenance models, but much thinner on evidence that these models, by themselves, yield trustworthy knowledge or accountable communities. The strongest design pattern is to keep claims, their supporting and conflicting evidence, the people and processes that produced them, and the identifiers and software needed to inspect them explicitly linked—while treating truth, trust, authority, and access as judgments that require human and institutional governance. Claim-focused models such as micropublications and evidence graphs provide the epistemic layer [Cla13, Man21]; FAIR, PROV, and RO-Crate offer complementary stewardship and exchange foundations [Wil16, Leb13, Soi21]. CARE and Latin American open-science scholarship supply a necessary corrective: interoperability and openness must not override community authority, bibliodiversity, or sustainable public-interest infrastructure [Car20, Car21, Bat23b, Ber21b]. Nothing in this literature review establishes that TAMV implements any of these practices; implementation claims require repository and operational evidence.
  
  ### Evidence should attach to claims, not just pages
  
  A conventional citation points readers toward a source, but does not show which passage or data supports a claim, what methods generated the evidence, whether evidence conflicts, or how the claim changed. The literature offers complementary models rather than one settled ontology:
  
  - **Argument and evidence:** Micropublications model claims as defeasible arguments with support, challenge, data, methods, annotations, and citations. They make disagreement representable, but do not establish that evidence is sound or that challenges have been adjudicated [Cla13]. SEPIO supplies a domain-independent, extensible pattern for linking claims, evidence items, methods, tools, and agents [Bru16].
  - **Computational lineage:** EVI and FAIRSCAPE link inputs, activities, software, outputs, and claims, including challenges that may propagate through a provenance graph. The human still has to assess a challenge; an automatically recorded dependency is not an epistemic verdict [Man21, Lev20].
  - **Atomic assertions and source lineage:** Nanopublications separate an assertion from its provenance and publication metadata. Their content-derived identifiers can expose changes to a record, but neither a hash nor provenance proves truth, authorship, or evidential strength [Kuh18]. A newer extension, PROV-K, explicitly represents multi-source support, conflicting evidence, and separate creator-assigned and external trust assessments; its modelled trust scores and LLM judgments remain assessments, not ground truth [Men25b].
  
  For an encyclopedia, the important synthesis is to represent a claim as an attributable, versioned assertion with links to evidence at useful granularity, not to equate a citation count, source reputation, or model score with support. Record both evidence that supports and evidence that challenges a claim; preserve who made each assessment, when, under which criteria, and whether it is a human or automated assessment. Keep the original source statement distinct from the encyclopedia’s paraphrase and editorial conclusion. The cited models are design patterns, not demonstrated guarantees of accurate citation, reproducibility, or unbiased curation.
  
  ### Build a layered, interoperable metadata design
  
  No single framework covers epistemology, preservation, validation, identity, access, and governance. A practical design can compose standards while making local choices explicit:
  
  | Layer | Suitable foundation | What it provides—and what it does not |
  |---|---|---|
  | Stewardship goals | FAIR principles | Findability, access pathways, interoperability, and reuse conditions; FAIR is guidance, not a technology or certification, and access can be controlled rather than open [Wil16]. |
  | Provenance | PROV-DM and PROV-O | Shared concepts for entities, activities, agents, derivations, and provenance bundles; domain-specific claim and evidence semantics still need to be defined [Bel13b, Leb13]. |
  | Packaging and exchange | RO-Crate with Schema.org and JSON-LD | A relatively lightweight graph of research objects, files, people, organizations, licenses, and relations; profiles and conventions are needed for dependable machine interpretation [Soi21]. Workflow Run RO-Crate offers graded detail for execution plans, inputs, parameters, tools, and outputs, but is a community profile, not a claim-assessment method [Leo23]. |
  | Validation | SHACL | Constraints on RDF graph structure and values, producing validation reports. It checks conformance to declared shapes; it does not define evidence quality or provenance meaning, and entailment and recursive-shape behavior must be specified for a given validator [Par21b]. |
  | Software stewardship | FAIR4RS and software-citation principles | Version-aware identification, metadata, licensing, provenance, and credit; neither a DOI nor FAIR4RS alone guarantees accessible code or reproducible execution [Bar22, Smi16]. |
  
  The W3C specifications are the normative specifications for PROV-O, PROV-DM, JSON-LD, and SHACL; Schema.org and RO-Crate provide vocabularies and community conventions rather than a complete encyclopedia schema. Official starting points include [PROV-O](https://www.w3.org/TR/prov-o/), [PROV-DM](https://www.w3.org/TR/prov-dm/), [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/), [SHACL](https://www.w3.org/TR/shacl/), and [RO-Crate](https://www.researchobject.org/ro-crate/). These standards do not dictate which claim types TAMV must support, which evidence thresholds to use, or who has authority to label knowledge.
  
  Operationally, define a small core profile and extend it by domain rather than forcing every contributor to populate a maximal ontology. A minimum claim record should include a stable claim identifier and version; text and language; author/editor and timestamps; source identifiers plus pinpoint evidence locations; explicit support, challenge, and qualification links; relevant method, data, software, and license references; and a status/history that distinguishes proposed, reviewed, disputed, superseded, and withdrawn states. Publish the profile, field definitions, controlled vocabularies, identifier policy, and SHACL shapes, along with validator versions and inference settings. A valid graph is structurally conformant—not epistemically validated.
  
  Persistent identifiers help connect the record to people, organizations, outputs, and exact software releases. ORCID, ROR, and DOI are useful authorities where applicable, but identifiers and resolvable URLs do not establish that an affiliation or attribution is correct; the source of each such assertion should remain visible [Mea19]. For software, cite the exact version and preserve a landing page and metadata; artifact-level content identifiers can complement project citation, but preservation and byte integrity are separate concerns [Cos20b].
  
  ### Treat openness and sovereignty as governance decisions
  
  FAIR and open access are not synonyms. FAIR explicitly accommodates authentication and authorization; CARE makes clear that access and reuse must also be governed in relation to collective benefit, authority, responsibility, and ethics [Wil16, Car20]. The follow-up discussion stresses that Indigenous data may be “as open as determined by Indigenous communities,” and that technical FAIR assessment cannot substitute for engagement or legitimate authority [Car21]. CARE is a high-level, Indigenous-led governance framework, not a universal access-control rule or a metadata badge. The papers call for CARE tools to be developed with Indigenous communities and caution against exporting the framework without respecting its origins.
  
  Latin American open-science work adds a distinct regional tradition: community-supported, noncommercial scholarly communication, multilingual relevance, institutional ownership, and bibliodiversity. The Ibero-American landscape report documents both substantial open infrastructure and persistent gaps in metadata coverage, identifiers, licensing, funding, and coordination; those gaps caution against assuming that a nominally open repository is interoperable or representative [Bat23b]. AmeliCA and related arguments position academy-owned, cooperative infrastructure as an alternative to APC-dependent and commercially controlled models [Bec18, Bec20]. Bibliodiversity scholarship further warns that English-language and Global-North-centered evaluation can marginalize legitimate regional research [Ber21b]. These are context-specific arguments, not evidence that any one regional model automatically ensures sustainability or equitable governance.
  
  For a living encyclopedia, turn these principles into explicit decisions rather than generic promises of “open” or “community-led”:
  
  - Identify who can propose, edit, review, approve, restrict, and appeal each class of content, and who can change those rules.
  - For Indigenous, sensitive, or community-governed knowledge, establish an authority and consultation process before publishing or enabling reuse; support community-defined access, benefit, attribution, and takedown or restriction procedures.
  - Record license and permitted-use terms at the item or collection level, and make restrictions machine-readable where feasible. Avoid implying that a public metadata record grants permission to reuse its subject matter.
  - Provide multilingual content and metadata workflows that do not make one language a second-class representation. Multilingual knowledge graphs can assist reuse, but low-resource-language coverage remains an acknowledged challenge [Kaf23b].
  - Fund governance, curation, translation, and preservation as ongoing infrastructure work, not as incidental volunteer labor.
  
  POSI principles and TRUST provide useful lenses for community control, transparency, responsibility, sustainability, and technical stewardship, but neither is a software feature checklist. TRUST in particular emphasizes organizational capacity, preservation planning, privacy, security, and accountable operations alongside technical tools [Bil15, Lin20]. Latin American public or nonprofit status is valuable but does not itself prove long-term funding, independence, or community control.
  
  ### Design forums for accountability, not just participation
  
  Research on online governance suggests decentralization is a distribution of authority and accountability, not simply a federated protocol or distributed hosting arrangement. A useful design vocabulary distinguishes platform-wide rules, local community discretion, cross-community relations, and user-level power [Jha21]. Local autonomy can support context-sensitive moderation, but may also create inconsistent enforcement, fragmented responsibility, or blind spots for cross-community harms. Wikipedia research shows that self-governance depends on policies, norms, and organizational structures rather than an absence of oversight [For09]. Conversely, a qualitative comparison of Wikipedia language editions describes how insular leadership and informal, personalistic authority can enable capture; formal procedures, open routes to roles, and external scrutiny were important counterweights in those cases [Kha23]. These cases motivate safeguards; they do not prove a universal governance formula.
  
  Community-centered access-control research identifies a gap between the complexity of collaborative sharing and the relatively rudimentary controls common in deployed platforms, while noting that many proposed mechanisms have not matured into practice [Pac18]. A TAMV requirements specification should therefore define, at minimum, role and scope boundaries, least-privilege access, separation of editorial and administrative powers, handling of sensitive reports, appeal and escalation routes, and retention rules for moderation records. Specify whether private deliberation is allowed for safety or evidence gathering, what must later be disclosed, and how decisions can be challenged. Log consequential changes without exposing private messages or vulnerable users unnecessarily. Define policy and service boundaries before selecting a particular RBAC, attribute-based, or federated identity implementation.
  
  ### Use tamper evidence carefully and secure the software lifecycle
  
  Cryptographic logs can make alteration detectable, but not make records true, complete, or fair. Tree-based authenticated logging can provide compact proofs of event inclusion and consistency with earlier views [Cro09b]. A broader analysis emphasizes that transparency systems also need deliberate rules for what is logged, privacy-aware sanitization, controlled release, and external processes that interpret evidence and impose consequences [Hic23]. The audit pipeline itself matters: a secure storage layer cannot protect events that were never captured or were removed before commitment, as demonstrated by race-condition attacks on asynchronous system logging [Pac20].
  
  If TAMV adopts audit logging, specify event coverage, actor identity, timestamps, ordering, key custody and rotation, independent consistency checks, retention, access, privacy minimization, and dispute procedures. Provide an individual with usable evidence about consequential actions affecting them. State the threat model and residual risks. Hash chains, signatures, and Merkle trees can evidence integrity under defined assumptions; they cannot prove completeness, legitimacy of an authorized edit, or correctness of the logged assertion.
  
  Software integrity likewise requires a chain of controls. The in-toto framework models signed evidence across software production steps [Tor19]. Supply-chain attack taxonomy and systematization work support layered controls across dependencies, source changes, builds, identities, artifacts, and isolation rather than reliance on an SBOM or signature alone [Lad22, Oka22]. Sigstore combines short-lived signing credentials and transparency logs, but still relies on verifier policy to determine which identities are trusted; a valid signature does not prove that a build corresponds to source or that the release is safe [New22]. Practitioner reports on SLSA deployment highlight complexity, unclear requirements, sensitive provenance fields, and the burden on smaller projects, so adoption plans should include usability and support costs, not only assurance levels [Tam24].
  
  Practical minimums are a documented threat model; protected source branches and reviewed changes; dependency inventory and version pinning; credential and build isolation; reproducible or attestable builds where feasible; signed releases and verifiable provenance; and an incident-response and vulnerability-disclosure path. Select controls against the project’s threat model and capacity. An SBOM is an inventory, not proof that the inventory is complete or that its components are safe.
  
  ### Govern AI assistance and evaluate the artifact
  
  AI governance literature identifies recurring concerns—human oversight, fairness, privacy, transparency, accountability, robustness, and lifecycle coverage—but finds that academic proposals often lack operational detail or validation [Bat25b]. The NIST AI RMF 1.0 is an authoritative lifecycle risk-management framework, not a guarantee of compliant or unbiased outcomes ([official NIST resource](https://www.nist.gov/itl/ai-risk-management-framework)) [Nis23]. A claim-curation workflow using language models should disclose where models are used, preserve model and prompt/version information where safe, label generated suggestions, require qualified human review for consequential editorial decisions, provide correction and appeal channels, and test performance across languages, topics, and affected groups. The 2025 PROV-K case illustrates possible recording of model assessments alongside human-sampled evaluation and explicit caveats; it does not validate automated truth scoring for encyclopedia content [Men25b].
  
  Design Science Research offers a suitable evaluation frame because the artifact, its organizational context, and its practical utility must be examined together [Hev04]. Pre-register or publish evaluation questions and baselines. A technically operational assessment could measure:
  
  - **Evidence traceability:** proportion of sampled claims with resolvable sources and pinpoint support; coverage of conflicting evidence; completeness of author, method, and version lineage.
  - **Interoperability and quality:** conformance to published profile shapes; successful export/import in independent tools; identifier resolution; rates and types of validation failures.
  - **Governance and safety:** decision and appeal outcomes, time to resolve reports, access-control errors, privacy incidents, contributor perceptions, and evidence of participation by affected communities.
  - **Usability and inclusion:** task completion across languages, assistive technologies, devices, and levels of digital access; recruitment and evaluation should include relevant communities rather than treating accessibility as a later polish task. WCAG 2.2 is an appropriate official accessibility baseline ([W3C Recommendation](https://www.w3.org/TR/WCAG22/)).
  - **Sustainability and security:** preservation checks, restore exercises, dependency and vulnerability management, incident response, funding and succession plans, and observed maintenance burden.
  
  These are proposed evaluation dimensions, not metrics validated by the cited papers. Report denominators, sampling, missingness, uncertainty, and unintended effects; distinguish prototype conformance from real-world outcomes. The reviewed literature does not provide repository evidence about TAMV, so the next audit step is to inspect its code, data model, policies, deployment, and governance records against such criteria before making implementation or conformance claims.
  ```
  Relevant References (showing 1-20 of 229):
    [Wil16] r=1.433 - The FAIR Guiding Principles for scientific data management and stewardship (2016)
    Scientific Data
    By M. Wilkinson, ..., and B. Mons - 18948 citations - 1755 cit./yr
    Full text ✓
    Full text summary: This paper introduces FAIR as domain-independent principles for making research data and related objects discoverable, accessible, interoperable, and reusable by people and machines.
    + Its guidance on persistent identifiers, searchable metadata, provenance, licenses, and qualified links supports traceable, reusable encyclopedia content.
    + FAIR permits authentication and authorization, so its access principle does not require unrestricted public access.
    • The principles are implementation-agnostic guidance, not a conformance test or operational scoring method.
    − It does not define claim-level evidence models or address CARE, community sovereignty, governance, security, or audit trails.
    [Car20] r=1.405 - The CARE Principles for Indigenous Data Governance (2020)
    Data Sci. J., pp. 43
    By S. Carroll, ..., and M. Hudson - 1511 citations - 246 cit./yr
    Full text ✓
    Full text summary: This paper develops the CARE Principles—Collective Benefit, Authority to Control, Responsibility, and Ethics—as an Indigenous-led, people- and purpose-oriented complement to FAIR data stewardship.
    + Offers a strong normative basis for community sovereignty, collective rights, benefit-sharing, and qualifying open-by-default practices.
    + Directly informs open-science governance by arguing that FAIR data practices alone do not ensure ethical or equitable data use.
    • CARE is high-level guidance, not a technical specification; it leaves implementation to Indigenous authority and context.
    − It reports no Latin American implementation and specifies no enforcement or access-control mechanisms.
    [Hev04] r=1.377 - Design Science in Information Systems Research (2004)
    MIS Q., pp. 75-105
    By A. Hevner, ..., and S. Ram - 14489 citations - 635 cit./yr
    Full text X
    Abstract-only summary: This paper presents a conceptual framework and guidelines for conducting and evaluating design-science research in information systems, illustrated with three examples.
    + Offers a foundational approach for structuring and evaluating the encyclopedia project as a designed artifact.
    • Frames rigor around building and applying artifacts; it does not specify technical standards or implementation requirements.
    [Leb13] r=1.349 - PROV-O: The PROV Ontology (2013)
    Unknown Journal
    By Timothy Lebo, ..., and Jun Zhao - 957 citations - 70 cit./yr
    Full text X
    Abstract-only summary: This paper defines PROV-O, an OWL 2 ontology for representing and exchanging provenance information across systems and contexts.
    + Directly relevant to provenance and semantic-web requirements: it supplies reusable classes and properties for describing how information was produced.
    + Its ontology can be specialized with application-specific classes and properties, supporting domain-tailored provenance models.
    [Bel13b] r=1.337 - PROV-DM: The PROV Data Model (2013)
    Unknown Journal
    By K. Belhajjame, ..., and C. Tilmes - 928 citations - 67 cit./yr
    Full text X
    Abstract-only summary: This paper defines PROV-DM, a domain-agnostic conceptual model for representing provenance across data and other entities, including how activities and responsible agents contribute to their creation and derivation.
    + It offers a W3C provenance foundation directly relevant to modeling claim-level evidence, lineage, and responsibility.
    + Its model includes bundles for describing provenance itself, supporting records about how provenance assertions were assembled.
    • It defines a conceptual data model and extensibility points, rather than prescribing a complete implementation or a specific community-governance workflow.
    [Cla13] r=1.326 - Micropublications: a semantic model for claims, evidence, arguments and annotations in biomedical communications (2013)
    Journal of Biomedical Semantics, pp. 28 - 28
    By Tim Clark, P. Ciccarese, C. Goble - 166 citations - 12 cit./yr
    Full text ✓
    Full text summary: This paper proposes an OWL/RDF semantic model for representing scientific claims as attributed arguments linked to evidence, methods, annotations, support, and challenges, including as metadata layered over existing publications.
    + Its claim-to-evidence relationships and explicit support or challenge links directly inform claim-level provenance and inspectable evidence chains.
    + It allows natural-language claims and incremental adoption, complementing statement-focused models rather than requiring every claim to be formally encoded.
    • The model makes evidential relationships explicit but does not establish that evidence is sound, methods reproducible, or citations accurate.
    − This is a proposed model, not a demonstrated improvement: evaluation was deferred, and the implementation used an internal model version.
    − Its biomedical focus does not address community sovereignty, federated governance, security, or Latin American open-science contexts.
    [Bru16] r=1.315 - SEPIO: A Semantic Model for the Integration and Analysis of Scientific Evidence (2016)
    ICBO/BioCreative
    By M. Brush, K. Shefchek, M. Haendel - 28 citations - 2.6 cit./yr
    Full text X
    Abstract-only summary: This paper presents SEPIO, an ontology for representing scientific claims and linking them to evidence, data, methods, tools, and agents for integration and analysis.
    + Its claim-to-evidence structure directly informs provenance-aware representation and evaluation of evidence in a scholarly knowledge system.
    + The authors describe a domain-independent, extensible core and applications including data integration, knowledge discovery, and computational or manual claim evaluation.
    • Its initial implementation and demonstrated use center on genotype–phenotype evidence in the Monarch Initiative, rather than community governance or broader infrastructure concerns.
    [Soi21] r=1.304 - Packaging research artefacts with RO-Crate (2021)
    ArXiv
    By Stian Soiland-Reyes, ..., and C. Goble - 317 citations - 59 cit./yr
    Full text ✓
    Full text summary: This paper presents RO-Crate, a lightweight JSON-LD and Schema.org approach for packaging research files with machine-readable metadata and relationships.
    + Its explicit links among outputs, people, organizations, and provenance make it relevant to FAIR metadata and knowledge-graph design.
    + It discusses practical use with identifiers such as ORCID and ROR, and explains how crates can coexist with detailed PROV records.
    • Its extensible profiles favor adoption, but reliable automation depends on domain conventions and metadata completeness.
    − It does not evaluate FAIRness or reproducibility outcomes, nor address secure access, formal governance, or Latin American community sovereignty.
    [Par21b] r=1.292 - A Review of SHACL: From Data Validation to Schema Reasoning for RDF Graphs (2021)
    RW, pp. 115-144
    By Paolo Pareti, G. Konstantinidis - 53 citations - 10 cit./yr
    Full text ✓
    Full text summary: This paper reviews SHACL’s role in validating RDF graphs, covering its constraints, formal semantics, theoretical properties, implementations, and reported applications.
    + It offers a practical foundation for defining and checking RDF metadata constraints in knowledge-graph workflows.
    + It surveys validation tools and use cases, while explaining how formal results vary across SHACL fragments.
    • SHACL validates graph structure; it does not itself model claim-level provenance or evidence.
    • Validation depends on explicit choices about inference and recursive shapes, whose semantics are not fully standardized.
    [Bar22] r=1.281 - Introducing the FAIR Principles for research software (2022)
    Scientific Data
    By M. Barker, ..., and Tom Honeyman - 560 citations - 133 cit./yr
    Full text ✓
    Full text summary: This paper presents community-developed FAIR4RS principles that adapt FAIR guidance to research software, with recommendations for persistent identification, versioning, metadata, access, interoperability, provenance, and reuse.
    + Its treatment of version-specific identifiers, provenance, dependencies, and licensing offers directly relevant requirements for describing and reusing research software.
    + It summarizes repository, registry, and archive examples, useful for considering complementary infrastructure roles.
    • The principles are aspirational rather than a certification or quality guarantee; the paper reports early uptake, not measured outcomes.
    • It does not prescribe a metadata schema, identifier system, or repository, leaving implementation choices open.
    − It does not address Latin American open-science policy, community sovereignty, detailed security, governance, or preservation engineering.
    [Smi16] r=1.270 - Software citation principles (2016)
    PeerJ Prepr., pp. e2169
    By Arfon M. Smith, D. Katz, Kyle E. Niemeyer - 299 citations - 29 cit./yr
    Full text ✓
    Full text summary: This paper synthesizes FORCE11 working-group recommendations into six principles for citing research software as a scholarly product.
    + It directly informs software-credit and discovery requirements, emphasizing contributor attribution, persistent identifiers, preserved metadata, access information, and the exact version used.
    + It recommends citing version-specific releases where possible and using a persistent landing page, while recognizing repository URLs plus version details as a fallback.
    • These are community recommendations, not a formal metadata standard or technical implementation specification.
    − A citation is not a full provenance record: it does not ensure software access, dependency preservation, or reproducibility of an analysis.
    [Bil15] r=1.259 - Principles for Open Scholarly Infrastructures-v1 (2015)
    Figshare, pp. 1-5
    By G. Bilder, Jennifer Lin, C. Neylon - 44 citations - 3.7 cit./yr
    Full text X
    Abstract-only summary: This paper argues that information generated by the research process deserves the same care as research data, and that scholarly communities should control the infrastructure holding it.
    + Its emphasis on community control and continuity of scholarly infrastructure is relevant to open-science and digital-commons governance.
    • It presents a high-level case for community stewardship, rather than technical requirements or implementation guidance.
    [Lin20] r=1.248 - The TRUST Principles for digital repositories (2020)
    Scientific Data
    By Dawei Lin, ..., and J. Westbrook - 368 citations - 55 cit./yr
    Full text ✓
    Full text summary: This paper presents TRUST, a high-level framework for evidencing digital repositories’ transparency, accountability, community responsiveness, sustainability, and technical reliability.
    + Connects repository trust to concrete stewardship concerns, including privacy, rights management, security, preservation planning, and accountable organizational capacity.
    + Distinguishes repository-level trustworthiness from FAIR data characteristics and points to external certification as a route for assessment.
    • TRUST is a communication framework, not an implementation specification; it does not define concrete data models, access-control mechanisms, or audit-log formats.
    − It does not specifically address Latin American open-science governance or community sovereignty, so it offers limited guidance on those priorities.
    [Nis23] r=1.236 - Artificial Intelligence Risk Management Framework (AI RMF 1.0) (2023)
    Unknown Journal
    By AI Nist, Secretary Gina M. Raimondo, Laurie Locascio - 2335 citations - 596 cit./yr
    Full text X
    Abstract-only summary: This paper presents NIST’s voluntary framework for managing AI risks across the lifecycle, organized into Govern, Map, Measure, and Manage functions.
    + Offers a practical structure for AI governance, risk assessment, monitoring, and human oversight relevant to the encyclopedia’s AI-governance requirements.
    • It is voluntary guidance, not a technical implementation standard or a framework for the project’s other infrastructure domains.
    [Cro09b] r=1.225 - Efficient Data Structures For Tamper-Evident Logging (2009)
    USENIX Security Symposium, pp. 317-334
    By S. Crosby, D. Wallach - 311 citations - 18 cit./yr
    Full text X
    Abstract-only summary: This paper develops and evaluates a tree-based tamper-evident logging system that lets auditors verify event inclusion and consistency with earlier views of a log.
    + It reduces event-inclusion proof size from linear to logarithmic; the prototype produced a 3 KB proof for an 80-million-event log.
    + It supports authenticated search results and proofs that selectively deleted events were not improperly removed.
    + The prototype processed 1,750 events per second on one CPU core, with higher throughput when signatures were offloaded.
    • Its contribution is specifically about verifiable log integrity and auditing, relevant to—but narrower than—broader questions of governance, privacy, and access control.
    [Tor19] r=1.214 - in-toto: Providing farm-to-table guarantees for bits and bytes (2019)
    USENIX Security Symposium, pp. 1393-1410
    By Santiago Torres-Arias, ..., and Justin Cappos - 284 citations - 36 cit./yr
    Full text X
    Abstract-only summary: This paper presents in-toto, a cryptographic framework that lets users verify the integrity of software across its development, build, testing, and distribution steps.
    + It addresses software supply-chain security directly, with verification intended to expose malicious changes introduced at any production step.
    + The authors assess the framework against 30 supply-chain compromises and report use in cloud-native and other software projects.
    • Its provenance concerns software production and delivery, not evidence provenance for encyclopedia claims or community governance.
    [Lad22] r=1.208 - SoK: Taxonomy of Attacks on Open-Source Software Supply Chains (2022)
    2023 IEEE Symposium on Security and Privacy (SP), pp. 1509-1526
    By Piergiorgio Ladisa, ..., and O. Barais - 410 citations - 87 cit./yr
    Full text ✓
    Full text summary: This paper builds a language- and ecosystem-agnostic attack tree for malicious code injection across open-source software supply chains, mapping 107 attack vectors to incidents and safeguards.
    + Its coverage and safeguard mapping can inform TAMV threat modeling, SBOM and dependency-management requirements, and secure CI/CD practices.
    + It highlights that safeguards often depend on coordinated action by maintainers, service providers, and downstream consumers.
    • The taxonomy excludes insider attackers and is a March 2022 snapshot; apply ecosystem-specific analysis for concrete requirements.
    − Safeguard utility and use are survey perceptions, not evidence of real-world effectiveness; the nonrepresentative samples limit generalization.
    [New22] r=1.202 - Sigstore: Software Signing for Everybody (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Zachary Newman, J. Meyers, Santiago Torres-Arias - 173 citations - 42 cit./yr
    Full text ✓
    Full text summary: This paper presents Sigstore, a system that lowers adoption barriers for software-artifact signing using OIDC identities, short-lived signing keys, and public transparency logs.
    + Its append-only logs and verification workflow offer a concrete model for auditable software signatures and post-incident investigation.
    • Sigstore can log provenance attestations, but proving how an artifact was built requires additional mechanisms and policy.
    − Transparency does not itself prevent malicious releases from compromised identities, establish authorized signers, or guarantee log availability.
    − Public logs can expose personal information; the system is software-supply-chain infrastructure, not a general claim-provenance or community-governance framework.
    [Jha21] r=1.191 - Decentralizing Platform Power: A Design Space of Multi-Level Governance in Online Social Platforms (2021)
    Social Media + Society
    By Shagun Jhaver, S. Frey, Amy X. Zhang - 84 citations - 16 cit./yr
    Full text ✓
    Full text summary: This paper develops a qualitative framework for describing how online platforms divide governance among platform operators, community-level units, and users, applying it to 13 platform examples.
    + Its dimensions—authority, autonomy, accountability, jurisdictional overlap, and support—offer useful vocabulary for specifying community governance and federated arrangements.
    + It distinguishes governance decentralization from distributed technical architecture, relevant when assessing digital-commons design choices.
    • The examples illustrate design variation; the framework is not an operationalized measurement tool or comparative evaluation.
    − It does not establish that decentralized governance improves fairness, safety, or sustainability, and offers little direct guidance on technical security or Latin American community sovereignty.
    [Sto20b] r=1.186 - Beyond Open Data: A Model for Linking Digital Artifacts to Enable Reproducibility of Scientific Claims (2020)
    Proceedings of the 3rd International Workshop on Practical Reproducible Evaluation of Computer Systems
    By V. Stodden - 5 citations - 0.8 cit./yr
    Full text X
    Abstract-only summary: This paper proposes a model that links scientific claims to versioned datasets, software, and computational-environment details needed to reproduce them.
    + Directly informs claim-level provenance by treating knowledge as dependent on linked digital artifacts, not data alone.
    + Highlights software versions, parameters, execution sequences, and resources as part of reproducibility records.
    • It presents a conceptual model, rather than specifying a particular metadata standard or operational system.

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
