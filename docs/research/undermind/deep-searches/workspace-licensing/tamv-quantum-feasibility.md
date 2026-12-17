---
source_system: Undermind
source_workspace_id: 5a993225-4386-4dcd-918d-518f6c8ad5e4
source_search_path: "/TAMV quantum feasibility"
source_url: "https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2FTAMV%20quantum%20feasibility"
license_status: unknown_unverified
---

# TAMV quantum feasibility

/TAMV quantum feasibility (status: completed, finished: 2026-11-28)
  Research goal:
  ```
  Evaluate how the supplied TAMV Online Network architecture can be unified into a real, secure, maintainable system, distinguishing currently deployable components from prototypes, research-stage ideas, and unsupported claims. Assess quantum-computing methods and quantum technologies only where they could materially support this architecture; compare them with classical alternatives and avoid assuming quantum advantage. Assess post-quantum cryptography, digital identity and signatures, security orchestration, attack-surface management, audit/provenance, governance and verifiable compliance, privacy-preserving proofs, and cyber-physical safety. Identify architectural incompatibilities, security risks, dependencies, evidence gaps, and a staged implementation path with measurable acceptance tests. Treat counterattack functionality as out of scope; prioritize authorized detection, containment, recovery, and audit. The goal is an evidence-grounded, practical architecture for the supplied TAMV modules, not a claim that conceptual components are already implemented or production-ready.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Quantum feasibility for TAMV is chiefly a cryptographic-migration and systems-integration problem, not a quantum-computing opportunity: standardized post-quantum cryptography (PQC) supports staged migration, while quantum machine learning and optimization have no established operational advantage for intrusion detection or security orchestration [Mal24b, Nat24, Gil26, Abb23]. Because the supplied material contains no TAMV module interfaces, trust boundaries, deployment evidence, or threat model, module-level compatibility and production readiness cannot be certified.
  
  The practical baseline is conventional identity-centric access control, asset and dependency discovery, monitored services, policy-as-code, and human-governed SOAR. Discovery must include cloud and outsourced assets; perimeter scans alone miss material exposure [Gel24]. Automation should assist analysts, not independently authorize high-impact actions: SOAR studies find configuration-dependent benefits and risks to investigation quality [Bri22]. Tamper-evident audit is feasible, but event capture must be protected synchronously to close pre-commit gaps [Pac20b, Gan23]. For long-lived sensitive traffic, prioritize hybrid X25519–ML-KEM key establishment and crypto-agile libraries; PQ signatures, certificates, legacy providers, and constrained devices remain integration bottlenecks [Mal24b, Mek26]. DID/VC selective disclosure and post-quantum privacy credentials require separate interoperability, revocation, and maturity testing [Maz24b, Fla24, Arg24]. QKD and QRNG are niche options, not substitutes for PQC or sound entropy engineering [Aqu25, Bla24b]. CPS response must preserve process safety through independent safety constraints and validated recovery [Car11, Seg23].
  
  A staged path is: (1) inventory assets, owners, data lifetimes, cryptographic dependencies, and external services; (2) pilot hybrid TLS and signature verification on representative gateways, with rollback; (3) deploy policy-gated, approval-controlled response and independently verifiable audit; (4) validate identity/privacy and OT controls in testbeds before production. Gate releases on complete ownership and crypto inventories for all tier-0 assets, zero unapproved response actions in adversarial playbook tests, verified audit completeness/tamper detection, measured latency and rollback success, and zero safety-invariant violations. Treat quantum advantage, end-to-end compliance, and TAMV-wide integration as unproven until measured.
  ```
  Relevant Papers (showing 1-10 of 272):
    [Mek26] r=1.180 - Toward Practical Post-Quantum Cryptography Migration: Lessons from a Central Bank’s Crypto-Agility Experiments (2026)
    Proceedings of the 2026 ACM Conference on Post-Quantum and Quantum-based Security
    By Pontakorn Mekintarangkoon, ..., and Tanakorn Kerdrattikal
    Full text X
    Abstract-only summary: This paper empirically compares direct post-quantum cryptography migration with a centralized cryptography service in a central bank environment.
    + Tests migration from RSA signatures to ML-DSA across modern and legacy enterprise applications.
    + The centralized approach preserved application interfaces while enabling ML-DSA and ML-KEM migration.
    + Identifies deployment dependencies and performance issues involving cryptographic providers, hardware security modules, and execution environments.
    • Legacy applications required source-code changes and additional cryptographic providers for direct signature replacement.
    [Aqu25] r=1.160 - A critical analysis of deployed use cases for quantum key distribution and comparison with post-quantum cryptography (2025)
    Epj Quantum Technology
    By Nick Aquina, ..., and Sebastian R. Verschoor - 49 citations - 26 cit./yr
    Full text ✓
    Full text summary: This paper critically assesses documented fiber-based QKD deployments, their security guarantees and limitations, and compares QKD with post-quantum cryptography and classical alternatives.
    + It finds QKD usually adds little over PQC or pre-shared keys; its clearest potential advantage is OTP-based protection for short links needing long-term confidentiality.
    + It flags relevant design risks: QKD still needs an authenticated channel and may be bypassed by insecure fallback when key generation fails.
    + Its smart-grid analysis emphasizes that cryptography alone cannot prevent network takeover; the threat model must identify the actual attacks to address.
    • The assessment relies on public research and industry reports, and excludes use cases lacking enough technical detail for evaluation.
    − It does not design a unified system or address identity, security orchestration, audit, governance, privacy proofs, or staged acceptance tests.
    [Nwe26] r=1.150 - Compliance-as-Code for AI-Driven Identity Systems: Clause-to-Control Traceability and Machine-Readable Evidence (2026)
    IEEE Access, pp. 28258-28281
    By L. Nweke, P. Yeng - 3 citations - 3.3 cit./yr
    Full text ✓
    Full text summary: This paper prototypes a compliance-as-code pipeline for identity workflows, linking obligations to policy checks and windowed evidence, then exporting OSCAL assessment and remediation packages.
    + Offers relevant patterns for versioned control traceability, fail-closed release provenance, explicit missing-evidence findings, and minimized runtime logs.
    + Uses established tools such as OPA, Conftest, and OSCAL, making the approach a plausible governance module for a larger architecture.
    • Evaluation uses public or synthetic identity workloads and controlled evidence gaps; its modest latency findings apply only to the measured setup.
    − It does not address quantum methods, post-quantum cryptography, security orchestration, attack-surface management, or cyber-physical safety; hashes alone do not protect a compromised evidence store.
    [Mal24b] r=1.140 - From Standards to Systems: A Crypto-Agility Framework for Post-Quantum Cryptography Migration in Enterprise and Internet Infrastructure (2024)
    Cybersecurity Advances
    By Sepideh Malektaji, Carla Mouradian
    Full text ✓
    [Fla24] r=1.130 - On Cryptographic Mechanisms for the Selective Disclosure of Verifiable Credentials (2024)
    ArXiv
    By Andrea Flamini, ..., and S. Ranise - 38 citations - 13 cit./yr
    Full text ✓
    [Gup26] r=1.090 - Hybrid Classical–Post-Quantum Migration Framework for Brownfield SCADA Environments (2026)
    IEEE Access, pp. 72266-72286
    By Ankit Gupta, Shilpi Mittal - 3 citations - 3.3 cit./yr
    Full text ✓
    [Nwa26] r=1.080 - Crypto-Agile migration to Hybrid Post-Quantum Cryptography in Enterprise TLS PKI VPN and Cloud-Native Systems and services (2026)
    Gulf Journal of Computer Sciences
    By Stanley Nwakamma, John Ojukwu, Serif Oyindamola Oyesiji - 2 citations - 4.0 cit./yr
    Full text ✓
    [Bri22] r=1.080 - Testing SOAR Tools in Use (2022)
    Comput. Secur., pp. 103201
    By Robert A. Bridges, ..., and Samantha Erwin - 55 citations - 13 cit./yr
    Full text ✓
    [Maz24b] r=1.070 - A Survey on Decentralized Identifiers and Verifiable Credentials (2024)
    IEEE Communications Surveys & Tutorials, pp. 3641-3671
    By Carlo Mazzocca, ..., and M. Conti - 159 citations - 55 cit./yr
    Full text ✓
    [Bal26b] r=1.060 - Operationalising Post Quantum TLS Automated Configuration Profiling and Hybrid PQC Deployment in Financial Infrastructure (2026)
    ArXiv
    By Harish Balaji, ..., and Anupam Chattopadhyay - 4 citations - 6.9 cit./yr
    Full text ✓


