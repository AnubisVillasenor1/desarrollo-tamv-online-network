---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/Open Science governance and transparent AI infrastructure"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FOpen%20Science%20governance%20and%20transparent%20AI%20infrastructure"
license_status: unknown_unverified
---

# Open Science governance and transparent AI infrastructure

/investigacion-integral/Open Science governance and transparent AI infrastructure (status: completed, finished: 2026-12-15)
  Research goal:
  ```
  Conduct a comprehensive scholarly literature review to inform a public-facing, evidence-calibrated account of an emerging independent Latin American digital infrastructure and open-science initiative called TAMV Online Network. Identify peer-reviewed and authoritative research on open science infrastructure, reproducibility and research software sustainability, responsible/transparent AI governance, community-led digital platforms, cryptographic provenance and verifiable audit trails, and the difference between design claims, implemented code, tested integrations, and production-validated systems. Prioritize sources that help state realistic benefits, limitations, risks, and forecasts for a project whose repository contains a Next.js/TypeScript application, documentation, a proposed seven-federation model, local governance checks, cryptographic receipt/ledger components, and partial integrations. Do not assume the project itself has been externally validated. Produce actionable, evidence-based guidance for a public document for general readers and the global open-science community, with bibliographic identifiers/DOIs and clear caveats. Focus on transferable evidence rather than promotional validation of TAMV.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Open-science infrastructure is increasingly understood not as code or data alone, but as a durable sociotechnical service: its governance, funding, stewardship, and ability to work with other systems matter alongside openness [Fec21, Lin20]. Latin America offers important precedents in collaborative, academy-owned infrastructure, while regional assessments also document fragmentation and uneven metadata—so regional roots are valuable context, not evidence that a new platform is already sustainable or interoperable [Her22, Bat23b]. For TAMV Online Network, the central reporting discipline is to distinguish its proposed federation and governance model, code present in a repository, tested integrations, and independently evidenced production operation. Cryptographic receipts may help detect changes to recorded events, but do not alone establish that records are complete, truthful, or operationally reliable [Oje26, Lin20].
  
  ### Regional open-science infrastructure is sociotechnical
  
  Latin America’s open-science landscape includes established collaborative services and publishing infrastructures, including SciELO, Redalyc, AmeliCA, and LA Referencia. These precedents show that non-commercial and regional collaboration can be organized at scale; they do not provide a shortcut around governance, resourcing, metadata quality, or long-term stewardship for a new initiative [Her22, Bec18, Bat23b]. The regional policy review specifically warns that formal open-science policies and assessment reforms have advanced unevenly, and that infrastructure remains fragmented.
  
  A useful distinction is between **making things open** and **making them reliably reusable and governed**. FAIR principles guide findability, access, interoperability, and reuse, but are not a technical specification or proof of quality, security, or successful operation; access can also be controlled where needed [Wil16]. CARE adds collective benefit, authority to control, responsibility, and ethics for Indigenous data governance, reminding infrastructure builders that openness is not an unconditional default and that affected communities’ authority matters [Car20]. CARE is grounded in Indigenous-led work and should not be treated as a substitute for the authority or consent of any community.
  
  The regional record also cautions against treating record counts as evidence of representative coverage. LA Referencia aggregates millions of records, yet the reviewed data showed uneven country and institutional representation and gaps in identifiers and licensing metadata [Bat23b]. For public claims about TAMV, describe interoperability, inclusiveness, and data quality as properties to demonstrate—for example through named standards, coverage audits, and working exchanges—not as automatic consequences of an open or federated design.
  
  ### Federation enables choice but does not ensure accountability
  
  A proposed seven-federation model is best described through its decision rights, not just its topology. A governance framework for online platforms distinguishes local autonomy from authority, cross-level responsibilities, relationships among communities, and the support available to local units [Jha21]. For TAMV, readers would need to know who can set or change rules, admit or exclude participants, resolve disputes, override local decisions, and answer for failures—and how users can appeal or leave.
  
  Federation has real trade-offs. It can enable locally adapted governance and alternatives to a single operator, but it can also fragment responsibility, duplicate work, and leave cross-community harms difficult to address. Research on federated platforms finds that moderation and threat-sharing capabilities can be less developed or scalable, often relying on volunteer effort; shared lists and data introduce risks of error, bias, privacy exposure, and misuse [Rot24]. Federation protocols themselves do not guarantee portability, community ownership, non-commercial operation, or effective moderation [Xav24].
  
  A public account should therefore distinguish:
  
  - **Architectural affordances:** what independent nodes or federations could do.
  - **Governance in practice:** who has exercised those powers, under what published rules, and with what recourse.
  - **Observed outcomes:** evidence about participation, interoperability, dispute handling, moderation, and any harms or failures.
  
  A federation diagram or set of local checks may evidence a design intention; neither alone shows that the arrangement is inclusive, enforceable, or effective.
  
  ### Sustainability and reproducibility require operational evidence
  
  A service becomes infrastructure through relationships with users, organizations, resources, and continuing research practice—not simply by launching software [Fec21]. Repository openness and visible activity are not the same as durable maintenance. In a study of grant-funded scientific software, post-grant online activity was observable for many projects, but the authors explicitly did not equate activity with continued usefulness or adequate maintenance; peer production itself requires review, mentoring, community work, and resources [Coh25]. The CODE roadmap turns these concerns into practical questions about licensing, documentation, executable examples, dependencies, contribution practices, and maintenance limits [Cos26].
  
  Reproducibility also needs to be demonstrated rather than inferred from code availability. In one large study of R replication packages from a single repository, only 25% of files completed successfully in the initial execution attempt; even successful execution was not sufficient to establish reproduction of published results [Tri21]. The rates should not be generalized to TAMV or to other languages, but the study illustrates why a repository, a passing test, and a reproducible deployment are different claims. FAIR4RS similarly offers goals for software identification, versioning, licensing, provenance, dependencies, and reuse—not a certification of reliability or production readiness [Bar22].
  
  For an emerging project, sustainability evidence should include named maintainers and responsibilities, funding or other resource commitments, succession plans, dependency and security maintenance, release/version history, and a stated support horizon. A maturity checklist can help identify gaps, but a score or framework is not independent proof that practices are followed [Dee26].
  
  ### Report maturity claims in distinct evidence stages
  
  The following is a practical reporting ladder, not a formal certification scheme. Each feature should be assigned its own evidence stage; a project should not be described as simply “built” when some components are proposals and others are implemented.
  
  | Evidence stage | What it can support | What it does not establish |
  |---|---|---|
  | **Design or documentation** | A stated architecture, intended behavior, proposed governance, or planned integration. | That corresponding code exists or that the design works. |
  | **Inspectable implementation** | A specified repository version contains the relevant code, configuration, and tests. | That tests are adequate, dependencies are secure, or external services interoperate. |
  | **Integration tested** | A documented test shows named components working together in a specified environment and version. | Reliable behavior under production load, real-world conditions, or untested failure modes. |
  | **Production observed** | Evidence from a live service over a stated period, including operational performance and incident handling. | Independent validation, universal reliability, or fair and beneficial outcomes. |
  | **Independently assessed** | A reviewer with disclosed scope, access, methods, and conflicts has examined specified evidence. | Claims beyond that scope, or assurance where important access or affected-community input was absent. |
  
  This separation follows research-software guidance and evidence on code execution, while AI-audit research emphasizes that access, scope, independence, and reporting shape what an assessment can establish [Bar22, Tri21, Cas24, Bir24].
  
  Applied to the repository described in the search goal, the Next.js/TypeScript application and documentation are evidence of artifacts to inspect, not proof of a functioning public service. The seven-federation model and local governance checks should be labeled as proposed or implemented according to the code and tests available. Each partial integration should be reported separately, with the tested version, environment, test result, and untested conditions. Avoid presenting the presence of a ledger or receipt component as evidence that a complete audit system is operating.
  
  ### Treat AI governance and cryptographic provenance as evidence systems
  
  If TAMV includes or plans AI features, report the specific model or service, version, intended and unsuitable uses, data and evaluation basis, known limitations, and deployment conditions. Model cards and dataset documentation can make these details easier to inspect and can prompt better questions, but their completeness depends on the people and organizations producing them; documentation is not an audit or proof of performance [Mit18, Geb18b, Pus22].
  
  AI accountability requires more than a metric or internal checklist. Audit frameworks connect scoping, stakeholder and system mapping, artifact collection, testing, and reflection to potential mitigation; broader reviews find that evaluation often fails to produce accountability when findings lack affected-community engagement, disclosure, or a route to action [Raj20, Bir24]. Auditors also need access to relevant system context: black-box querying alone can miss failures and limit the ability to trace or remedy them, while greater access is necessary but still not sufficient for a rigorous audit [Cas24]. Public reports should state what was examined, by whom, with what access, which tests were run, what was excluded, and what response followed.
  
  Cryptographic provenance has a narrower but useful role. A hash-linked or signed log can make alteration of recorded entries detectable under its assumptions. It cannot by itself establish that every relevant event was captured, that the entries are accurate, that a recorded policy was correctly executed, or that an outcome was fair [Oje26]. Prototype provenance systems also depend on key management, trusted components, and verified reference values; their test results should not be generalized to other systems or deployments without further evidence [Spo25]. Logs can themselves create privacy and surveillance risks, so retention, access, redaction, and appeal rules belong in the governance design [Oje26].
  
  For a public-facing account, a concise evidence note for each major claim can state: **status** (proposed, implemented, integration-tested, or live); **artifact** (version, commit or release); **test** (method, environment, and result); **scope and exclusions**; **operator and maintenance plan**; and **independent review or community input**, if any. Explicitly label unknowns. This approach communicates real progress without turning architectural ambition, open code, or cryptographic mechanisms into unearned claims of validation.
  ```
  Relevant Papers (showing 1-10 of 248):
    [Bil15] r=1.546 - Principles for Open Scholarly Infrastructures-v1 (2015)
    Figshare, pp. 1-5
    By G. Bilder, Jennifer Lin, C. Neylon - 45 citations - 3.8 cit./yr
    Full text X
    Abstract-only summary: This paper argues that infrastructure holding data about the research process should receive the same care as research data and be governed in the scholarly community’s interests.
    + Its emphasis on community control and dependence on privately held scholarly data is relevant to evaluating the governance and long-term stewardship of open-science platforms.
    [Fec21] r=1.489 - Making a Research Infrastructure: Conditions and Strategies to Transform a Service into an Infrastructure (2021)
    Science and Public Policy
    By Benedikt Fecher, ..., and Philip Nebe - 24 citations - 4.3 cit./yr
    Full text X
    Abstract-only summary: This paper analyzes 33 commercial and non-commercial research services to identify how digital research services can become embedded, sustainable research infrastructures.
    + Its comparative cases identify practical conditions and strategies relevant to planning durable research infrastructure.
    + It finds publicly financed projects can face disadvantages in implementation resources and marketing, informing realistic sustainability discussions.
    • The cases span research services broadly; the study does not validate any specific open-science platform or technical integration.
    [Bat23b] r=1.433 - Iniciativas y regulaciones multinivel para la Ciencia Abierta: Infraestructuras abiertas y sistemas de evaluación en Iberoamérica (2023)
    Unknown Journal
    By Karina Batthyány, P. Vommaro, L. Rovelli - 1 citations - 0.3 cit./yr
    Full text ✓
    Full text summary: This paper surveys Ibero-American open-science policies and infrastructure, compares five regional journal information systems, and diagnoses repository coverage and metadata quality.
    + It frames durable open infrastructure around community governance, sustainable funding, interoperability, persistent identifiers, and machine-readable content—useful criteria for assessing project claims.
    + Its repository analysis shows how uneven coverage and weak metadata can undermine comparisons and indicators, supporting cautious claims about data quality and auditability.
    • This regional working-paper collection mentions dARK but does not assess blockchain performance (DOI: 10.33960/issn-e.1885-9119.DT91).
    − It does not test software, integrations, cryptographic receipts, or production reliability, so it cannot substantiate implementation claims.
    [Wil16] r=1.405 - The FAIR Guiding Principles for scientific data management and stewardship (2016)
    Scientific Data
    By M. Wilkinson, ..., and B. Mons - 18476 citations - 1718 cit./yr
    Full text ✓
    Full text summary: This paper introduces the FAIR principles as general guidance for making research data, software, workflows, and related objects easier for people and machines to find, access, combine, and reuse.
    + Offers concrete criteria—persistent identifiers, metadata, licenses, provenance, and interoperable formats—for assessing open-science infrastructure claims.
    • FAIR is implementation-neutral and incremental; the paper presents examples, not a certification framework or comparative evaluation.
    − FAIR principles do not establish data quality, security, or production reliability, so they cannot validate TAMV’s implementation or integrations.
    [Bar22] r=1.377 - Introducing the FAIR Principles for research software (2022)
    Scientific Data
    By M. Barker, ..., and Tom Honeyman - 541 citations - 130 cit./yr
    Full text ✓
    Full text summary: This paper presents community-developed FAIR principles for research software, adapting findability, accessibility, interoperability, and reusability guidance to software’s versioning, dependencies, and executable nature.
    + Its practical criteria cover persistent identifiers, versioned releases, metadata, licensing, provenance, dependencies, and interoperable formats—useful for assessing repository-level claims.
    + The paper distinguishes shared aspirations from demonstrated outcomes, supporting careful public language about what software principles can and cannot establish.
    • Examples describe partial or planned adoption; the article reports no measured evidence that FAIR practices improve research outcomes.
    − It does not evaluate TAMV or verify any platform’s code, integrations, security, reproducibility, or production operation.
    [Bei22] r=1.366 - El proyecto de ciencia abierta en un mundo desigual (2022)
    Relaciones Internacionales
    By María Fernanda Beigel - 21 citations - 4.7 cit./yr
    Full text X
    Abstract-only summary: This paper analyzes infrastructure inequalities shaping open science in lower- and middle-income countries, with a focus on Latin America’s collaborative infrastructure and the role of research evaluation in advancing open science without sacrificing sovereignty or social relevance.
    + It directly informs public-facing discussion of how open-science platforms can widen global inequalities or enable extraction of data from less-resourced regions.
    + Its Latin American focus offers regional context on existing collaborative infrastructure and the challenges of moving from open access toward broader open science.
    • It addresses policy, infrastructure, and research evaluation rather than technical implementation, software sustainability, cryptographic provenance, or system validation.
    [Car20] r=1.360 - The CARE Principles for Indigenous Data Governance (2020)
    Data Sci. J., pp. 43
    By S. Carroll, ..., and M. Hudson - 1439 citations - 235 cit./yr
    Full text ✓
    Full text summary: This paper develops the CARE Principles—Collective Benefit, Authority to Control, Responsibility, and Ethics—as a people- and purpose-oriented framework for governing Indigenous data alongside FAIR data practices.
    + It offers concrete guidance for explaining why open access and reuse are not unconditional when data involve Indigenous rights, collective interests, or potential harms.
    + It emphasizes that governance commitments require community authority and operational practices, not merely stated principles.
    • The paper reports early institutional engagement, not evidence that CARE implementation is complete or that its effects have been empirically established.
    − Its focus is Indigenous data governance; it does not assess digital infrastructure, AI systems, cryptographic audit trails, or production readiness.
    [Dee24] r=1.349 - RSMM: A Framework to Assess Maturity of Research Software Project (2024)
    ArXiv
    By Deekshitha, ..., and Slinger Jansen - 4 citations - 1.6 cit./yr
    Full text ✓
    Full text summary: This paper presents RSMM, a maturity-model checklist of 79 practices for assessing and improving research-software project management across sustainability, reproducibility, community engagement, and adoption.
    + Its capabilities offer a transferable checklist for reviewing documentation, governance, security, reproducibility, sustainability, and adoption in an infrastructure project.
    + The paper provides a public dataset (DOI: 10.5281/zenodo.11371911) and illustrative assessments of two research-software projects.
    • The model was refined with 12 experts, but its case studies are illustrative; broader validation was left for future work.
    • RSMM structures assessment questions but does not distinguish design claims, working code, tested integrations, or production validation.
    [Dee26] r=1.343 - RSMM: A focus area maturity model for research software projects (2026)
    Inf. Softw. Technol., pp. 108138
    By Deekshitha, ..., and Slinger Jansen - 2 citations - 2.5 cit./yr
    Full text X
    Abstract-only summary: This paper presents RSMM, a maturity model for assessing and improving research software project management across organisational practices.
    + Its four focus areas include community engagement and software adoptability, relevant to evaluating community-led research infrastructure.
    + The model was developed from a literature review and expert interviews, then applied in two case studies.
    • Its focus is organisational maturity and project practices, rather than technical verification of code, integrations, or cryptographic audit systems.
    [Lin20] r=1.337 - The TRUST Principles for digital repositories (2020)
    Scientific Data
    By Dawei Lin, ..., and J. Westbrook - 357 citations - 54 cit./yr
    Full text ✓
    Full text summary: This paper presents TRUST, a framework for assessing digital repositories through transparency, responsibility, user focus, sustainability, and technology.
    + It offers a transferable checklist for assessing governance, preservation, community needs, continuity, and technical practice in open-science infrastructure.
    + It emphasizes checking operational evidence and, where appropriate, independent certification rather than treating stated principles or architecture as proof of trustworthiness.
    • Cryptographic integrity mechanisms may support trust, but the framework treats them as only one part of organizational and technical responsibility.
    − This consensus commentary does not empirically evaluate a repository or certify that applying TRUST guarantees reliability.


