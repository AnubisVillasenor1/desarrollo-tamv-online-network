<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/blockchain-evolution/Zero knowledge, privacy and post-quantum blockchain prototypes
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: f00eedfedb5249a53764cf4943b766fce606ad66194a714ea3ef024043af370b
-->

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
  Relevant References (showing 1-20 of 343):
    [Bas25c] r=1.370 - Blockchain Security Risk Assessment in Quantum Era, Migration Strategies, and Proactive Defense (2025)
    IEEE Communications Surveys & Tutorials, pp. 2925-2964
    By Yaser Baseri, ..., and Hassan Khodaiemehr - 33 citations - 17 cit./yr
    Full text ✓
    Full text summary: This paper surveys blockchain quantum risks and proposes hybrid architectures for migrating from classical to post-quantum cryptography.
    + Compares single-ledger hybrid signatures with dual-ledger migration, including verification-policy and bridge risks.
    + Assesses platform-specific threats and compares post-quantum signature and key-establishment schemes, including implementation attacks.
    − The architectures are conceptual, not deployed prototypes; the paper does not benchmark proof systems or audit receipts.
    − Some claims need scrutiny: it labels finalized post-quantum standards as pending and asserts unsupported quantum advantages for flooding attacks.
    [Yan26h] r=1.350 - SoK: Understanding zkVM: From Research to Practice (2026)
    Proceedings of the ACM Asia Conference on Computer and Communications Security
    By Yun-Bo Yang, ..., and Kui Ren - 9 citations - 15 cit./yr
    Full text X
    Abstract-only summary: This paper organizes zkVM designs into instruction-set, execution, and proving layers, then uses that framework to compare representative systems and experimentally evaluate their performance, scalability, and usability.
    + Its layered comparison can help assess zkVM design trade-offs and identify systems worth examining in depth.
    • The scope is zkVMs; it does not directly compare FHE/MPC, threshold cryptography, post-quantum migration, or audit-receipt systems.
    [Oua26] r=1.340 - Toward Quantum-Safe Permissioned Blockchains: Evaluating Hybrid ML-DSA-65/ECDSA Signatures on Hyperledger Fabric (2026)
    IEEE Access, pp. 146672-146703
    By Nihad Lechhab Ouadrassi, ..., and Khalid Jebari Hassani - 1 citations - 1.1 cit./yr
    Full text ✓
    Full text summary: This paper implements and benchmarks an application-layer ML-DSA-65 signature service alongside Fabric’s native ECDSA, using a deployed, controlled Fabric network.
    + Provides system-level measurements: transaction performance showed no significant degradation in tested workloads, while signing-intensive blocks were about 1.43× larger than the application-layer ECDSA comparison.
    + Offers a concrete, low-intrusion hybrid migration prototype and identifies which Fabric cryptographic layers remain outside its post-quantum protection.
    • The benchmark uses a single-host, two-organization Fabric setup; results may not predict performance in geographically distributed deployments.
    − It does not address ZK proofs, proof aggregation, privacy-preserving computation, or audit-receipt proof systems; ML-DSA validity is checked off-chain, and Fabric’s native identity, endorsement, and TLS remain classical.
    [Lia25d] r=1.320 - SoK: Understanding zk-SNARKs: The Gap Between Research and Practice (2025)
    IACR Cryptol. ePrint Arch., pp. 172
    By Jun-Kai Liang, ..., and Zhong-Hai Wu - 26 citations - 14 cit./yr
    Full text ✓
    [Bow20] r=1.290 - ZEXE: Enabling Decentralized Private Computation (2020)
    2020 IEEE Symposium on Security and Privacy (SP), pp. 947-964
    By Sean Bowe, ..., and Howard Wu - 293 citations - 44 cit./yr
    Full text ✓
    [Bru00] r=1.280 - T RISC Zero zkVM: Scalable, Transparent Arguments of RISC-V Integrity (Unknown Year)
    Unknown Journal
    By Jeremy Bruestle, Paul Gafni, B. Merkle - 31 citations
    Full text X
    [Cha24b] r=1.270 - Analyzing and Benchmarking ZK-Rollups (2024)
    IACR Cryptology ePrint Archive, pp. 6:1-6:24
    By Stefanos Chaliasos, ..., and Benjamin Livshits - 58 citations - 20 cit./yr
    Full text ✓
    [Das20] r=1.270 - PQFabric: A Permissioned Blockchain Secure from Both Classical and Quantum Attacks (2020)
    2021 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 1-9
    By Bhargav Das, ..., and Geovandro C. C. F. Pereira - 41 citations - 6.6 cit./yr
    Full text ✓
    [Cha24d] r=1.260 - SoK: What don't we know? Understanding Security Vulnerabilities in SNARKs (2024)
    ArXiv
    By Stefanos Chaliasos, ..., and Benjamin Livshits - 56 citations - 20 cit./yr
    Full text ✓
    [Aro25] r=1.240 - SoK: Fully-homomorphic encryption in smart contracts (2025)
    IACR Cryptol. ePrint Arch., pp. 527
    By Daniel J. Aronoff, ..., and N. Zhang - 9 citations - 4.7 cit./yr
    Full text X
    [Zys24] r=1.230 - FHE-Rollups: Scaling Confidential Smart Contracts on Ethereum and Beyond (2024)
    Proceedings of the 6th ACM International Symposium on Blockchain and Secure Critical Infrastructure
    By Guy Zyskind, ..., and Lior Bondarevsky - 10 citations - 4.0 cit./yr
    Full text X
    [Aug24b] r=1.220 - SoK: Security and Privacy of Blockchain Interoperability (2024)
    2024 IEEE Symposium on Security and Privacy (SP), pp. 3840-3865
    By André Augusto, ..., and T. Hardjono - 142 citations - 54 cit./yr
    Full text ✓
    [Jia26c] r=1.210 - Zero-Knowledge VMs: Security and Usability in Practice (2026)
    Proceedings of the 41st IEEE/ACM International Conference on Automated Software Engineering
    By Ji-Nan Jiang, ..., and Xia-Pu Luo
    Full text X
    [Zha25l] r=1.210 - MicroNova: Folding-Based Arguments with Efficient (On-Chain) Verification (2025)
    2025 IEEE Symposium on Security and Privacy (SP), pp. 1964-1982
    By Jiaxing Zhao, ..., and Greg Zaverucha - 17 citations - 10 cit./yr
    Full text X
    [Ben18] r=1.210 - Scalable, transparent, and post-quantum secure computational integrity (2018)
    IACR Cryptol. ePrint Arch., pp. 46
    By E. Ben-Sasson, ..., and Michael Riabzev - 804 citations - 90 cit./yr
    Full text X
    [Kys25] r=1.190 - poqeth: Efficient, post-quantum signature verification on Ethereum (2025)
    Proceedings of the 20th ACM Asia Conference on Computer and Communications Security
    By Ruslan Kysil, ..., and Nándor Kelecsényi - 8 citations - 5.9 cit./yr
    Full text ✓
    [Mal25b] r=1.190 - Quantum Disruption: An SOK of How Post-Quantum Attackers Reshape Blockchain Security and Performance (2025)
    ArXiv
    By Tushin Mallick, ..., and C. Nita-Rotaru - 5 citations - 4.8 cit./yr
    Full text ✓
    [Thi25b] r=1.190 - Towards Verifiable FHE in Practice: Proving Correct Execution of TFHE's Bootstrapping using plonky2 (2025)
    Proceedings of the 2025 ACM SIGSAC Conference on Computer and Communications Security
    By Louis Tremblay Thibault, Michael Walter - 4 citations - 3.6 cit./yr
    Full text X
    [Sol23] r=1.180 - smartFHE: Privacy-Preserving Smart Contracts from Fully Homomorphic Encryption (2023)
    2023 IEEE 8th European Symposium on Security and Privacy (EuroS&P), pp. 309-331
    By Ravital Solomon, R. Weber, Ghada Almashaqbeh - 54 citations - 15 cit./yr
    Full text ✓
    [Gar26e] r=1.180 - Jigsaw: Doubly Private Smart Contracts (2026)
    2026 IEEE Symposium on Security and Privacy (SP), pp. 2288-2306
    By Sanjam Garg, ..., and Rohit Sinha - 6 citations - 9.7 cit./yr
    Full text X

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
