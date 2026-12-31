<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/blockchain-evolution/Blockchain interoperability, governance, auditability and recovery
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: cae5907cd263dae3ff9f89f2eae543ff28f306624a007368adf7f0eddb4c1bba
-->

/investigacion-integral/blockchain-evolution/Blockchain interoperability, governance, auditability and recovery (status: completed, finished: 2026-12-01)
  Research goal:
  ```
  Conduct a comprehensive review through 2026 of novel blockchain and distributed-ledger prototypes for cross-chain interoperability, light-client verification, IBC-style protocol designs, bridges and bridge-less approaches, shared security, decentralized sequencers, cross-domain messaging, intent-based systems, decentralized identity and verifiable credentials, on-chain/off-chain governance, accountability, privacy-preserving audit, verifiable provenance, durable idempotency, transaction finality and ambiguous-write recovery, event sourcing, state proofs, append-only logs, and external timestamping or anchoring. Evaluate security models, trust assumptions, fault containment, governance capture, key compromise and recovery, upgrade mechanisms, replay protection, censorship resistance, liveness, and operational maturity. Identify which techniques can be combined safely into a minimal interoperable prototype and propose reproducible acceptance tests that compare evidence from independent systems. Clearly distinguish blockchain-native solutions from ordinary distributed-systems techniques that are often mislabeled as blockchain innovations.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Interoperability security depends chiefly on who verifies remote-chain consensus and finality, and how verifier keys, upgrades and recovery are governed; bridge-loss analyses repeatedly expose intermediary trust and key operations as major failure boundaries [Aug24b, Not25]. IBC’s light-client model provides authenticated asynchronous messaging, while zkBridge and Harmonia replace committee assertions with succinct consensus/state proofs at higher proving and integration cost [Goe20b, Xie22, Bel00]. Gateways and threshold committees can be practical across permissioned ledgers, but their safety remains conditional on quorum assumptions and accountable operation [Bel21, Abe20].
  
  Cross-chain atomicity and fast confirmation are distinct problems: protocols such as CRATE coordinate execution across chains, while intent solvers and decentralized sequencers introduce liquidity, censorship and ordering risks rather than eliminating trust boundaries [Kak25, Aug26b, Mot23b]. Shared security likewise pools economic guarantees; it does not make chains’ failure domains identical [Tas23, Dur24]. Privacy-preserving audits can use commitments and zero-knowledge proofs [Nar18], whereas DIDs and verifiable credentials are identity standards whose registries may use—but do not require—a blockchain [Maz24b].
  
  #### Minimal prototype and acceptance evidence
  Use two independently operated chains, a light-client-verified message path, permissionless relaying, domain-separated message IDs, explicit finality thresholds, and an off-chain append-only event log with periodic Merkle-root anchoring. Treat retries, idempotency, and ambiguous-write recovery as ordinary distributed-systems mechanisms—not blockchain innovations; source-only recovery cannot distinguish accepted from unaccepted sink writes [And26].
  
  Reproduce replay/concurrency, source reorg, forged proof, relayer censorship, validator-key compromise, upgrade/governance capture, and crash-after-sink-commit tests. Compare receipts, finalized state proofs, and anchored log inclusion proofs obtained independently from both chains; report safety violations, recovery outcomes, liveness, latency, and resource cost. Model-check protocol invariants before benchmarking [Wei23, Bra20e].
  ```
  Relevant References (showing 1-20 of 258):
    [Aug24b] r=1.650 - SoK: Security and Privacy of Blockchain Interoperability (2024)
    2024 IEEE Symposium on Security and Privacy (SP), pp. 3840-3865
    By André Augusto, ..., and T. Hardjono - 142 citations - 54 cit./yr
    Full text ✓
    Full text summary: This paper surveys security and privacy approaches in 57 blockchain interoperability solutions and connects identified vulnerabilities to bridge hacks.
    + Compares trusted intermediaries, light-client and proof-based verification, and direct atomic swaps across security and privacy properties.
    + Maps 45 vulnerabilities and 92 mitigations to incidents, including key compromise, invalid proofs, and access-control failures.
    + Provides a public dataset and code, alongside implementation and decentralization classifications useful for prototype selection.
    − Published in 2024; it provides neither a new prototype nor reproducible cross-system acceptance tests.
    [Goe20b] r=1.550 - The Interblockchain Communication Protocol: An Overview (2020)
    ArXiv
    By Chris Goes - 70 citations - 11 cit./yr
    Full text ✓
    Full text summary: This paper specifies IBC as a light-client-authenticated protocol for relaying ordered or unordered packets between independent ledgers, with a fungible-token transfer example.
    + Proof-verified handshakes, packet commitments, sequence checks, acknowledgements, and destination-proven timeouts directly inform bridge security and replay-protection tests.
    + It makes trust assumptions explicit: relayers are untrusted for safety, but at least one live relayer is needed for progress.
    + It discusses early implementations and a test linking over 100 simulated zones, offering historical prototype context.
    − This 2020 overview is not a current operational assessment or a comparison against other interoperability designs.
    − It does not cover intent-based systems, decentralized identity, governance capture, privacy-preserving audit, or external anchoring.
    [Bel21] r=1.520 - Hermes: Fault-tolerant middleware for blockchain interoperability (2021)
    Future Gener. Comput. Syst., pp. 236-251
    By Rafael Belchior, ..., and T. Hardjono - 72 citations - 12 cit./yr
    Full text X
    Abstract-only summary: This paper presents Hermes, middleware that connects blockchain networks using ODAP-2PC for crash-fault-tolerant cross-chain transactions and a log API that can use blockchain for auditable records.
    + It offers a concrete interoperability protocol and middleware design, relevant to cross-chain transaction and accountability research.
    + A promissory-note use case demonstrates the approach in a cross-jurisdiction setting.
    • Its security claim is conditional on gateways complying with legal frameworks; the described fault model is crash faults.
    [Bel00] r=1.490 - Harmonia: Securing Cross-Chain Applications Using Zero-Knowledge Proofs (Unknown Year)
    Unknown Journal
    By Rafael Belchior, ..., and Miguel Correia - 10 citations
    Full text X
    [Xie22] r=1.490 - zkBridge: Trustless Cross-chain Bridges Made Practical (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Tiancheng Xie, ..., and D. Song - 279 citations - 66 cit./yr
    Full text ✓
    [Wei23] r=1.470 - Formal Analysis of IBC Protocol (2023)
    2023 IEEE 31st International Conference on Network Protocols (ICNP), pp. 1-11
    By Qiuyang Wei, ..., and Wenhui Zhang - 7 citations - 2.2 cit./yr
    Full text X
    [Bra20e] r=1.430 - A Tendermint Light Client (2020)
    ArXiv
    By Sean Braithwaite, ..., and Josef Widder - 11 citations - 1.8 cit./yr
    Full text ✓
    [Tyo26] r=1.420 - Formal Security Analysis of SATP and Its Enhancement for Untrusted Gateways (2026)
    2026 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 1-5
    By Iifan Tyou, Kanta Matsuura
    Full text X
    [Bha25c] r=1.420 - Trustless Bridges via Random Sampling Light Clients (2025)
    IACR Cryptol. ePrint Arch., pp. 57
    By B. Bhatt, Fatemeh Shirazi, Alistair Stewart - 5 citations - 2.6 cit./yr
    Full text ✓
    [Che23d] r=1.400 - Analyzing the Performance of the Inter-Blockchain Communication Protocol (2023)
    2023 53rd Annual IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), pp. 151-164
    By J. Chervinski, ..., and Jiang-Shan Yu - 32 citations - 8.5 cit./yr
    Full text ✓
    [Abe20] r=1.400 - Verifiable Observation of Permissioned Ledgers (2020)
    2021 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 1-9
    By E. Abebe, ..., and Jiang-Shan Yu - 24 citations - 4.0 cit./yr
    Full text ✓
    [Tas23] r=1.360 - Interchain Timestamping for Mesh Security (2023)
    Proceedings of the 2023 ACM SIGSAC Conference on Computer and Communications Security
    By Ertem Nusret Tas, ..., and Kamilla Nazirkhanova - 16 citations - 4.4 cit./yr
    Full text ✓
    [Aug24] r=1.350 - Multi-Party Cross-Chain Asset Transfers (2024)
    2024 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 259-263
    By André Augusto, ..., and T. Hardjono - 9 citations - 3.5 cit./yr
    Full text X
    [Not25] r=1.340 - SoK: cross-chain bridging architectural design flaws and mitigations (2025)
    Blockchain Res. Appl., pp. 100315
    By J. Notland, ..., and P. Haro - 5 citations - 3.2 cit./yr
    Full text X
    [Kia22] r=1.320 - SoK: Blockchain Governance (2022)
    Proceedings of the 4th ACM Conference on Advances in Financial Technologies
    By A. Kiayias, Philip Lazos - 69 citations - 14 cit./yr
    Full text ✓
    [Her19b] r=1.320 - Cross-chain deals and adversarial commerce (2019)
    The VLDB Journal, pp. 1291 - 1309
    By M. Herlihy, B. Liskov, L. Shrira - 139 citations - 18 cit./yr
    Full text ✓
    [Zha24l] r=1.310 - Security of Cross-chain Bridges: Attack Surfaces, Defenses, and Open Problems (2024)
    Proceedings of the 27th International Symposium on Research in Attacks, Intrusions and Defenses
    By Mengya Zhang, ..., and Zhiqiang Lin - 52 citations - 23 cit./yr
    Full text X
    [She22] r=1.300 - TrustBoost: Boosting Trust among Interoperable Blockchains (2022)
    Proceedings of the 2023 ACM SIGSAC Conference on Computer and Communications Security
    By Pei-Yao Sheng, ..., and P. Viswanath - 33 citations - 7.9 cit./yr
    Full text ✓
    [Liu24d] r=1.300 - Count of Monte Crypto: Accounting-based Defenses for Cross-Chain Bridges (2024)
    ArXiv
    By En-Ze Liu, ..., and S. Savage - 4 citations - 1.8 cit./yr
    Full text ✓
    [Aug24c] r=1.290 - XChainWatcher: Identifying Anomalies in Cross-Chain Bridges (2024)
    Proceedings of the 26th International Middleware Conference
    By André Augusto, ..., and Miguel Correia - 20 citations - 8.9 cit./yr
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
