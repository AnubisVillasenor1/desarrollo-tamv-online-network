---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/federacion/Open-source security assessment and verifiable software provenance"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FOpen-source%20security%20assessment%20and%20verifiable%20software%20provenance"
license_status: unknown_unverified
---

# Open-source security assessment and verifiable software provenance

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
  Relevant Papers (showing 1-10 of 255):
    [Tor19] r=1.500 - in-toto: Providing farm-to-table guarantees for bits and bytes (2019)
    USENIX Security Symposium, pp. 1393-1410
    By Santiago Torres-Arias, ..., and Justin Cappos - 257 citations - 32 cit./yr
    Full text X
    [New22] r=1.470 - Sigstore: Software Signing for Everybody (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Zachary Newman, J. Meyers, Santiago Torres-Arias - 164 citations - 40 cit./yr
    Full text ✓
    [Zah22d] r=1.400 - Do Software Security Practices Yield Fewer Vulnerabilities? (2022)
    2023 IEEE/ACM 45th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP), pp. 292-303
    By Nusrat Zahan, ..., and Laurie A. Williams - 33 citations - 7.9 cit./yr
    Full text ✓
    [Zah22] r=1.360 - OpenSSF Scorecard: On the Path Toward Ecosystem-Wide Automated Security Metrics (2022)
    IEEE Security & Privacy, pp. 76-88
    By Nusrat Zahan, ..., and Laurie A. Williams - 43 citations - 9.9 cit./yr
    Full text ✓
    [Yu24d] r=1.270 - On the Correctness of Metadata-Based SBOM Generation: A Differential Analysis Approach (2024)
    2024 54th Annual IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), pp. 29-36
    By Sheng Yu, ..., and Heng Yin - 49 citations - 20 cit./yr
    Full text ✓
    [Abe25] r=1.270 - A Conceptual Model for Claim Validation Based on Cryptographically Signed Data (2025)
    IEEE Access, pp. 2723-2735
    By Ryosuke Abe, Shigeya Suzuki, Osamu Nakamura - 2 citations - 1.0 cit./yr
    Full text ✓
    [Zah25] r=1.180 - Assumptions to Evidence: Evaluating Security Practices Adoption and Their Impact on Outcomes in the npm Ecosystem (2025)
    Unknown Journal
    By Nusrat Zahan, Imranur Rahman, Laurie Williams - 1 citations - 0.6 cit./yr
    Full text ✓
    [Jon26b] r=1.150 - DevSecTrust: Standardising How We Measure Software Development Security (2026)
    Future Internet
    By Lachlan Jones, B. Turnbull, N. Moustafa
    Full text X
    [Wan26i] r=1.150 - A Large Scale Empirical Analysis on the Adherence Gap between Standards and Tools in SBOM (2026)
    ACM Transactions on Software Engineering and Methodology, pp. 1 - 37
    By Cheng-Jie Wang, ..., and Chen Zhao - 12 citations - 13 cit./yr
    Full text ✓
    [Sou26] r=1.120 - Assessing the Incremental Predictive Value of OpenSSF Scorecard Checks for Future Reviewed Advisories: A Temporal Study of npm-Linked GitHub Repositories (2026)
    IEEE Access, pp. 168352-168364
    By Eiad Abdulhadi Soufan
    Full text ✓


