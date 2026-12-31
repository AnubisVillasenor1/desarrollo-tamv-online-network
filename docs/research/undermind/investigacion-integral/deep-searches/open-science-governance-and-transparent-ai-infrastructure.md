<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Open Science governance and transparent AI infrastructure
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 2c4f89e9ca40d0b17d606f50020b14c0de43127fbfa48f586dbebff484d2eec2
-->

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
  Relevant References (showing 1-20 of 248):
    [Bil15] r=1.546 - Principles for Open Scholarly Infrastructures-v1 (2015)
    Figshare, pp. 1-5
    By G. Bilder, Jennifer Lin, C. Neylon - 44 citations - 3.7 cit./yr
    Full text X
    Abstract-only summary: This paper argues that infrastructure holding data about the research process should receive the same care as research data and be governed in the scholarly community’s interests.
    + Its emphasis on community control and dependence on privately held scholarly data is relevant to evaluating the governance and long-term stewardship of open-science platforms.
    [Fec21] r=1.489 - Making a Research Infrastructure: Conditions and Strategies to Transform a Service into an Infrastructure (2021)
    Science and Public Policy
    By Benedikt Fecher, ..., and Philip Nebe - 24 citations - 4.2 cit./yr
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
    By M. Wilkinson, ..., and B. Mons - 18948 citations - 1755 cit./yr
    Full text ✓
    Full text summary: This paper introduces the FAIR principles as general guidance for making research data, software, workflows, and related objects easier for people and machines to find, access, combine, and reuse.
    + Offers concrete criteria—persistent identifiers, metadata, licenses, provenance, and interoperable formats—for assessing open-science infrastructure claims.
    • FAIR is implementation-neutral and incremental; the paper presents examples, not a certification framework or comparative evaluation.
    − FAIR principles do not establish data quality, security, or production reliability, so they cannot validate TAMV’s implementation or integrations.
    [Bar22] r=1.377 - Introducing the FAIR Principles for research software (2022)
    Scientific Data
    By M. Barker, ..., and Tom Honeyman - 560 citations - 133 cit./yr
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
    By S. Carroll, ..., and M. Hudson - 1511 citations - 246 cit./yr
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
    By Deekshitha, ..., and Slinger Jansen - 2 citations - 2.4 cit./yr
    Full text X
    Abstract-only summary: This paper presents RSMM, a maturity model for assessing and improving research software project management across organisational practices.
    + Its four focus areas include community engagement and software adoptability, relevant to evaluating community-led research infrastructure.
    + The model was developed from a literature review and expert interviews, then applied in two case studies.
    • Its focus is organisational maturity and project practices, rather than technical verification of code, integrations, or cryptographic audit systems.
    [Lin20] r=1.337 - The TRUST Principles for digital repositories (2020)
    Scientific Data
    By Dawei Lin, ..., and J. Westbrook - 368 citations - 55 cit./yr
    Full text ✓
    Full text summary: This paper presents TRUST, a framework for assessing digital repositories through transparency, responsibility, user focus, sustainability, and technology.
    + It offers a transferable checklist for assessing governance, preservation, community needs, continuity, and technical practice in open-science infrastructure.
    + It emphasizes checking operational evidence and, where appropriate, independent certification rather than treating stated principles or architecture as proof of trustworthiness.
    • Cryptographic integrity mechanisms may support trust, but the framework treats them as only one part of organizational and technical responsibility.
    − This consensus commentary does not empirically evaluate a repository or certify that applying TRUST guarantees reliability.
    [Rot24] r=1.332 - Securing Federated Platforms (2024)
    Journal of Online Trust and Safety
    By Yoel Roth, Samantha Lai - 7 citations - 2.5 cit./yr
    Full text ✓
    Full text summary: This paper compares trust-and-safety capabilities across centralized and federated social platforms and uses interviews with platform practitioners to identify governance barriers and propose shared responses.
    + Its findings offer concrete considerations for a proposed federation: cross-instance reporting and threat sharing, transparent governance, open-source tools, and sustained safety-work funding.
    + It cautions that shared threat data and moderation tools need privacy safeguards, accountability, and recourse because they can be inaccurate, weaponized, or evaded.
    • The capability comparison is a documented snapshot, supported by qualitative interviews; it does not independently test moderation outcomes or audit code.
    − It studies social-platform safety, not open-science infrastructure, cryptographic provenance, or research-software sustainability, and does not validate TAMV or its integrations.
    [Geb18b] r=1.326 - Datasheets for datasets (2018)
    Communications of the ACM, pp. 86 - 92
    By T. Gebru, ..., and K. Crawford - 4548 citations - 518 cit./yr
    Full text ✓
    Full text summary: This paper proposes a lifecycle-based question framework for documenting datasets so creators can communicate how data was collected, processed, intended to be used, and maintained.
    + Its emphasis on recording maintenance, versioning, licensing, risks, and unknowns offers a practical model for transparent infrastructure documentation.
    • The expected gains in transparency and reproducibility are proposed benefits, not effects established by a controlled evaluation.
    − It addresses dataset documentation, not software quality, governance effectiveness, cryptographic integrity, or production readiness.
    [Raj20] r=1.321 - Closing the AI accountability gap: defining an end-to-end framework for internal algorithmic auditing (2020)
    Proceedings of the 2020 Conference on Fairness, Accountability, and Transparency
    By I. Raji, ..., and Parker Barnes - 2127 citations - 304 cit./yr
    Full text ✓
    Full text summary: This paper proposes SMACTR, a documented end-to-end process for internally auditing AI development, from scoping impacts and gathering evidence through risk testing and mitigation decisions.
    + It offers a practical model for turning governance principles into named responsibilities, reviewable evidence, tests, and remediation records.
    + Its audit artifacts support traceability of decisions, but are framed as process evidence rather than proof of safety or fairness.
    • The framework emphasizes that technical reliability and fairness are distinct, and that risk tests require social context and affected-community input.
    − SMACTR is proposed rather than empirically validated; internal audits can lack independence and cannot replace external scrutiny or regulation.
    − It does not assess open-science infrastructure or prescribe cryptographic provenance; recording evidence in a ledger alone would not validate it.
    [Mit18] r=1.315 - Model Cards for Model Reporting (2018)
    Proceedings of the Conference on Fairness, Accountability, and Transparency
    By Margaret Mitchell, ..., and T. Gebru - 4061 citations - 493 cit./yr
    Full text ✓
    Full text summary: This paper proposes concise, version-specific model cards that document a machine-learning model’s intended uses, evaluation evidence, limitations, and risks so users can judge its suitability.
    + Its emphasis on stating intended scope, version, evaluation methods, and evidence limits can inform transparent reporting of TAMV’s AI-related claims.
    • For broader infrastructure, the framework would need adaptation; it addresses trained ML models, not software features, governance checks, or cryptographic receipts.
    • It stresses that documentation is not independent validation: cards can be incomplete or misleading, and should complement audits and testing.
    [Sch26g] r=1.309 - Application of Technology Readiness Level to Research Software (2026)
    Proceedings of the 2026 1st International Workshop on Software Engineering and Research Software
    By T. Schlauch, Carina Haupt - 1 citations - 1.4 cit./yr
    Full text X
    Abstract-only summary: This paper proposes a context-aware way to assign Technology Readiness Levels to research software, addressing cases where one software project may have multiple maturity levels under different definitions.
    + Its approach is relevant to describing software maturity without treating a whole project as having one undifferentiated readiness level.
    • It proposes a maturity-assessment method; it does not assess TAMV or provide evidence about the performance of any specific platform.
    [Bir24] r=1.309 - AI auditing: The Broken Bus on the Road to AI Accountability (2024)
    2024 IEEE Conference on Secure and Trustworthy Machine Learning (SaTML), pp. 612-643
    By Abeba Birhane, ..., and I. Raji - 145 citations - 49 cit./yr
    Full text ✓
    Full text summary: This paper surveys AI auditing across academic, civil-society, journalistic, regulatory, and commercial settings, and examines which practices help assessments lead to accountability.
    + Its framework links audit scope, evidence, independence, stakeholder involvement, communication, and follow-up to whether findings prompt action.
    + It cautions that identifying system harms is not itself accountability; stronger cases document advocacy, institutional response, or system change.
    • The authors review 341 academic studies from selected venues plus sampled non-academic audits, rather than conducting an exhaustive census.
    − It offers no method for validating software integrations or production readiness; its guidance concerns the credibility and consequences of assessments.
    [Tri21] r=1.304 - A large-scale study on research code quality and execution (2021)
    Scientific Data
    By A. Trišović, ..., and M. Crosas - 170 citations - 29 cit./yr
    Full text ✓
    Full text summary: This paper measures how often R code in 2,109 Harvard Dataverse replication packages runs in clean Docker environments, tests limited automatic fixes, and proposes code-sharing practices.
    + Its large-scale execution tests show that deposited code often fails or times out, making clean-environment testing a useful evidence step beyond repository presence.
    + It explicitly distinguishes successful execution from reproducing reported results, supporting careful separation of implementation, testing, and validated outcomes.
    + Recommendations include recording dependencies, using relative paths, documenting run order, and testing code in a clean environment.
    − Evidence is limited to R replication packages in one repository; its failure rates do not directly predict outcomes for TAMV’s TypeScript application or integrations.
    [Rom26b] r=1.298 - Open source technology readiness level assessment and application to the case study of distributed recycling for additive manufacturing (2026)
    Technological Forecasting and Social Change
    By Alessia Romani, ..., and Joshua M. Pearce
    Full text X
    Abstract-only summary: This paper introduces a nine-level framework for assessing how openly a technology’s design and production processes can be accessed, replicated, reused, and adapted, and applies it to distributed recycling and 3D-printing technologies.
    + Offers a structured way to assess openness maturity, complementing broader readiness tools for evaluating adoption.
    + Its real-world ecosystem assessment identifies openness gaps, risks, and opportunities, providing a transferable model for infrastructure reviews.
    • The case study concerns hardware and recycling, not digital platforms; the framework assesses openness rather than production-validated software integrations.
    [Cos22g] r=1.298 - Who Audits the Auditors? Recommendations from a field scan of the algorithmic auditing ecosystem (2022)
    Proceedings of the 2022 ACM Conference on Fairness, Accountability, and Transparency
    By Sasha Costanza-Chock, ..., and J. Buolamwini - 268 citations - 59 cit./yr
    Full text ✓
    Full text summary: This paper surveys algorithmic-auditing practitioners and organizations, documenting gaps in audit practice and recommending stronger standards, disclosure, harm reporting, and affected-community participation.
    + Its findings support distinguishing governance plans or audit claims from independently examined methods, disclosed evidence, and demonstrated follow-through.
    + It offers concrete criteria for describing responsible AI oversight, including auditor independence, stakeholder involvement, and response to identified harms.
    • It is an ecosystem field scan, not an evaluation of digital infrastructure, open-science systems, or any specific project.
    − Its non-representative, largely US-centered sample offers limited evidence about Latin American or community-led initiatives.
    [Oje26] r=1.292 - Audit Trails for Accountability in Large Language Models (2026)
    ArXiv
    By Victor Ojewale, H. Suresh, S. Venkatasubramanian - 24 citations - 26 cit./yr
    Full text ✓
    Full text summary: This paper proposes a lifecycle framework and reference architecture for linking LLM development and deployment records with governance decisions, and presents a limited Python proof of concept for tamper-evident audit logs.
    + Its distinction between technical provenance and recorded approvals offers a useful model for describing what governance-aware audit trails could support.
    • The implementation demonstrates a hash-chained JSON ledger and basic integrations, but is a feasibility prototype rather than a complete platform.
    − Hashing can reveal edits to logged entries, but cannot prove that records are complete, truthful, correctly attributed, or evidence of real-world accountability.
    − It reports no independent security review, systematic user study, or production validation, so it does not establish effectiveness at scale.

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
