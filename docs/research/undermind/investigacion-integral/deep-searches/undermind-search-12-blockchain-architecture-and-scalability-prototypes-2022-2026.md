<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/blockchain-evolution/Blockchain architecture and scalability prototypes 2022–2026
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 7999c811d108ce8b554b48c455e0da5415c07998bd7236195cb13964cadc51a7
-->

/investigacion-integral/blockchain-evolution/Blockchain architecture and scalability prototypes 2022–2026 (status: completed, finished: 2026-12-01)
  Research goal:
  ```
  Conduct a comprehensive, critical review of the most current and innovative proposed or prototyped blockchain architecture improvements through 2026. Prioritize peer-reviewed papers, strong preprints, and technically documented prototypes on consensus redesign, BFT and DAG-based ledgers, asynchronous and partially synchronous consensus, modular blockchains, data availability sampling, validity and optimistic rollups, shared sequencing, based sequencing, distributed block building, intent-centric execution, state expiry, stateless clients, execution/consensus separation, light clients, and throughput/latency/decentralization/security trade-offs. Distinguish theoretical proposals, simulations, testnets, production deployments, and independently measured results. Identify designs that are genuinely novel versus incremental, their assumptions, attack surfaces, failure modes, maturity, benchmark methodology, and practical lessons for a federated, auditable governance system such as TAMV. Include seminal foundational work only when necessary to explain current prototypes.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  The clearest architectural shift is from monolithic replication toward modular pipelines—parallel DAG dissemination, faster commit rules, decoupled execution, and separately engineered data availability—rather than a single design that removes the security–performance trade-off [Dan21, Bab23, Kni24, Hal25].
  
  #### Consensus and execution
  DAG-BFT work now targets the latency penalty that accompanied high throughput: Bullshark, Mysticeti, and successors improve commit paths, while asynchronous designs trade faster common cases against stronger network guarantees [Spi22, Bab23, Jov24, Gir24b]. Sui Lutris is the strongest deployment evidence in this set: a production hybrid that routes suitable transactions around consensus and delays conflicting ones; its reported sub-second results are prototype evaluations, not independent production-wide measurements [Bla23d]. Execution is an emerging bottleneck, motivating distributed workers and deterministic parallelism; reported gains remain workload- and implementation-dependent [Kni24, Che24k].
  
  #### Availability, rollups, and decentralization
  EIP-4844 has measurable effects on fees and rollup use, but DAS remains a coupled cryptography-and-networking problem: formal security foundations and large-cluster simulations are not equivalent to mature, adversarially tested deployment [Par24, Hal25, Pig25b]. Rollups scale execution while concentrating sequencing, proving, and upgrade authority; empirical PBS studies and rollup analyses show these are security and governance risks, not merely market-design details [Hei23b, Yan24, Cha24e].
  
  #### Evidence and design implications
  Headline TPS figures are not directly comparable: workload, payload, geography, fault injection, latency definition, and client participation vary. Cross-system benchmarks and calibrated simulations help expose this gap [Gra23, Nas22, Ber24b]. For TAMV, prioritize auditable inclusion, explicit membership/reconfiguration rules, recoverable data, and independently reproducible end-to-end tests; treat centralized sequencers or committees as explicit trust assumptions, not invisible infrastructure [Cap25, Arm24].
  ```
  Relevant References (showing 1-20 of 350):
    [Gir24b] r=1.300 - Autobahn: Seamless high speed BFT (2024)
    Proceedings of the ACM SIGOPS 30th Symposium on Operating Systems Principles
    By N. Giridharan, ..., and Natacha Crooks - 77 citations - 26 cit./yr
    Full text ✓
    Full text summary: This paper proposes a BFT consensus architecture that orders snapshots of parallel transaction streams to reduce recovery delays after disruptions.
    + In four-node cloud tests, the prototype matched Bullshark’s 234,000 transactions/s while reducing latency from 592 to 280 ms.
    + The peer-reviewed SOSP 2024 paper tests recovery from leader failures and network partitions.
    • The design assumes fewer than one-third Byzantine replicas and guarantees progress only under partial synchrony.
    − Benchmarks exclude execution and client latency; the speed-enhancing optimization weakens the disruption-recovery guarantee.
    [Cha24b] r=1.300 - Analyzing and Benchmarking ZK-Rollups (2024)
    IACR Cryptology ePrint Archive, pp. 6:1-6:24
    By Stefanos Chaliasos, ..., and Benjamin Livshits - 58 citations - 20 cit./yr
    Full text ✓
    Full text summary: This paper develops a cost-analysis and benchmarking method for ZK-rollups and applies it to Polygon zkEVM and zkSync Era.
    + It provides reproducible code and empirical comparisons of batch costs, data availability, and proof-generation trade-offs.
    + It finds state-diff publication can reduce data costs, while larger batches amortize fixed costs at the expense of faster finality.
    • The analysis uses limited transaction workloads and April–May 2024 deployment data, so results are not a current, comprehensive comparison.
    − It does not measure zkSync Era’s prover performance and does not assess consensus redesign, decentralization, or rollup security trade-offs.
    [Bab23] r=1.290 - Mysticeti: Reaching the Latency Limits with Uncertified DAGs (2023)
    Proceedings 2025 Network and Distributed System Security Symposium
    By Kushal Babel, ..., and Ming-Wei Tian - 79 citations - 25 cit./yr
    Full text ✓
    Full text summary: This paper presents a partially synchronous Byzantine DAG consensus protocol that commits without explicit block certificates, plus an optional fast path for transactions that do not require consensus.
    + Its commit rule targets three message rounds and is supported by safety and liveness proofs under the stated fault model.
    + Mysticeti-C was deployed in Sui; a 137-validator private deployment reported p50 latency of 650 ms versus Bullshark’s 2.89 s at 5,000 TPS.
    + The paper benchmarks throughput and latency against several consensus baselines, including performance under crash faults.
    • Mysticeti-FPC’s low-latency path applies to transactions over single-owner assets; shared-state transactions still require consensus.
    − Performance tests do not measure Byzantine attacks, and production figures come from a private deployment rather than independent evaluation.
    [Hal25] r=1.270 - Foundations of Data Availability Sampling (2025)
    IACR Commun. Cryptol., pp. 34
    By Mathias Hall-Andersen, Mark Simkin, Benedikt Wagner - 38 citations - 19 cit./yr
    Full text ✓
    [Bla23d] r=1.260 - Sui Lutris: A Blockchain Combining Broadcast and Consensus (2023)
    Proceedings of the 2024 on ACM SIGSAC Conference on Computer and Communications Security
    By Sam Blackshear, ..., and Lu Zhang - 106 citations - 33 cit./yr
    Full text ✓
    [Nas22] r=1.250 - Gromit: Benchmarking the Performance and Scalability of Blockchain Systems (2022)
    2022 IEEE International Conference on Decentralized Applications and Infrastructures (DAPPS), pp. 56-63
    By Bulat Nasrulin, ..., and J. Pouwelse - 32 citations - 7.2 cit./yr
    Full text ✓
    [Gra23] r=1.250 - Diablo: A Benchmark Suite for Blockchains (2023)
    Proceedings of the Eighteenth European Conference on Computer Systems
    By V. Gramoli, ..., and Gauthier Voron - 67 citations - 18 cit./yr
    Full text X
    [Com26] r=1.220 - Scalability and Resilience in Practice: A 24-Month Measurement Study of Congestion Dynamics and Reliability in Production Layer-2 Networks (2026)
    2026 IEEE International Conference on Communications Workshops (ICC Workshops), pp. 1-6
    By Daniel Commey, ..., and Garth V. Crosby - 1 citations - 1.7 cit./yr
    Full text X
    [Zha25m] r=1.220 - Liveness Attacks on DAG-based BFT and A Generic Solution (2025)
    Unknown Journal
    By Jian-Ting Zhang, ..., and A. Kate
    Full text ✓
    [Cap25] r=1.210 - A Secure Sequencer and Data Availability Committee for Rollups (2025)
    Proceedings of the 2025 ACM SIGSAC Conference on Computer and Communications Security
    By Margarita Capretto, ..., and César Sánchez - 6 citations - 4.6 cit./yr
    Full text ✓
    [Spi22] r=1.210 - Bullshark: DAG BFT Protocols Made Practical (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Alexander Spiegelman, ..., and Lefteris Kokoris-Kogias - 387 citations - 78 cit./yr
    Full text ✓
    [Aru24] r=1.200 - Shoal++: High Throughput DAG BFT Can Be Fast! (2024)
    ArXiv
    By Balaji Arun, ..., and Alexander Spiegelman - 44 citations - 17 cit./yr
    Full text ✓
    [Yan24] r=1.200 - Decentralization of Ethereum's Builder Market (2024)
    2025 IEEE Symposium on Security and Privacy (SP), pp. 1512-1530
    By Sen Yang, Kartik Nayak, Fan Zhang - 66 citations - 25 cit./yr
    Full text ✓
    [Pig25] r=1.200 - PANDAS: Peer-to-peer, Adaptive Networking for Data Availability Sampling within Ethereum Consensus Timebounds (2025)
    ArXiv
    By Matthieu Pigaglio, ..., and E. Rivière - 1 citations - 0.7 cit./yr
    Full text ✓
    [Cha24e] r=1.200 - Towards a Formal Foundation for Blockchain ZK Rollups (2024)
    Proceedings of the 2025 ACM SIGSAC Conference on Computer and Communications Security
    By Stefanos Chaliasos, D. Firsov, Benjamin Livshits - 31 citations - 12 cit./yr
    Full text ✓
    [Gey23] r=1.200 - An End-to-End Performance Comparison of Seven Permissioned Blockchain Systems (2023)
    Proceedings of the 24th International Middleware Conference
    By F. Geyer, ..., and P. Mandl - 19 citations - 6.1 cit./yr
    Full text ✓
    [Dan21] r=1.190 - Narwhal and Tusk: a DAG-based mempool and efficient BFT consensus (2021)
    Proceedings of the Seventeenth European Conference on Computer Systems
    By G. Danezis, ..., and Alexander Spiegelman - 485 citations - 87 cit./yr
    Full text ✓
    [Fei25] r=1.190 - Robust Distributed Arrays: Provably Secure Networking for Data Availability Sampling (2025)
    Proceedings of the 2026 ACM SIGSAC Conference on Computer and Communications Security
    By D. Feist, ..., and Benedikt Wagner - 1 citations - 0.6 cit./yr
    Full text ✓
    [Ton25] r=1.190 - Raptr: Prefix Consensus for Robust High-Performance BFT (2025)
    ArXiv
    By Andrei Tonkikh, ..., and Alexander Spiegelman - 10 citations - 5.9 cit./yr
    Full text ✓
    [Rai24] r=1.190 - SoK: DAG-based Consensus Protocols (2024)
    2024 IEEE International Conference on Blockchain and Cryptocurrency (ICBC), pp. 1-18
    By Mayank Raikwar, N. Polyanskii, Sebastian Müller - 28 citations - 11 cit./yr
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
