<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/TAMV Verifiable Governance and Reproducible Digital Twins
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 57c40b68d5967d1b77314bc2c7e8eeb788a5f84cb1dd4e7c8e14e1b226c635a6
-->

/investigacion-integral/investigacion-abierta/TAMV Verifiable Governance and Reproducible Digital Twins (status: completed, finished: 2026-12-04)
  Research goal:
  ```
  Survey the research literature and standards for operationalizing an evidence-verifiable digital knowledge ecosystem: event sourcing and append-only audit logs; cryptographic provenance, signed statements, Merkle inclusion proofs and transparency logs; W3C DID and Verifiable Credentials; access control and privacy-preserving data sharing; federated and multi-tenant governance; policy-as-code and fail-closed decision systems; software supply-chain security; testing of distributed systems and recovery under network partitions; digital twin credibility, calibration, verification, validation, uncertainty quantification, model drift and simulation reproducibility; responsible AI, human oversight, risk management and incident response. Compare established standards and practical deployments, explain tradeoffs and failure modes, and derive a phased architecture with tests and acceptance criteria suitable for a public research platform such as TAMV. Do not endorse cryptography as proof that the underlying claims are true; separate integrity, authenticity, provenance, validity and scientific reproducibility.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  TAMV should treat cryptography as evidence about records and signers—not proof that scientific claims are true: claim validity depends on explicit verifier criteria, while twin credibility requires use-specific verification, validation and uncertainty quantification [Abe25, Roy11, Van25].
  
  A practical design composes established mechanisms rather than seeking a single “trust” technology:
  - Make versioned, append-only events the operational history; express lineage with W3C PROV and package datasets, code, environment and run metadata in RO-Crate [Bel13b, Leb13, Soi21].
  - Sign statements and artifacts, then batch commitments into transparency logs with independently checkable inclusion and consistency proofs. Certificate Transparency and Sigstore demonstrate deployable patterns; neither validates logged content [Lau19, New22, Tor19]. DIDs/VCs can convey issuer and subject claims, but verifiers still need acceptance and validation policies [Maz24b, Abe25].
  - Keep sensitive data local where feasible; combine federation with purpose-bound, tenant-isolated authorization and default-deny policy enforcement [Ruj24, Bey25, Cut24].
  
  A phased rollout should first establish event schemas, deterministic replay and provenance; next add signatures, external log witnesses and offline proof verification; then federated access controls and privacy safeguards; finally gate twin outputs on documented calibration, V&V/UQ, drift monitoring and reproducible run artifacts [Kap20, Mer24b]. Acceptance tests should include tamper/replay rejection, independent proof verification, tenant-isolation checks, deny-on-policy-service failure, deterministic replay, and partition/crash recovery with no silent loss or duplicate effects [Alq18, Gul24].
  ```
  Relevant References (showing 1-20 of 271):
    [Abe25] r=1.304 - A Conceptual Model for Claim Validation Based on Cryptographically Signed Data (2025)
    IEEE Access, pp. 2723-2735
    By Ryosuke Abe, Shigeya Suzuki, Osamu Nakamura - 3 citations - 1.6 cit./yr
    Full text ✓
    Full text summary: This paper proposes a conceptual model for validating signed claims against evidence and a recipient’s policy, either directly or through a trusted certifier.
    + Separates signature verification from claim validity, drawing on ISO 9000 and W3C Verifiable Credentials definitions.
    + Makes evidence requirements, validator criteria, and trust in certifiers explicit.
    • Illustrates the model with data provenance, transaction history, and medical-record access scenarios.
    − The model is conceptual; it provides no implementation, concrete validation logic, or empirical tests.
    [Son24d] r=1.281 - Policy-as-Code and Fine-Grained Data Access Governance in Multi-Tenant Financial Platforms (2024)
    Journal of Emerging Intelligence and Engineering Technologies
    By Olabode Michael Soneye, ..., and I. Okwesa
    Full text ✓
    Full text summary: This paper compares five authorization enforcement models for regulated multi-tenant platforms and proposes a layered architecture with tenant isolation, versioned policies, and audit evidence.
    + It offers practical policy-as-code guidance on access control, tenant isolation, privacy controls, failure modes, and trade-offs among latency, consistency, availability, and blast radius.
    + Its verification regime includes policy tests, semantic diffs, invariant checks, staged rollout, and cross-layer adversarial tests; it also suggests a phased adoption order.
    • It discusses signed policy bundles and tamper-evident decision logs as integrity and audit mechanisms, not as proof that underlying claims are true.
    − This is a literature synthesis and conceptual proposal, not an empirical deployment or benchmark; its propositions remain untested.
    − It gives little coverage of event sourcing, DID/Verifiable Credentials, transparency logs or Merkle proofs, digital-twin assurance, and scientific reproducibility.
    [Suz26] r=1.264 - A Verifier-Centric Conceptual Model for Digital Credential Ecosystems: Decomposing Verification Into Establishment, Acceptance, and Materials Acquisition (2026)
    IEEE Access, pp. 146300-146323
    By Shigeya Suzuki, Ryosuke Abe
    Full text ✓
    Full text summary: This paper proposes a verifier-centered framework that separates credential signature checks, claim interpretation, acceptance decisions, and the governance and delivery of supporting materials.
    + It explicitly distinguishes cryptographic integrity and signer attribution from the meaning or truth of claims and from a verifier’s acceptance decision.
    + It compares W3C DID/VC, Open Badges, and European credential stacks, highlighting governance, interoperability, privacy, and offline-verification tradeoffs.
    + Its framework makes trust assumptions and the placement of verification work explicit, offering useful questions for a credential architecture.
    • The analysis is conceptual and based on public specifications; it does not evaluate implementation performance or test deployments.
    − It does not address event-sourced audit logs, Merkle transparency proofs, distributed-system recovery testing, digital twins, or responsible-AI operations.
    [Cut24] r=1.248 - Cedar: A New Language for Expressive, Fast, Safe, and Analyzable Authorization (2024)
    Proceedings of the ACM on Programming Languages, pp. 670 - 697
    By Joseph W. Cutler, ..., and Andrew M. Wells - 133 citations - 47 cit./yr
    Full text ✓
    [Tor19] r=1.225 - in-toto: Providing farm-to-table guarantees for bits and bytes (2019)
    USENIX Security Symposium, pp. 1393-1410
    By Santiago Torres-Arias, ..., and Justin Cappos - 284 citations - 36 cit./yr
    Full text X
    [New22] r=1.208 - Sigstore: Software Signing for Everybody (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Zachary Newman, J. Meyers, Santiago Torres-Arias - 173 citations - 42 cit./yr
    Full text ✓
    [Bla23b] r=1.191 - Nowhere to Hide: Using Transparency Logs to Secure Your Supply Chain (2023)
    Proceedings of the 2024 Workshop on Software Supply Chain Offensive Research and Ecosystem Defenses
    By Hayden Blauzvern - 3 citations - 1.0 cit./yr
    Full text ✓
    [Bir26] r=1.169 - An Architecture for Trustworthy and Transparent Digital Supply Chains (2026)
    Unknown Journal
    By H. Birkholz, ..., and S. Lasker - 33 citations - 57 cit./yr
    Full text ✓
    [Fer22] r=1.152 - Policy Transparency: Authorization Logic Meets General Transparency to Prove Software Supply Chain Integrity (2022)
    Proceedings of the 2022 ACM Workshop on Software Supply Chain Offensive Research and Ecosystem Defenses
    By Andrew Ferraiuolo, ..., and B. Laurie - 18 citations - 4.4 cit./yr
    Full text ✓
    [Kap20] r=1.135 - A probabilistic graphical model foundation for enabling predictive digital twins at scale (2020)
    Nature Computational Science, pp. 337 - 347
    By Michael G. Kapteyn, J. Pretorius, K. Willcox - 424 citations - 70 cit./yr
    Full text ✓
    [Abe26] r=1.124 - Auditable Certificate Issuance with Zero-Knowledge Proof of Claim Validation (2026)
    2026 IEEE 50th Annual Computers, Software, and Applications Conference (COMPSAC), pp. 2041-2046
    By Ryosuke Abe, Rintaro Inagaki, Shigeya Suzuki - 1 citations - 2.0 cit./yr
    Full text X
    [Maz24b] r=1.112 - A Survey on Decentralized Identifiers and Verifiable Credentials (2024)
    IEEE Communications Surveys & Tutorials, pp. 3641-3671
    By Carlo Mazzocca, ..., and M. Conti - 165 citations - 57 cit./yr
    Full text ✓
    [Gaw26] r=1.101 - From Sealed to Anchored: What a Consortium Ledger Adds to HMAC-Sealed IoT Audit Logs in Ambient Assisted Living (2026)
    Applied Sciences
    By Kunal Gawande, Vladimir Stantchev - 1 citations - 2.0 cit./yr
    Full text ✓
    [Nis23] r=1.096 - Artificial Intelligence Risk Management Framework (AI RMF 1.0) (2023)
    Unknown Journal
    By AI Nist, Secretary Gina M. Raimondo, Laurie Locascio - 2335 citations - 596 cit./yr
    Full text X
    [Mor26c] r=1.090 - AI Governance Control Stack for Operational Stability: Achieving Hardened Governance in AI Systems (2026)
    ArXiv
    By H. Morgan - 2 citations - 2.5 cit./yr
    Full text ✓
    [Kin26] r=1.084 - Replication Certification at Publication: Checkable by Anyone, Anywhere, in Seconds, Forever (2026)
    Unknown Journal
    By Gary King, Yi-Qing Xu, L. Yang
    Full text ✓
    [Soi21] r=1.079 - Packaging research artefacts with RO-Crate (2021)
    ArXiv
    By Stian Soiland-Reyes, ..., and C. Goble - 317 citations - 59 cit./yr
    Full text ✓
    [Til26] r=1.073 - Making AI-Assisted Claims Independently Challengeable: Publication Authority and a Protocol for Falsifiable Publication Records (2026)
    ArXiv
    By Torsten Tiltack, ..., and Fang Chen
    Full text ✓
    [Cro09b] r=1.068 - Efficient Data Structures For Tamper-Evident Logging (2009)
    USENIX Security Symposium, pp. 317-334
    By S. Crosby, D. Wallach - 311 citations - 18 cit./yr
    Full text X
    [Bel13b] r=1.062 - PROV-DM: The PROV Data Model (2013)
    Unknown Journal
    By K. Belhajjame, ..., and C. Tilmes - 928 citations - 67 cit./yr
    Full text X

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
