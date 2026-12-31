<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/federacion/Open-source security assessment and verifiable software provenance
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 6cbdb5dcf2b808fd014275bd9a6b630ce63ff44bb111820a5253b797665c4635
-->

/investigacion-integral/federacion/Open-source security assessment and verifiable software provenance (status: completed, finished: 2026-11-26)
  Research goal:
  ```
  Review standards, peer-reviewed research, and official documentation for software supply-chain security, signed build provenance, artifact verification, SBOMs, repository security posture, open-source assessment programs, verifiable credentials and independent security audits. Derive a safe staged path for TAMV Online Network and its TPVA proof receipt system. Explicitly separate automated scoring, self-attestation, cryptographic integrity, provenance, security audit, and third-party certification. Cite authoritative sources and note limitations.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Treat TAMV Online Network’s TPVA receipts as an evidence pipeline, not a single security score: repository metrics, self-declared claims, cryptographic integrity, build provenance, independent audit, and certification answer different questions [Zah22, Tor19, Abe25].
  
  OpenSSF Scorecard-style automation is useful for triage, but measures observable repository practices rather than software safety; empirical prediction of vulnerability counts is weak [Zah22d]. Self-attestation records what a project declares. A valid signature or verifiable credential authenticates the issuer and data, not the truth of the claim; truth requires explicit verifier criteria [Abe25].
  
  A safe staged path is:
  - Publish a versioned, scoped assessment with evidence links; label automated findings and self-attestations separately.
  - Bind each receipt to the precise artifact/revision digest, issuer, timestamp, method and policy version; support independent signature and transparency-log verification [New22].
  - Add build provenance linking source, build steps and output; require consumer-side policy checks rather than treating provenance as proof that code is benign [Tor19, Has23b].
  - Generate and validate SBOMs as inventory inputs, not completeness guarantees: tools can omit or inconsistently identify dependencies [Yu24].
  - Commission a scoped, independent security audit; reserve “certified” for a named third party, defined criteria, scope and validity period [Mil22].
  
  Keep the distinctions visible in the receipt schema and UI. Scores are screening signals; signatures protect integrity; provenance explains production; audits evaluate bounded properties; certification is an external conformity decision. None alone guarantees absence of vulnerabilities or future compromise.
  ```
  Relevant References (showing 1-20 of 255):
    [Tor19] r=1.500 - in-toto: Providing farm-to-table guarantees for bits and bytes (2019)
    USENIX Security Symposium, pp. 1393-1410
    By Santiago Torres-Arias, ..., and Justin Cappos - 284 citations - 36 cit./yr
    Full text X
    [New22] r=1.470 - Sigstore: Software Signing for Everybody (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Zachary Newman, J. Meyers, Santiago Torres-Arias - 173 citations - 42 cit./yr
    Full text ✓
    [Zah22d] r=1.400 - Do Software Security Practices Yield Fewer Vulnerabilities? (2022)
    2023 IEEE/ACM 45th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP), pp. 292-303
    By Nusrat Zahan, ..., and Laurie A. Williams - 34 citations - 8.1 cit./yr
    Full text ✓
    [Zah22] r=1.360 - OpenSSF Scorecard: On the Path Toward Ecosystem-Wide Automated Security Metrics (2022)
    IEEE Security & Privacy, pp. 76-88
    By Nusrat Zahan, ..., and Laurie A. Williams - 46 citations - 10 cit./yr
    Full text ✓
    [Yu24d] r=1.270 - On the Correctness of Metadata-Based SBOM Generation: A Differential Analysis Approach (2024)
    2024 54th Annual IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), pp. 29-36
    By Sheng Yu, ..., and Heng Yin - 51 citations - 20 cit./yr
    Full text ✓
    [Abe25] r=1.270 - A Conceptual Model for Claim Validation Based on Cryptographically Signed Data (2025)
    IEEE Access, pp. 2723-2735
    By Ryosuke Abe, Shigeya Suzuki, Osamu Nakamura - 3 citations - 1.6 cit./yr
    Full text ✓
    [Zah25] r=1.180 - Assumptions to Evidence: Evaluating Security Practices Adoption and Their Impact on Outcomes in the npm Ecosystem (2025)
    Unknown Journal
    By Nusrat Zahan, Imranur Rahman, Laurie Williams - 1 citations - 0.6 cit./yr
    Full text ✓
    [Jon26b] r=1.150 - DevSecTrust: Standardising How We Measure Software Development Security (2026)
    Future Internet
    By Lachlan Jones, B. Turnbull, N. Moustafa
    Full text ✓
    [Wan26i] r=1.150 - A Large Scale Empirical Analysis on the Adherence Gap between Standards and Tools in SBOM (2026)
    ACM Transactions on Software Engineering and Methodology, pp. 1 - 37
    By Cheng-Jie Wang, ..., and Chen Zhao - 14 citations - 14 cit./yr
    Full text ✓
    [Sou26] r=1.120 - Assessing the Incremental Predictive Value of OpenSSF Scorecard Checks for Future Reviewed Advisories: A Temporal Study of npm-Linked GitHub Repositories (2026)
    IEEE Access, pp. 168352-168364
    By Eiad Abdulhadi Soufan
    Full text ✓
    [Has23b] r=1.110 - Macaron: A Logic-based Framework for Software Supply Chain Security Assurance (2023)
    Proceedings of the 2023 Workshop on Software Supply Chain Offensive Research and Ecosystem Defenses
    By Behnaz Hassanshahi, ..., and Padmanabhan Krishnan - 20 citations - 6.5 cit./yr
    Full text ✓
    [Sta23b] r=1.100 - BOMs Away! Inside the Minds of Stakeholders: A Comprehensive Study of Bills of Materials for Software Systems (2023)
    2024 IEEE/ACM 46th International Conference on Software Engineering (ICSE), pp. 517-529
    By Trevor Stalnaker, ..., and D. Poshyvanyk - 106 citations - 32 cit./yr
    Full text ✓
    [Mil22] r=1.100 - The AssureMOSS security certification scheme (2022)
    Proceedings of the 17th International Conference on Availability, Reliability and Security
    By Ákos Milánkovich, Gergely Eberhardt, Dávid Lukács - 2 citations - 0.5 cit./yr
    Full text X
    [Lam21] r=1.090 - Reproducible Builds: Increasing the Integrity of Software Supply Chains (2021)
    IEEE Software, pp. 62-70
    By Chris Lamb, S. Zacchiroli - 162 citations - 28 cit./yr
    Full text ✓
    [Lad22] r=1.080 - SoK: Taxonomy of Attacks on Open-Source Software Supply Chains (2022)
    2023 IEEE Symposium on Security and Privacy (SP), pp. 1509-1526
    By Piergiorgio Ladisa, ..., and O. Barais - 410 citations - 87 cit./yr
    Full text ✓
    [Tam24] r=1.080 - Analyzing Challenges in Deployment of the SLSA Framework for Software Supply Chain Security (2024)
    Unknown Journal
    By Mahzabin Tamanna, ..., and Laurie Williams - 10 citations - 4.3 cit./yr
    Full text ✓
    [Sch24c] r=1.060 - Signing in Four Public Software Package Registries: Quantity, Quality, and Influencing Factors (2024)
    2024 IEEE Symposium on Security and Privacy (SP), pp. 1160-1178
    By Taylor R. Schorlemmer, ..., and James C. Davis - 23 citations - 7.9 cit./yr
    Full text ✓
    [Ish24] r=1.050 - SoK: A Defense-Oriented Evaluation of Software Supply Chain Security (2024)
    2026 IEEE 11th European Symposium on Security and Privacy (EuroS&P), pp. 836-859
    By Eman Abu Ishgair, ..., and Santiago Torres-Arias - 12 citations - 4.6 cit./yr
    Full text ✓
    [Kal16] r=1.050 - Certification of Open Source Software - A Scoping Review (2016)
    International Conference on Open Source Systems, pp. 111-122
    By E. Kalliamvakou, J. Weber, Alessia Knauss - 3 citations - 0.3 cit./yr
    Full text ✓
    [Mul20] r=1.040 - Framing Software Component Transparency: Establishing a Common Software Bill of Material (SBOM) (2020)
    Unknown Journal
    By Ntia Multistakeholder - 29 citations - 4.2 cit./yr
    Full text X

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
