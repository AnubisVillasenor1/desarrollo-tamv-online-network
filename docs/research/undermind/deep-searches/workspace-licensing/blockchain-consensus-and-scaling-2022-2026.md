---
source_system: Undermind
source_workspace_id: 5a993225-4386-4dcd-918d-518f6c8ad5e4
source_search_path: "/blockchain-evolution-2026/Blockchain consensus and scaling 2022-2026"
source_url: "https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2Fblockchain-evolution-2026%2FBlockchain%20consensus%20and%20scaling%202022-2026"
license_status: unknown_unverified
---

# Blockchain consensus and scaling 2022-2026

/blockchain-evolution-2026/Blockchain consensus and scaling 2022-2026 (status: completed, finished: 2026-12-01)
  Research goal:
  ```
  Conduct a comprehensive, critical review of the most recent and technically innovative blockchain and distributed-ledger architecture prototypes proposed or evaluated in peer-reviewed research and high-quality preprints from 2022 through 2026, prioritizing work with explicit mechanisms and evidence rather than promotional claims. Focus on novel consensus protocols (DAG-based, asynchronous and partially synchronous BFT, committee rotation, accountable safety, fast finality, leaderless or optimistic protocols), modular blockchain designs (execution/settlement/data availability separation), rollups and shared sequencing, based rollups, validity proofs, data availability sampling, light-client verification, state-expiry and stateless execution, cross-chain interoperability, decentralized sequencing, and resource/energy efficiency. For each line, identify the underlying bottleneck, core mechanism, assumptions and trust model, prototype or implementation maturity, empirical results and benchmarks, failure modes, security tradeoffs, open research questions, and whether claims are theoretical, simulated, testnet, or production-observed. Include important negative results and attacks. End with a comparative taxonomy and a shortlist of realistically testable ideas suitable for a small research prototype, with primary sources and DOI/arXiv links when available.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Consensus research is converging on DAG-based dissemination with faster commit rules, while the main scaling constraints increasingly lie in data availability, sequencing, and state maintenance [Spi22b, Bab23b, Gir24]. Mysticeti reports three-round commits and a >4× latency reduction in Sui; asynchronous Mahi-Mahi reports sub-second WAN latency, but these results use differing models and benchmarks, so headline TPS is not directly comparable [Bab23b, Jov24]. The remaining DAG costs are significant: dense references and mempool liveness can become bottlenecks, while uncertified DAGs introduce attack surfaces that require explicit mitigation [Zha25f, Ano25, Adel24]. Autobahn’s hybrid dissemination/consensus design illustrates a complementary route: combine DAG throughput with leader-style good-case latency [Gir24].
  
  #### Where scaling pressure moves
  Rollups shift work off-chain but expose coupled costs for L2 execution, L1 data, proving, and settlement. EIP-4844 lowered rollup fees while coinciding with a slight fork-rate rise [Par24b]; newer analyses show fee mispricing can enable cheap DoS and severe proof-finality delays [Cha25h]. DAS is gaining formal foundations, yet peer-to-peer retrieval and adversarial availability remain deployment-critical [Hal25, Fei25]. State commitments and witness upkeep are another measurable bottleneck [Luo25, Lee26c]. Bridges can minimize trust through proof-verified light clients, but this shifts complexity into proof generation and verification [Xie22].
  
  #### Comparative map and prototype targets
  The landscape divides into (1) latency-optimized BFT/DAG, (2) asynchronous/high-resilience consensus, (3) modular DA/rollup systems, and (4) state- and proof-efficiency work. Evidence ranges from proofs and simulations to WAN prototypes and limited production observation; attacks on rollups and consensus incentives show that performance gains do not imply operational security [Sun24b, Pav24]. Practical small-prototype candidates: benchmark sparse DAG edges under Byzantine loss [Ano25]; reproduce rollup fee/prover-killer attacks and test multidimensional pricing [Cha25h]; measure proof-update costs for stateless clients [Luo25].
  ```
  Relevant Papers (showing 1-10 of 253):
    [Bab23b] r=1.300 - Mysticeti: Reaching the Latency Limits with Uncertified DAGs (2023)
    Proceedings 2025 Network and Distributed System Security Symposium
    By Kushal Babel, ..., and Ming-Wei Tian - 73 citations - 23 cit./yr
    Full text ✓
    Full text summary: This paper designs and evaluates DAG-based Byzantine consensus that infers certification from block links, plus an integrated fast path for owned-object transactions.
    + An open-source prototype achieved over 300,000 transactions per second below one-second latency in fault-free AWS tests.
    + Sui mainnet adopted the consensus protocol; reported median latency fell from 1.9 seconds to 400 milliseconds.
    • Safety is proved with fewer than one-third Byzantine validators; liveness assumes eventual network synchrony.
    − Benchmarks test crashes, not Byzantine attacks; adversarial behavior can delay commits by leaving proposer slots undecided.
    [Cha25h] r=1.250 - Unaligned Incentives: Pricing Attacks Against Blockchain Rollups (2025)
    ArXiv
    By Stefanos Chaliasos, ..., and Assimakis A. Kattis - 5 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper measures denial-of-service, delayed-finality, and prover-cost attacks caused by rollups underpricing data availability and proof-generation resources, then proposes fee and operational mitigations.
    + Evaluates attacks against major Ethereum rollups, with a Scroll devnet proof of concept and quantified attacker costs and finality impacts.
    + Identifies concrete failure modes in production rollup fee designs, including DA saturation and proof-generation costs that are poorly reflected by EVM gas.
    • Reports DA attacks costing under 2 ETH for roughly 30-minute disruptions in many cases, and a prover attack that delays finality over eight hours; estimates depend on stated fee and capacity assumptions.
    • Prover-cost measurements use one RISC-V ZKVM implementation and a single-GPU setup, with cycle counts serving as a proxy for proof-generation cost.
    − This is an attack and fee-mechanism study, not a proposal or evaluation of new consensus, sequencing, or modular blockchain architecture; it is an arXiv preprint.
    [Spi22b] r=1.240 - Bullshark: DAG BFT Protocols Made Practical (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Alexander Spiegelman, ..., and Lefteris Kokoris-Kogias - 377 citations - 77 cit./yr
    Full text ✓
    Full text summary: This paper proposes a DAG-based Byzantine atomic broadcast protocol that uses a low-latency fast path during synchrony and, in its full version, an asynchronous fallback path.
    + It gives explicit mechanisms for leader voting, recovery without view changes, and garbage collection, with formal safety and liveness arguments.
    + A Rust prototype built on Narwhal reports about 130,000 transactions per second at roughly 2 seconds’ latency in a 50-party AWS WAN testbed.
    • The results are prototype benchmarks, not production-observed evidence; fault experiments cover crash failures, and measurements average only two runs.
    • Its bounded-memory fairness guarantee applies only after the network stabilizes; fully asynchronous executions retain theoretical fairness but cannot guarantee bounded memory.
    − This is directly relevant to DAG-based BFT and fast finality, but does not address modular execution, rollups, data availability sampling, or cross-chain designs.
    [Zha25f] r=1.240 - Liveness Attacks on DAG-based BFT and A Generic Solution (2025)
    Unknown Journal
    By Jian-Ting Zhang, ..., and A. Kate
    Full text ✓
    [Fis25] r=1.220 - Permissionless Verifiable Information Dispersal (Data Availability for Bitcoin Rollups) (2025)
    2025 IEEE Symposium on Security and Privacy (SP), pp. 1983-2001
    By Ben Fisch, ..., and Lei Yang - 5 citations - 3.1 cit./yr
    Full text X
    [Xie22] r=1.220 - zkBridge: Trustless Cross-chain Bridges Made Practical (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Tiancheng Xie, ..., and D. Song - 277 citations - 66 cit./yr
    Full text ✓
    [Gir24] r=1.220 - Autobahn: Seamless high speed BFT (2024)
    Proceedings of the ACM SIGOPS 30th Symposium on Operating Systems Principles
    By N. Giridharan, ..., and Natacha Crooks - 75 citations - 26 cit./yr
    Full text ✓
    [Gao22] r=1.210 - Dumbo-NG: Fast Asynchronous BFT Consensus with Throughput-Oblivious Latency (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Yi Gao, ..., and Zhen-Feng Zhang - 133 citations - 31 cit./yr
    Full text ✓
    [Aru24] r=1.200 - Shoal++: High Throughput DAG BFT Can Be Fast! (2024)
    ArXiv
    By Balaji Arun, ..., and Alexander Spiegelman - 44 citations - 17 cit./yr
    Full text ✓
    [Sun24b] r=1.200 - DoubleUp Roll: Double-spending in Arbitrum by Rolling It Back (2024)
    Proceedings of the 2024 on ACM SIGSAC Conference on Computer and Communications Security
    By Zhi-Guang Sun, ..., and Yin-Qian Zhang - 14 citations - 6.9 cit./yr
    Full text X


