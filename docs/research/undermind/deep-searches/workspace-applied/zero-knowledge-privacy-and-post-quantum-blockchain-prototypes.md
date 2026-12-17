---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/blockchain-evolution/Zero knowledge, privacy and post-quantum blockchain prototypes"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Fblockchain-evolution%2FZero%20knowledge%2C%20privacy%20and%20post-quantum%20blockchain%20prototypes"
license_status: unknown_unverified
---

# Zero knowledge, privacy and post-quantum blockchain prototypes

/investigacion-integral/blockchain-evolution/Zero knowledge, privacy and post-quantum blockchain prototypes (status: completed, finished: 2026-12-01)
  Research goal:
  ```
  Conduct a comprehensive critical review of the most current blockchain evolution prototypes through 2026 for zero-knowledge proofs and zkVMs, recursive proofs and proof aggregation, privacy-preserving state transitions, verifiable computation, FHE or MPC integration where realistically applicable, threshold cryptography, distributed key management, post-quantum signatures and key exchange, hybrid migration strategies, quantum-risk analysis, and proof systems suitable for cross-system audit receipts. Compare concrete prototypes and papers by security assumptions, trusted setup, prover cost, verification cost, proof size, hardware demands, developer complexity, composability, privacy leakage, and maturity. Separate deployed capabilities from research prototypes and marketing claims. Recommend realistic staged adoption for a system that needs tamper-evident evidence, identity, governance and interoperable operation receipts.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  The credible near-term pattern is not a single “quantum-proof private blockchain,” but a layered evidence system: tamper-evident commitments and finalized receipts, selective zero-knowledge claims, and crypto-agile identity and key management, with confidentiality mechanisms chosen per workload [Bas25c, Aug24b, Oua26].
  
  #### What is practical—and what remains costly
  - SNARKs offer compact proofs and inexpensive verification, but setup assumptions vary; transparent STARKs avoid trusted setup and offer post-quantum security under hash assumptions at the cost of larger proofs. Folding and recursion support incremental computation, yet many implementations still rely on classical curve assumptions [Ben18, Zha25l]. zkVMs reduce circuit authoring burden, not assurance burden: implementation and toolchain vulnerabilities remain material risks [Hoc25, Jia26c]. Distributed proving can reduce single-machine bottlenecks, but raises orchestration and hardware demands [Liu24e].
  - Private state transitions are demonstrated by ZEXE and auditable-transfer prototypes, but leakage through metadata and governance of audit access remain design issues [Bow20, Li25l]. FHE/MPC is most plausible for narrowly defined confidential workloads; FHE rollups and verifiable FHE remain prototypes with significant compute or optimistic-trust trade-offs [Zys24, Thi25b].
  - PQ migration is an integration problem, not a signature swap: hybrid Fabric evidence is deployable at the application layer, but leaves native identity, endorsement, and TLS classical [Oua26]. PQ threshold signing and DKG are less mature than classical threshold custody [Cel25, Gro21c].
  
  #### Staged adoption
  1. Anchor canonicalized, signed operation receipts and evidence hashes; retain source records off-chain.
  2. Add hybrid PQ identity/signing with crypto-agile key rotation, then migrate transport and consensus interfaces.
  3. Add ZK selective-disclosure proofs for identity, governance eligibility, and private state updates.
  4. For interoperability, verify source-chain consensus/finality and checkpoint inclusion—not merely a relayer’s assertion—before consuming receipts [Bel00, Ole26].
  ```
  Relevant Papers (showing 1-10 of 343):
    [Bas25c] r=1.370 - Blockchain Security Risk Assessment in Quantum Era, Migration Strategies, and Proactive Defense (2025)
    IEEE Communications Surveys & Tutorials, pp. 2925-2964
    By Yaser Baseri, ..., and Hassan Khodaiemehr - 30 citations - 16 cit./yr
    Full text ✓
    Full text summary: This paper surveys blockchain quantum risks and proposes hybrid architectures for migrating from classical to post-quantum cryptography.
    + Compares single-ledger hybrid signatures with dual-ledger migration, including verification-policy and bridge risks.
    + Assesses platform-specific threats and compares post-quantum signature and key-establishment schemes, including implementation attacks.
    − The architectures are conceptual, not deployed prototypes; the paper does not benchmark proof systems or audit receipts.
    − Some claims need scrutiny: it labels finalized post-quantum standards as pending and asserts unsupported quantum advantages for flooding attacks.
    [Yan26h] r=1.350 - SoK: Understanding zkVM: From Research to Practice (2026)
    Proceedings of the ACM Asia Conference on Computer and Communications Security
    By Yun-Bo Yang, ..., and Kui Ren - 7 citations - 13 cit./yr
    Full text X
    Abstract-only summary: This paper organizes zkVM designs into instruction-set, execution, and proving layers, then uses that framework to compare representative systems and experimentally evaluate their performance, scalability, and usability.
    + Its layered comparison can help assess zkVM design trade-offs and identify systems worth examining in depth.
    • The scope is zkVMs; it does not directly compare FHE/MPC, threshold cryptography, post-quantum migration, or audit-receipt systems.
    [Oua26] r=1.340 - Toward Quantum-Safe Permissioned Blockchains: Evaluating Hybrid ML-DSA-65/ECDSA Signatures on Hyperledger Fabric (2026)
    IEEE Access, pp. 146672-146703
    By Nihad Lechhab Ouadrassi, ..., and Khalid Jebari Hassani
    Full text ✓
    Full text summary: This paper implements and benchmarks an application-layer ML-DSA-65 signature service alongside Fabric’s native ECDSA, using a deployed, controlled Fabric network.
    + Provides system-level measurements: transaction performance showed no significant degradation in tested workloads, while signing-intensive blocks were about 1.43× larger than the application-layer ECDSA comparison.
    + Offers a concrete, low-intrusion hybrid migration prototype and identifies which Fabric cryptographic layers remain outside its post-quantum protection.
    • The benchmark uses a single-host, two-organization Fabric setup; results may not predict performance in geographically distributed deployments.
    − It does not address ZK proofs, proof aggregation, privacy-preserving computation, or audit-receipt proof systems; ML-DSA validity is checked off-chain, and Fabric’s native identity, endorsement, and TLS remain classical.
    [Lia25d] r=1.320 - SoK: Understanding zk-SNARKs: The Gap Between Research and Practice (2025)
    IACR Cryptol. ePrint Arch., pp. 172
    By Jun-Kai Liang, ..., and Zhong-Hai Wu - 21 citations - 11 cit./yr
    Full text ✓
    [Bow20] r=1.290 - ZEXE: Enabling Decentralized Private Computation (2020)
    2020 IEEE Symposium on Security and Privacy (SP), pp. 947-964
    By Sean Bowe, ..., and Howard Wu - 290 citations - 44 cit./yr
    Full text ✓
    [Bru00] r=1.280 - T RISC Zero zkVM: Scalable, Transparent Arguments of RISC-V Integrity (Unknown Year)
    Unknown Journal
    By Jeremy Bruestle, Paul Gafni, B. Merkle - 31 citations
    Full text X
    [Cha24b] r=1.270 - Analyzing and Benchmarking ZK-Rollups (2024)
    IACR Cryptology ePrint Archive, pp. 6:1-6:24
    By Stefanos Chaliasos, ..., and Benjamin Livshits - 57 citations - 20 cit./yr
    Full text ✓
    [Das20] r=1.270 - PQFabric: A Permissioned Blockchain Secure from Both Classical and Quantum Attacks (2020)
    2021 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 1-9
    By Bhargav Das, ..., and Geovandro C. C. F. Pereira - 38 citations - 6.2 cit./yr
    Full text ✓
    [Cha24d] r=1.260 - SoK: What don't we know? Understanding Security Vulnerabilities in SNARKs (2024)
    ArXiv
    By Stefanos Chaliasos, ..., and Benjamin Livshits - 51 citations - 18 cit./yr
    Full text ✓
    [Aro25] r=1.240 - SoK: Fully-homomorphic encryption in smart contracts (2025)
    IACR Cryptol. ePrint Arch., pp. 527
    By Daniel J. Aronoff, ..., and N. Zhang - 8 citations - 4.2 cit./yr
    Full text X


