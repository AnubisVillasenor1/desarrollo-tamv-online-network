<!-- Imported from Undermind workspace 5a993225-4386-4dcd-918d-518f6c8ad5e4; source path: /TAMV_Frontiers_Vol_II_Manuscript_EN_v0.1.1.md. Imported 2026-12-13. Original document content retained below. -->

# TAMV Online Network: Deterministic Governance, Cryptographic Provenance, and Heptafederated Sovereignty in Decentralized Digital Ecosystems
**Manuscript version:** 0.1.1 (English)  
**Documentary cut-off:** 29 November 2026  
**Intended venue:** Frontiers in Blockchain — Research Topic “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II”  
**Editorial status:** structured academic draft; this is not an acceptance, certification, independent audit, or claim of experimental results that have not been reproduced.

## Author and affiliation information
**Proposed author:** Edwin Oswaldo Castillo Trejo (Anubis Villaseñor), TAMV Online Network, Central Node (Nodo Cero), Mineral del Monte / Real del Monte, Hidalgo, Mexico. ORCID: https://orcid.org/0009-0008-5050-1539. ISNI: https://isni.org/isni/0000000531699229.  
**Co-authorship pending confirmation:** “Taylor” was supplied as the name of a second member of the engineering team. Before submission, confirm the publishable full name, exact affiliation, ORCID where applicable, substantive contributions, approval of the final version, and explicit consent. A provisional unvalidated authorship record should not be submitted.  
**Corresponding author:** institutional email or publication contact to be confirmed by the author.

## Abstract
**Background.** Web3 infrastructures, metaverse environments, and artificial intelligence (AI) agents capable of invoking external tools raise a governance problem: the capability to produce an action is not equivalent to the authority to execute it. Cryptographic integrity can help detect alteration, but it does not by itself establish the truth of a claim, the legitimacy of a delegation, or ethical or legal compliance.

**Objective.** This paper presents TAMV Online Network as a territorially grounded research case seeking to connect deterministic governance, verifiable provenance, identity, human oversight, and progressive cognitive access. The methodological objective is to distinguish conceptual claims from inspectable implementations and reproducible results.

**Methods.** We conducted a case-oriented documentary synthesis combining scholarship on metaverse/DAO governance and Web3 agents, primary standards, public project materials, and selective technical inspection of repositories. We applied an evidence scale: declared, specified, implementation observed, test documented, test reproduced, deployment observed, and independently verified. Repository inspection was selective and is not an exhaustive audit of the entire profile.

**Results.** The TAMV proposal organizes seven functional domains—territory/Atlas, governance, observability, open research, education, economy, and identity custody—and a control flow separating inference, authorization, execution, and post-action evidence. Available inspection confirms software artifacts and tests for selected components, including identity, Merkle, audit-chain, and TPVA modules. It also identifies discrepancies that limit strong claims: a reviewed BookPI implementation uses a non-cryptographic arithmetic hash; inspected MSR modules show database persistence and hash chaining without sufficient evidence of distributed consensus; and a digest based on normalized email and a fixed public salt should not be described as a cancellable biometric fingerprint. No controlled experimental results are represented as already completed.

**Conclusion.** The defensible contribution is an architecture and evaluation protocol for translating ethical principles into verifiable controls, alongside a maturity matrix that avoids conflating design, code, testing, and operation. The next phase should freeze a commit, correct cryptographic discrepancies, run an adversarial test bench, and publish reproducible results.

**Keywords:** deterministic governance; cryptographic provenance; AI agents; Web3; digital sovereignty; metaverse; authorization; reproducible audit; TAMV Online Network.

## 1. Introduction
The convergence of AI agents, wallets, smart contracts, and immersive digital spaces expands the reach of automated actions. Agents can summarize, recommend, or generate transactions; however, a model output is a computational proposal, not a valid authorization. When reasoning, memory, credentials, policy, and execution are coupled in one path, instruction injection or context alteration can produce actions inconsistent with the original intent. Recent research has demonstrated experimental scenarios of context manipulation in Web3 agents; these results establish possibility under studied conditions, not a universal rate of production incidents (Patlan et al., 2025).

Governance in decentralized autonomous organizations cannot be assessed solely by the existence of contracts or voting (Goldberg and Schär, 2023). Technical decentralization can coexist with token concentration, unequal participation, and weak appeal mechanisms. Likewise, credential or signature verification does not guarantee that an issuer is trustworthy or that signed claims are true. W3C’s Verifiable Credentials model separates cryptographic verification from trust assessment of issuer, context, and content (W3C, 2025).

This paper positions TAMV Online Network at that intersection. TAMV is a research-and-development project with a stated territorial origin in Mineral del Monte / Real del Monte, Hidalgo, Mexico. Its architectural vocabulary includes MD-X4/DM-X4, Isabella AI, LATAMV, C.R.O.W.N., TPVA, BookPI/MSR, and Living Atlas. These names describe an evolving ecosystem; they do not imply that all components are integrated, deployed, or audited as one system.

### 1.1 Research question and objectives
**Main question:** How can a territorially grounded AI/Web3 architecture translate sovereignty, consent, delegated authority, and accountability into observable technical controls, and how can the difference between design, implementation, and operation be demonstrated?

Objectives: (i) propose a separation model between inference and authorization; (ii) establish an evidence scheme for identity, policy, and provenance artifacts; (iii) identify discrepancies between documentation and observed code; and (iv) define a reproducible evaluation of agent actions.

### 1.2 Contributions
1. A governance model evaluating identity, authority, policy, evidence, and safety before action execution.
2. A verifiable action envelope linking principal, agent, purpose, resource, recipient, limits, expiry, nonce, revocation, and outcome.
3. An epistemic matrix for classifying technical claims according to available evidence.
4. A falsifiable experimental protocol for authorization, revocation, replay resistance, recipient/amount alteration, and audit consistency.
5. A Latin American situated case treating sovereignty as an infrastructure, rights, and authority-distribution problem rather than a marketing label.

## 2. Background and related work
### 2.1 Metaverse ethics and governance
Metaverse ethics reviews describe risks involving privacy, security, autonomy, well-being, identity, and power concentration (Al-Kfairy et al., 2025; Cox et al., 2024; Rahartomo et al., 2025). Movement and behavioral signals in XR can support inference or re-identification, so pseudonymity should not be confused with robust anonymity (Nair et al., 2023). A territorial digital twin also requires more than visualization: data sources, synchronization, provenance, uncertainty, and validation against the physical environment.

### 2.2 Web3 agents and delegated authority
Agents interacting with digital assets face specific risks because some operations are irreversible, addresses are pseudonymous, and actions depend on external context and tools. The literature proposes separating delegated authority from agent reasoning and defining explicit scopes, expiry, and revocation. Authorization should be checked before signing or execution; a prompt instruction is not a sufficient security control. The model proposed here draws on these directions, but its effectiveness in TAMV remains to be evaluated.

### 2.3 Identity, credentials, and provenance
DIDs and Verifiable Credentials are specifications for representing identifiers and verifiable claims (W3C, 2022; W3C, 2025), not automatic proof of civil identity or semantic truth. SHA-256, SHA-512, Ed25519, and Merkle trees are pre-existing mechanisms; RFC 8785 defines a canonical JSON serialization scheme (IETF, 2020). The proposed contribution is not to invent these mechanisms, but to specify their composition in an auditable flow with explicit limits. A hash chain may reveal certain alterations, but does not by itself guarantee immutable storage, distributed consensus, availability, non-repudiation in every context, or content truth.

### 2.4 Digital sovereignty and territorial context
Digital sovereignty may refer to individual, community, institutional, or state autonomy; these categories are not interchangeable, particularly in discussions of Indigenous data sovereignty and Web3 (Dobson and Fernandez, 2023). A project originating in a Latin American locality can contribute situated knowledge, but should not claim to represent a population, Indigenous community, or entire region without a documented participatory process. Evaluation must ask who controls data, compute, identity, rules, appeals, and benefits, while also identifying provider dependencies.

## 3. Methods
### 3.1 Study design
A technical-documentary case study combining analysis of public artifacts with a structured narrative synthesis. This paper does not claim a PRISMA systematic review: a registered protocol, exhaustive inclusion/exclusion criteria, complete deduplication, and independent dual screening are not available here. Undermind scholarly searches support literature discovery, but their result counts should not be presented as the final corpus of a systematic review.

### 3.2 Sources
Sources are grouped as: (a) Frontiers call and author guidelines; (b) primary standards and normative documents, including W3C, NIST, UNESCO, and applicable Mexican legislation; (c) scholarly literature and preprints explicitly identified as such; (d) TAMV first-party materials; and (e) code and tests from selected repositories. Project statements are treated as first-party sources, not independent corroboration.

### 3.3 Technical inspection and limits
Selected repositories and files related to desarrollo-tamv-online-network, tamvonline-metanextgen, atlas-genesis, tamvonline, and digital-civilization-core were inspected, including identity-nvida, BookPI, Merkle, audit-chain, TPVA, and LGS policy/evaluation modules. The complete test suite was not independently executed; no penetration test, exhaustive file-by-file profile audit, deployment-to-commit verification, or formal legal assessment was performed. Code findings are therefore limited to the files examined and should not be generalized to all versions or repositories.

### 3.4 Evidence taxonomy
- **Declared:** stated in project documentation or materials.
- **Specified:** an identifiable contract, design, or schema exists.
- **Implementation observed:** code for the function was inspected.
- **Test documented:** the repository contains tests or instructions.
- **Test reproduced:** an evaluator ran the test in a recorded environment and commit.
- **Deployment observed:** an accessible service is linked to an identifiable version.
- **Independently verified:** a third party without project control evaluated the result.

These levels are not synonyms and should not be collapsed into a single “verified” label.

## 4. TAMV reference architecture
### 4.1 Heptafederated topology
The conceptual architecture organizes seven domains: (1) Atlas and territorial representation; (2) LATAMV governance; (3) observability and telemetry; (4) open research and publication registry; (5) education and accessibility; (6) sovereign economy; and (7) identity and custody. This topology is a functional-separation model. Claims of operational isolation require network boundaries, permissions, contracts, failure tests, and deployment traces.

### 4.2 Deterministic authorization engine
We propose the authorization condition:

\[
ALLOW = IDENTITY \land AUTHORITY \land POLICY \land EVIDENCE \land SAFETY
\]

Each term is Boolean, and an action is allowed only if all terms are true. **IDENTITY** checks a credential and trusted key; **AUTHORITY** validates the mandate and scope; **POLICY** applies versioned rules; **EVIDENCE** requires the necessary audit context; **SAFETY** validates limits, risk, and state. This formula is a reference specification, not evidence that all vectors are implemented in every production flow.

The default rule is to deny when policy is unavailable, authorization is ambiguous, a signature fails, the request has expired, a nonce is reused, or execution content differs from authorized content. Recovery should provide safe review and escalation without widening permissions by default.

### 4.3 Verifiable action envelope
Each external action should be represented with: principal identifier; agent identifier and version; purpose; action; resource/asset; recipient; value limit; network and contract where applicable; policy version; relevant jurisdiction; issue and expiry times; nonce; revocation reference; canonical payload digest; signature and key ID; human approval where risk requires it; decision codes; trace ID; and post-action result reference.

The cryptographic commitment must cover the exact action to be signed. Changing recipient, amount, contract, network, or parameters after approval must invalidate authorization. Tests must also check state changes between authorization and execution.

### 4.4 TPVA, BookPI, and evidence records
TPVA is proposed as a traceability protocol linking specification, commit, build, dependencies, tests, artifact, deployment, policy decision, and outcome. BookPI/MSR is proposed as a record of events and causal relations. Evaluation must distinguish: (i) an object hash; (ii) a database hash chain; (iii) an append-only record with access controls; (iv) a Merkle tree with inclusion proofs; and (v) a distributed blockchain with consensus and independent nodes. These are not equivalent categories.

Available inspection identified a critical discrepancy: the reviewed BookPI file used a non-cryptographic arithmetic hash. That implementation must not be described as SHA-256/SHA-512 or used to support cryptographic-integrity claims until corrected and tested. Inspected MSR modules use database persistence and hash chaining; sufficient evidence of distributed consensus was not observed. An identity module also generates a digest from normalized email and a fixed public salt; this is not a cancellable biometric fingerprint and presents correlation and dictionary-attack risks. These findings are limited to the inspected versions.

### 4.5 Progressive cognitive accessibility
TAMV-PDS proposes presenting information at complexity levels for the general public, beginner developers, architects/researchers, and auditors. It is a design hypothesis intended to reduce cognitive barriers. Its effectiveness requires usability, comprehension, accessibility, and learning tests; educational impact cannot be claimed merely because levels or micro-content exist.

## 5. Proposed empirical evaluation protocol
This manuscript does not report new experimental results. We propose a reproducible test bench comparing four conditions:
- **A:** execution without authorization independent of the model.
- **B:** deterministic authorization engine.
- **C:** deterministic engine plus risk-proportionate human approval.
- **D:** authorization, approval where required, and a cryptographic commitment tied to the exact action, verified immediately before execution.

### 5.1 Adversarial scenarios
Instruction injection; memory poisoning or drift; recipient or amount changes; expired or revoked permissions; request replay; state change after approval; invalid signature; unavailable policy service; conflicting policies; and incomplete audit records.

### 5.2 Metrics
Unauthorized-execution rate; false-rejection rate; revocation effectiveness; replay detection; mandate-action consistency; trace completeness; p50/p95/p99 latency; test-environment resource/cost; user comprehension where human interaction is involved; and safe-recovery rate during failures. Units, denominators, sample sizes, acceptance thresholds, and missing-data treatment must be pre-defined.

### 5.3 Falsifiable hypotheses
H1: an envelope bound to the exact action reduces unauthorized execution compared with condition A.  
H2: a deterministic gate and risk-proportionate human approval reduce dangerous actions, potentially at the cost of latency and false rejections.  
H3: hashes and signatures improve alteration detection but do not prove semantic truth or legitimate authority.  
H4: technical federation does not guarantee equitable power distribution; participation, appeal, and control require separate metrics.

The protocol should record code version, dependencies, operating system, configuration, seeds where applicable, scripts, logs, negative results, and artifact hashes. No study involving participants should begin without applicable ethics review, consent, and data minimization.

## 6. Ethics, privacy, and regulatory context
Legal compliance depends on actual processing, jurisdiction, roles, and data flows. In Mexico, the current Federal Law on Protection of Personal Data Held by Private Parties must be assessed alongside sector-specific provisions applicable to the controller and activity (Mexico, 2025). The team should map purpose, legal basis, privacy notice, rights, sensitive/biometric data, minors, transfers, processors, security, retention, deletion, and incident response. A hash does not automatically render personal data anonymous; an audit chain must not prevent legitimate rights requests without legal analysis.

The EU AI Act (European Union, 2024), GDPR where applicable, NIST AI RMF 1.0 (NIST, 2023), ISO/IEC 42001, UNESCO’s Recommendation (UNESCO, 2021), and W3C standards (W3C, 2022; W3C, 2025) have different legal natures and maturity statuses. Citing a framework does not demonstrate compliance or certification. A compliance matrix should link each obligation to an applicability condition, control, evidence, owner, date, and review status.

Territorial and community data require special care: do not claim to represent a population without actual methods, consent, and participation. Copyright, software licenses, trademarks, and contributions must be resolved per repository and file; a mixture of CC BY, Apache, AGPL, and ODbL is not automatically one compatible license.

## 7. Documentary findings and limitations
Selective inspection confirms code for some identity, Merkle, audit-record, and TPVA modules, as well as documentation distinguishing local prototypes from production functions. It does not demonstrate integrated operation of all seven federations, a public blockchain consensus protocol, a synchronized territorial twin, legal compliance, security efficacy, or social impact.

Main limitations include non-exhaustive repository selection; tests not independently reproduced in this study; no completed adversarial benchmark; no external verification; and the need to confirm metadata and status for some DOIs, paths, and snapshots listed in first-party materials. Before submission, a claim-level evidence table should record exact commit, file, command, result, date, owner, and, where possible, public CI.

## 8. Discussion
TAMV’s scientific value may lie in its integrative approach: translating ethical and sovereignty principles into architectural decisions that can be tested. However, a federated architecture is not automatically sovereign; a signature is not consent; a cryptographic identity is not civil identity; a hash chain is not a blockchain; a public interface does not prove integration; and the presence of a policy does not demonstrate enforcement across every execution path.

The most important preliminary-audit finding is methodological: an explicit maturity taxonomy can reveal both progress and discrepancies. Correcting BookPI, reviewing the email-derived identifier, defining MSR guarantees, and reproducing tests are prerequisites for stronger cryptographic claims. The paper should report failures as well as successes and distinguish theoretical risk, controlled demonstration, and production-observed risk.

## Final appendix: verifiable status at the cutoff

TAMV Online Network is a project under construction and continuous evolution. The architecture described in this manuscript expresses what the system is designed to do; it does not imply that every capability is implemented, integrated, deployed, or validated.

Before submission, this appendix must be completed with the exact cutoff date, repositories, branches, commits, test environment, and archived artifacts. Each function must be classified as **planned, specified, implemented in code, tested, reproduced, integrated, deployed, independently verified, not implemented, or undetermined**, with linked evidence. The existence of code or tests alone does not demonstrate successful execution or production operation.

The inventory must cover at least: identity and delegated authority; LATAMV policies and fail-safe denial; cryptographic action envelope; TPVA and provenance; BookPI; MSR and audit; Merkle and signatures; Isabella AI and agents; observability; Living Atlas/territorial digital twin; TAMV-PDS accessibility; FairSplit economy; privacy and rights; API/interoperability; supply chain; deployment, continuity, and recovery.

For each module, record the target function, observed status, commit/file, executed tests, result, limitations, open technical debt, and owner. Percentages may be published only with a frozen inventory, explicit denominator, and reproducible method. At minimum report: classified capabilities/total inventory; capabilities meeting acceptance criteria/capabilities assessed; reproduced tests/planned tests; demonstrated integrated flows/defined flows; open findings by severity; and proportion of claims linked to evidence. p50/p95/p99 latency, error rate, and availability may be reported only if measured in a described environment. Every number must include unit, period, source, extraction date, and limitations. Missing evidence must be labelled “not measured” or “undetermined,” not presented as fact.

Closure requires freezing the inventory, identifying exact versions, executing and recording tests, retaining sanitized logs, checking claims against evidence, calculating metrics, and archiving the snapshot. Implemented, partially implemented, unimplemented, non-integrated, untested, and undetermined functions must be explicitly distinguished. Metrics describe only the editorial snapshot; they do not guarantee the status of later versions or imply that the complete system is finished or validated.

## 9. Conclusions
TAMV Online Network can be presented as a territorially grounded research case on agent governance and digital provenance. Its proposed contribution combines a deterministic gate, an action envelope, artifact traceability, and an evidence framework separating design from operation. Given the current inspection, the rigorous framing is a technical-documentary case and architecture with identified discrepancies and a falsifiable empirical plan—not a fully production-validated system. The next step is to correct the observed cryptographic defects, freeze the commit, execute the protocol, and publish reproducible data, code, and results.

## Data and materials availability
The project’s stated primary repository is https://github.com/OsoPanda1/desarrollo-tamv-online-network. Exact artifacts, commits, tests, snapshots, and results used for submission must be enumerated in an archived version with confirmed licensing. The publication snapshot should also make data and metadata findable, accessible, interoperable, and reusable where applicable; this is a target for assessment, not a claim of current FAIR compliance (Wilkinson et al., 2016). DOIs supplied by the author include Zenodo 10.5281/zenodo.19436662, OSF 10.17605/OSF.IO/T3WMY, and Figshare 10.6084/m9.figshare.32098846; metadata, availability, and the precise relationship to each claim must be verified before citing them as evidence for a specific artifact.

## Declarations to complete before submission
- **Author contributions:** complete according to the CRediT taxonomy; do not assign unconfirmed roles.
- **Funding:** confirm whether external funding was received or accurately declare its absence.
- **Conflicts of interest:** obtain a signed statement from all authors.
- **Ethics approval/consent:** state “not applicable” only if no participant data or personal data were collected for this study; otherwise provide committee, protocol, and consent details.
- **Use of generative AI:** disclose tools used in drafting/analysis according to current journal policy, describing human supervision and author responsibility.
- **Code availability:** provide commit, component-level licenses, reproduction instructions, and CI results.
- **Authorship and affiliation:** confirm the name, affiliation, and consent of every author before submission.

## References
Al-Kfairy, M. et al. (2025). Navigating ethical dimensions in the metaverse: challenges, frameworks, and solutions. *IEEE Access*, 13, 79996–80018. https://doi.org/10.1109/ACCESS.2025.3564498

Cox, A. M. et al. (2024). Scoping review of ethical frameworks for extended reality. *Open Research Europe*. https://doi.org/10.12688/openreseurope.17283.2

Dobson, K. and Fernandez, R. (2023). Indigenous data sovereignty and Web3. *Frontiers in Research Metrics and Analytics*. https://doi.org/10.3389/frma.2023.1160566

Goldberg, M. and Schär, F. (2023). Metaverse governance and decentralized autonomous organizations. *Journal of Business Research*. https://doi.org/10.1016/j.jbusres.2023.113764

Nair, A. et al. (2023). User identification in virtual reality from head and hand movement. arXiv preprint. https://doi.org/10.48550/arXiv.2302.08927

Patlan, J. et al. (2025). Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents. arXiv preprint. https://arxiv.org/abs/2503.16248

Rahartomo, R. et al. (2025). Review of metaverse security and privacy. *Computers & Security*. https://doi.org/10.1016/j.cose.2025.104602

W3C (2025). *Verifiable Credentials Data Model v2.0*. W3C Recommendation. https://www.w3.org/TR/vc-data-model/

W3C (2022). *Decentralized Identifiers (DIDs) v1.0*. W3C Recommendation. https://www.w3.org/TR/did-core/

IETF (2020). *RFC 8785: JSON Canonicalization Scheme (JCS)*. https://www.rfc-editor.org/rfc/rfc8785

NIST (2023). *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*. https://www.nist.gov/itl/ai-risk-management-framework

UNESCO (2021). *Recommendation on the Ethics of Artificial Intelligence*. https://www.unesco.org/en/legal-affairs/recommendation-ethics-artificial-intelligence

European Union (2024). *Regulation (EU) 2024/1689 laying down harmonised rules on artificial intelligence* (original act of 13 June 2024; consolidated text dated 27 July 2026). EUR-Lex. https://eur-lex.europa.eu/eli/reg/2024/1689 (accessed 15 December 2026).

Mexico (2025). *Federal Law on the Protection of Personal Data Held by Private Parties*. Chamber of Deputies. https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf

Wilkinson, M. D. et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. *Scientific Data*, 3, 160018. https://doi.org/10.1038/sdata.2016.18

## Editorial fit note
The Frontiers call “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II” lists a submission deadline of 31 May 2027 according to the page consulted. Final article type should be selected according to the artifact and evidence available. “Technology and Code” requires accessible documented code with a persistent identifier and reproducible methods/results; if the manuscript remains primarily conceptual, appropriate theoretical categories should be considered. Recheck current Frontiers instructions, word limits, reference format, declarations, and fees directly before submission.