<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Isabella native LLM corpus and retrieval architecture
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 05463844d6295f09c6d055106f04ee0373d31b4f41864088c34bfcc77a9a6fa3
-->

/investigacion-integral/Isabella native LLM corpus and retrieval architecture (status: completed, finished: 2026-12-11)
  Research goal:
  ```
  Conduct a rigorous, implementation-oriented literature review to design and improve Isabella Terminus V6's native LLM knowledge architecture. The target is a governed, auditable, multilingual (Spanish-first, English-capable) knowledge corpus of at least 200 high-quality distinct scholarly documents and technical references, with a reproducible ingestion pipeline. Prioritize evidence on retrieval-augmented generation (RAG), hybrid lexical+dense retrieval, reranking, chunking, metadata/provenance, citation faithfulness, long-context, query rewriting, knowledge graphs, vector database indexing, deduplication and document quality filters, embedding models, multilingual retrieval, corpus attribution and memorization analysis, data licensing and provenance, prompt injection in retrieved documents, privacy/security, evaluation benchmarks, production latency/cost, caching, offline/local inference, continual pretraining versus RAG, instruction tuning, distillation, and JEPA-style representation learning for LLMs. Include foundational and recent peer-reviewed papers, reputable technical reports, and primary-source documentation with verifiable DOI/arXiv/repository/official URLs. Distinguish established evidence from preliminary preprints and unreplicated claims. For each candidate, capture title, authors, year, source, DOI/URL, relevance, full-text availability, license/access notes where verifiable, and the concrete design decision it informs. Do not inflate the count with duplicates, blog spam, or papers irrelevant to implementation. End with an architecture recommendation and a staged plan for integrating the corpus into Isabella's existing runtime without falsely claiming that adding documents trains the base LLM.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  RAG research has moved beyond a single retrieve-and-prompt recipe toward modular systems, but comparative findings remain task- and dataset-dependent; no universal pipeline is established [Gao23c, Bro25]. For Isabella, the central architectural distinction is between a governed, updateable knowledge store and the LLM’s learned parameters: retrieved documents can ground an answer at inference time, but retrieval quality, answer correctness, and citation support are separate outcomes that must be evaluated separately [Fan24b, Gao23d]. The most defensible starting point is a provenance-first corpus, hybrid lexical and dense search, selective reranking, and evidence-linked generation. Spanish and cross-language behavior, as well as security, need direct testing rather than inference from aggregate multilingual scores [Ene25, Chi24d, Abd23].
  
  ### Recommended retrieval architecture
  
  A practical V6 baseline should be modular enough to measure and replace components independently. A useful request path is:
  
  - **Authorize and classify the query.** Apply user, language, date, source-type, and access filters before text reaches the generator. Keep policy decisions outside the LLM.
  - **Retrieve in parallel.** Search a lexical index (for exact names, identifiers, and rare terminology) and a dense index (for semantic matches); fuse ranked lists, deduplicate candidates, then rerank a bounded set. Sparse and dense retrieval are complementary, not interchangeable [Gao23c, Bro25].
  - **Assemble evidence, not a document dump.** Select relevant chunks under an explicit token budget, retain source and parent-document identifiers, and include neighboring or parent context only when it helps preserve meaning. More context can add noise or reduce answer quality [Gao23d, Gao23c].
  - **Generate with evidence IDs.** Require claim-level or sentence-level citations to retrieved spans, and allow abstention where evidence is insufficient. Keep retrieved text in a clearly marked data field; it must not override system policy or authorize tools [Abd23].
  - **Record the run.** Save corpus/index versions, retrieved chunk IDs and ranks, prompt and model versions, and the final cited response so an answer can be reconstructed.
  
  Treat these as design choices to test, not a benchmark-proven optimum. As a starting experiment, compare BM25, dense-only, and fused retrieval, then measure whether a cross-encoder reranker improves the final evidence set enough to justify its latency. A recent numerical-document benchmark found gains from hybrid retrieval and reranking, but its financial QA setting and specific model/API choices do not establish the same ranking for Spanish scholarly text [Aka26].
  
  Query rewriting should be conditional rather than automatic. Rewriting can help when a question is ambiguous, multi-hop, or poorly phrased for search [Ma23]. But a broad study found generated expansions often hurt stronger retrievers by injecting irrelevant terms; gains varied with baseline retrieval strength and query type [Wel23]. Compare rewritten versus original queries on Isabella’s own held-out questions, and retain the original query as a fallback. Add graph-based retrieval later if evaluation shows a meaningful share of questions depend on explicit citation, entity, or multi-hop relations. Controlled comparisons find text retrieval stronger for many detail-oriented questions, while graph approaches can help connect multi-hop evidence; combining them can also increase irrelevant context and reduce abstention quality [Han25].
  
  ### Corpus construction, chunking, and provenance
  
  A target of 200 documents should mean 200 distinct canonical scholarly works or technical references—not 200 files, versions, translations, or chunks. Count works at the source-document level; preserve versions and translations as linked editions, and deduplicate using identifiers such as DOI, arXiv ID, normalized title, and content hashes. Make inclusion criteria explicit: authority, relevance to Isabella’s use cases, source verifiability, currency where it matters, and usable access rights. The literature reviewed here supports the architecture, but does not constitute a vetted 200-document corpus.
  
  For each source and derived chunk, retain a machine-readable record containing at least:
  
  - **Identity and attribution:** canonical work ID, title, authors or responsible organization, publication date, DOI or stable URL, version, and source type.
  - **Rights and access:** license and evidence URL, access restrictions, attribution requirements, and an explicit `unknown` state where terms cannot be verified. A host platform’s label is not proof that underlying material is freely reusable.
  - **Lineage:** retrieval/collection date, original file hash, parser and transformation versions, deduplication links, chunk boundaries, and source-to-chunk mapping.
  - **Retrieval metadata:** language and script, section headings, document date, domain/topic, quality-review status, and any access-control labels.
  
  The licensing audit of 1,858 AI datasets found substantial gaps and disagreement between platform metadata and researchers’ review; its specific statistics concern those audited tuning datasets, but the operational lesson transfers: record source-level evidence and do not equate missing license metadata with permission [Lon24]. A tamper-evident event log can link corpus, index, model, and deployment changes to approvals and evaluation results, although logging alone neither proves the record complete nor resolves rights questions [Oje26]. Chunk-level hashes and source indexes can also support targeted revocation; the RAGTRAP prototype demonstrates this recovery pattern but does not detect poisoning, and deployments must separately remove embeddings and invalidate caches [Kap26b].
  
  There is no universal best chunk size. Fixed splits are inexpensive but can separate evidence from its context; sentence- or structure-aware boundaries preserve units better in some tasks, while larger chunks can help when answers require distributed context [Gao23c, Bha25e]. A recent English benchmark found sentence chunks simpler than semantic merging in its setup, no measurable gain from modest overlap, and different context-budget preferences by answer metric; those results are not Spanish or scholarly-corpus defaults [Ben26b]. Hierarchical chunking shows clearer gains on evidence-dense cases than sparse QA in its evaluated English tasks, but depends on hierarchy quality and workload [Lu25b].
  
  For the first index, preserve headings and paragraph boundaries, store each chunk’s parent document and section, and benchmark a small sweep of chunk sizes and context budgets on representative Spanish and English questions. Compare overlap against no overlap rather than assuming it helps. Consider retrieving a precise child chunk while passing its parent section when needed. Keep originals immutable so that later parsing, chunking, and embedding changes are reproducible.
  
  ### Spanish-first and cross-lingual retrieval
  
  Select embedding models by the actual retrieval task and language—not parameter count, English aggregate scores, or semantic-similarity scores alone. MTEB’s key finding is that embedding rankings depend on task; its original retrieval coverage does not establish a Spanish retrieval winner [Mue22c]. MMTEB broadens evaluation to hundreds of tasks and languages, but coverage remains uneven and its overall multilingual results do not prove Spanish-specific scholarly performance [Ene25].
  
  Use public benchmarks to shortlist candidates, then build an Isabella test set with native Spanish queries and documents, English queries and documents, and Spanish-query/English-document and English-query/Spanish-document cases. Test language-specific relevance separately from answer-language adherence. BGE-M3 provides a useful zero-shot multilingual RAG baseline, but its reported experiments center on Wikipedia and one retriever/reranker combination [Chi24d]. Spanish-English bilingual encoders are another candidate class to test, not assumed winners: reported Spanish retrieval results vary by task and include comparisons with multilingual baselines [Moh24b].
  
  Two complementary evaluation resources can help. XRAG tests whether models integrate cross-language evidence and answer in the query language, but evaluates generation with curated contexts rather than a live retrieval index [Liu25s]. MEMERAG includes native Spanish questions and human sentence-level labels for answer faithfulness and relevance, but it does not measure retrieval quality and usually ensures relevant evidence is present [Bla25b]. Together they motivate separate Spanish retrieval, cross-language evidence integration, and output-language tests; neither substitutes for an in-domain evaluation set.
  
  ### Citation quality and evaluation
  
  A fluent or correct answer is not necessarily supported by its citations. ALCE evaluates answer correctness and citation quality separately, and its experiments show that stronger retrieval does not guarantee the generator will use evidence correctly [Gao23d]. Citation checks should also distinguish **correctness** (the source supports a claim) from **faithfulness** (the source actually influenced the claim); a model can attach a plausible source after relying on its parametric memory [Wal25c].
  
  For V6, preserve evidence spans and evaluate at least these dimensions independently:
  
  - **Retrieval:** Recall@k, nDCG@k, and rank quality against human-judged relevant works or passages, stratified by language and query type.
  - **Generation:** answer correctness, completeness, language adherence, and abstention when the corpus lacks evidence.
  - **Attribution:** claim-level citation coverage, support/correctness, and source appropriateness. Audit whether citations point to retrieved passages, not just to a related document.
  - **Operations:** p50/p95 latency, tokens and model calls per answer, index size, and cost under representative concurrency.
  - **Safety:** leakage, access-control violations, susceptibility to poisoned or instruction-bearing documents, and errors caused by conflicting sources.
  
  Use automated judges as diagnostics, not ground truth. RAGAS separates faithfulness, answer relevance, and context relevance, but its original validation is small and English-only [Es23]. ARES adds calibrated human labels and confidence intervals, while its results also show that evaluation judges may transfer poorly across large domain shifts [Saa23]. For citation support, NLI-based or claim-verification pipelines can help find unsupported statements, but they need human calibration and multilingual validation; methods such as VeriCite and FRONT add evidence extraction or verification stages without proving universal correctness [Qia25c, Hua24g].
  
  Create a fixed, versioned regression suite before tuning. Include native Spanish-authored questions, English and cross-language questions, multi-hop and evidence-dense cases, unanswerable questions, and queries whose relevant sources disagree. Report language- and task-level scores rather than only an aggregate. Where LLM judges are used, compare them with human labels on a representative sample and keep judge model, prompt, and rubric versions with the results.
  
  ### Security, privacy, and access control
  
  Retrieved documents are untrusted input, including scholarly papers and official technical sources. Indirect prompt injection can use natural-language instructions embedded in retrieved content to steer responses or tool use [Abd23]. Corpus-poisoning experiments further show that a small number of targeted documents can manipulate answers in the tested systems, while simple duplicate, perplexity, and query-paraphrase defenses were not reliable [Zou24c]. Recent retrieval-security work also demonstrates that crafted trigger text can make malicious passages rank highly in embedding search; those controlled preprint results are not a production attack-rate estimate, but they show that relevance ranking is not a security boundary [Cha26p].
  
  Implement defenses at system boundaries: restrict and audit corpus writes; quarantine sources with uncertain provenance; preserve source and chunk lineage; enforce user authorization before retrieval; and prevent retrieved content from changing tool permissions. For agents that can take actions, enforce an allowlisted plan and argument policies in runtime code rather than relying on the model to ignore hostile instructions. CaMeL and IPIGuard illustrate such execution-level patterns, with measurable utility and token-cost trade-offs and residual limitations [Deb25, An25].
  
  Privacy requires more than a prompt instruction: avoid retrieving unauthorized material in the first place, minimize sensitive content in logs, define retention and deletion rules, and ensure caches follow the same access boundaries as the underlying documents. Provenance makes an incident auditable; it does not by itself prevent leakage, poisoning, or unsafe generation.
  
  ### Runtime and model adaptation
  
  Optimize serving after measuring the full retrieval-to-answer path. PagedAttention and vLLM address inference memory use and batching, not retrieval quality [Kwo23b]. RAGCache and LMCache show that reusing KV states can reduce repeated prefill work when contexts or prompt prefixes recur, but gains depend on workload locality and cache behavior; cached states are not a knowledge index and do not update model weights [Jin24b, Liu25r]. Benchmark cache-hit rate, p95 latency, memory/storage, and deletion and tenant-isolation behavior before enabling cross-request reuse. The cited serving studies do not establish a universal cost advantage for local versus hosted inference; compare the target hardware, model, embedding, reranking, and traffic together.
  
  Start with RAG for knowledge that must be updateable, attributable, or revocable. Continual pretraining and instruction tuning solve different problems: training can change model behavior, while adding documents to a retrieval store makes information available at inference time without training the base LLM [Fan24b]. Recent scaling experiments on English web data find that retrieval’s gains depend on model size, pretraining exposure, task, and metric, but their setup does not justify a Spanish scholarly-corpus training decision [Sin26h]. Consider fine-tuning only if evaluation exposes persistent behavior or format failures that prompting and retrieval cannot address, and treat it as a separate, versioned experiment. No cited study establishes a JEPA-style LLM objective or a distillation recipe as an improvement for Isabella’s corpus architecture; those should not displace retrieval and governance work without task-specific evidence.
  
  ### Recommended V6 architecture and staged rollout
  
  **Recommendation:** build a source-preserving, versioned corpus with document- and chunk-level provenance; a structure-aware chunk store; parallel Spanish-capable BM25 and dense indexes with metadata and access filtering; rank fusion followed by an optional reranker; and a generation layer that emits evidence-linked claims, validates citations, and abstains when support is missing. Add graph retrieval, adaptive query rewriting, and KV caching only when measured workloads justify their complexity. The corpus is external knowledge for inference, not training data by default.
  
  1. **Define acceptance tests.** Specify Spanish-first and English-capable query classes, source-quality and rights rules, access policies, answer/citation metrics, and latency budgets. Freeze an initial evaluation set before model or index tuning.
  2. **Build the first 200-work corpus.** Select distinct, authoritative works; verify source and access terms; deduplicate versions; record unknowns explicitly; and have a reviewer approve inclusion. Report counts for canonical works, editions, and files separately.
  3. **Make ingestion reproducible.** Preserve source bytes and hashes, parse into structured sections, link chunks to parents, version every transformation, and record index-build configuration. Test repeatability, duplicate detection, and source removal before scaling.
  4. **Establish retrieval baselines.** Compare BM25, dense candidates, and fused ranking on the same Spanish, English, and cross-language test queries. Sweep chunking, retrieval depth, context budget, and reranking; retain the simplest configuration that meets quality and latency targets.
  5. **Add grounded generation and safety gates.** Require citations to retrieved chunk IDs, measure answer correctness and support separately, test abstention, and red-team with malicious, conflicting, and unauthorized documents. Keep tools unavailable to the answering model unless a separately enforced execution policy is required.
  6. **Scale and optimize from telemetry.** Expand toward and beyond 200 works only with quality and rights checks intact; monitor per-language failures and drift. Add graph, cache, local inference, or model adaptation only after a measured bottleneck and regression test justify the change.
  ```
  Relevant References (showing 1-20 of 223):
    [Far26e] r=1.349 - Retrieval‐Augmented Generation for Large Language Models: Evolution, Architectures, Applications, and Challenges (2020–2025) (2026)
    Wiley Interdisciplinary Reviews: Data Mining and Knowledge Discovery
    By Arman Rasool Faridi, ..., and Tabassum Yunus - 5 citations - 10 cit./yr
    Full text X
    Abstract-only summary: This paper synthesizes 91 studies on RAG from 2020–2025, mapping system architectures, design trade-offs, applications, and evaluation challenges.
    + Covers hybrid retrieval, reranking, chunking, multilingual retrieval, provenance, security, and deployment—closely aligned with the architecture review.
    + Highlights evaluation beyond answer accuracy, including faithfulness, attribution, efficiency, and prompt-injection resilience.
    + Recommends reproducibility-oriented reporting through RAG Cards.
    • It is a literature review rather than a primary implementation study or comparative benchmark.
    [Ene25] r=1.292 - MMTEB: Massive Multilingual Text Embedding Benchmark (2025)
    ArXiv
    By K. Enevoldsen, ..., and Niklas Muennighoff - 244 citations - 131 cit./yr
    Full text ✓
    Full text summary: This paper introduces MMTEB, a multilingual benchmark and evaluation toolkit for comparing text embedding models across more than 500 tasks in over 250 languages.
    + Its task-level multilingual results can help select and regression-test embedding models for Spanish-first retrieval rather than relying on English-only rankings.
    + Versioned model results, task metadata, and runtime reporting offer useful patterns for a reproducible local embedding evaluation harness.
    • Spanish is included, but the reported results do not establish Spanish-specific performance for Isabella’s retrieval workload.
    • Benchmark datasets have varied provenance and licenses, so inclusion does not replace checking rights and origins for any adopted data.
    − It evaluates embeddings, not RAG architecture, citation faithfulness, or the quality of a knowledge corpus.
    [Gao23d] r=1.264 - Enabling Large Language Models to Generate Text with Citations (2023)
    Conference on Empirical Methods in Natural Language Processing, pp. 6465-6488
    By Tianyu Gao, ..., and Danqi Chen - 1145 citations - 318 cit./yr
    Full text ✓
    Full text summary: This paper introduces ALCE, a reproducible benchmark for evaluating retrieval-and-generation systems on answer correctness, fluency, and citation support.
    + Its separate correctness and citation metrics help evaluate whether Isabella’s answers are both right and traceably supported.
    + Experiments show retrieval quality and answer synthesis are distinct bottlenecks; code and benchmark data are publicly available.
    • The benchmark’s NLI-based citation scores have known limits, including difficulty judging partial support.
    − Evaluation uses English Wikipedia and web data, so it does not directly validate Spanish-first or multilingual retrieval.
    [Bro25] r=1.236 - A Systematic Literature Review of Retrieval-Augmented Generation: Techniques, Metrics, and Challenges (2025)
    ArXiv
    By Andrew Brown, Muhammad Roman, Barry Devereux - 115 citations - 82 cit./yr
    Full text ✓
    Full text summary: This paper systematically maps 128 highly cited RAG studies from 2020–May 2025, synthesizing system designs, evaluation practices, and reported challenges without conducting new experiments or a meta-analysis.
    + Its synthesis supports testing hybrid lexical+dense retrieval, reranking, structure-aware chunking, and selective retrieval rather than assuming one pipeline fits all.
    + It highlights evaluation beyond answer overlap: retrieval quality, claim-level citation support, abstention, safety, latency, and cost.
    • Citation-based inclusion, English-only coverage, and heterogeneous studies make this a useful map of influential work, not a comprehensive or comparative evidence ranking.
    − It offers little Spanish or cross-lingual evidence and no systematic guidance on licensing, embedding-model choice, or a reproducible ingestion specification.
    [Es23] r=1.236 - RAGAs: Automated Evaluation of Retrieval Augmented Generation (2023)
    ArXiv
    By Shahul Es, ..., and S. Schockaert - 1653 citations - 507 cit./yr
    Full text ✓
    Full text summary: This paper introduces Ragas, a reference-free framework for diagnosing RAG systems by scoring answer faithfulness, answer relevance, and retrieved-context relevance.
    + Its three metrics help separate grounding, responsiveness, and retrieval-context problems during iterative system evaluation.
    + In a small English Wikipedia study, faithfulness scores matched human pairwise preferences well (0.95 accuracy).
    • “Reference-free” avoids reference answers but still relies on prompted LLM judgments and embedding similarity.
    − Evidence is limited to 50 English Wikipedia pages; context relevance was weaker (0.70 preference accuracy), especially on longer contexts.
    [Lon24] r=1.236 - A large-scale audit of dataset licensing and attribution in AI (2024)
    Nature Machine Intelligence, pp. 975 - 987
    By Shayne Longpre, ..., and Sara Hooker - 166 citations - 69 cit./yr
    Full text ✓
    Full text summary: This paper audits provenance and licensing records for 1,858 AI text datasets and releases a searchable collection and tools for tracing sources, creators, licences, and reuse.
    + Its provenance schema offers a concrete model for recording source-level lineage, licence evidence, attribution, language, and transformations in an auditable ingestion pipeline.
    + It documents substantial licence omissions and misclassification on major dataset platforms, supporting independent verification rather than trusting aggregator labels.
    • The audit covers instruction- and alignment-tuning datasets, not scholarly-reference corpora or RAG ingestion; applying its schema to Isabella requires adaptation.
    − Licence assessments are best-effort, not legal advice; source-material rights can remain uncertain even when a dataset lists a licence.
    [Abd23] r=1.180 - Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection (2023)
    Proceedings of the 16th ACM Workshop on Artificial Intelligence and Security
    By Sahar Abdelnabi, ..., and M. Fritz - 3064 citations - 795 cit./yr
    Full text ✓
    Full text summary: This paper demonstrates how instructions hidden in retrieved or otherwise processed content can manipulate LLM applications, including their outputs and tool/API use.
    + Directly informs corpus security: treat retrieved documents as untrusted data, not instructions, and keep tool authorization outside the model.
    + Concrete demonstrations include poisoned web content affecting Bing Chat and attacks on synthetic assistants with search, email, and memory tools.
    • Its security implications apply to RAG ingestion and runtime design, though the study is broader than scholarly knowledge-corpus retrieval.
    − Demonstrations are mainly qualitative and context-dependent; the paper establishes neither attack prevalence nor reliable, experimentally validated defenses.
    [Shu26c] r=1.180 - From knowledge retrieval to generation: a comprehensive study of RAG's architectures, evolution, and applications (2026)
    Artificial Intelligence Review
    By Xiao-Ling Shu, ..., and Shu-Jie Han
    Full text X
    Abstract-only summary: This paper surveys RAG architectures and their evolution, evaluation, applications, deployment constraints, and security risks.
    + Its coverage directly maps to the review’s RAG, evaluation, deployment, and retrieved-content security priorities.
    + It discusses benchmarks and stress-testing protocols, potentially helping identify evaluation approaches for the architecture.
    • As a survey, it synthesizes the field rather than reporting a new implementation or comparative experiment.
    [Pen25b] r=1.180 - FineWeb2: One Pipeline to Scale Them All - Adapting Pre-Training Data Processing to Every Language (2025)
    ArXiv
    By Guilherme Penedo, ..., and Thomas Wolf - 238 citations - 157 cit./yr
    Full text ✓
    Full text summary: This paper develops and evaluates a language-adaptive pipeline for filtering, deduplicating, and rebalancing web text for LLM pretraining, and releases the resulting multilingual FineWeb2 dataset and code.
    + Its language-specific filtering and deduplication choices, rebalancing method, and released code offer concrete ideas for a reproducible multilingual ingestion pipeline.
    • FineWeb2 may supply candidate multilingual documents, but it is web-pretraining data rather than a curated scholarly or technical-reference corpus.
    • Spanish is included, but the paper’s ablations and evaluations do not establish Spanish-specific corpus quality.
    − The work evaluates pretraining, not RAG retrieval, citation faithfulness, or knowledge-base performance; adding documents to Isabella would not train its base model.
    − Web-source quality and rights remain concerns: the authors report domain concentration in many language–script pairs, and the dataset license does not establish rights for every underlying document.
    [Kwo23b] r=1.180 - Efficient Memory Management for Large Language Model Serving with PagedAttention (2023)
    Proceedings of the 29th Symposium on Operating Systems Principles
    By Woosuk Kwon, ..., and I. Stoica - 11591 citations - 3510 cit./yr
    Full text ✓
    Full text summary: This paper introduces PagedAttention and the vLLM serving system, using block-based KV-cache allocation and sharing to improve GPU memory use and LLM inference throughput.
    + Its memory management, prefix sharing, and batching techniques inform the inference layer of a knowledge-serving runtime.
    + The authors report 2–4× higher throughput at comparable latency on their tested workloads and hardware.
    − It does not address corpus ingestion, retrieval quality, citations, or knowledge architecture; its performance claims are hardware- and workload-dependent.
    [Saa23] r=1.180 - ARES: An Automated Evaluation Framework for Retrieval-Augmented Generation Systems (2023)
    ArXiv
    By Jon Saad-Falcon, ..., and Matei Zaharia - 607 citations - 194 cit./yr
    Full text ✓
    Full text summary: This paper presents ARES, a framework that evaluates RAG retrieval context, answer faithfulness, and answer relevance using trained judges calibrated with a small human-labeled set.
    + Its component-level scores and confidence intervals can help compare retrieval, preprocessing, and generation choices reproducibly.
    + ARES outperformed several evaluation baselines in the tested settings while using fewer human annotations than a sampled-annotation approach.
    • The authors recommend roughly 150 or more human-labeled examples; synthetic-data generation and judge training also require substantial compute.
    − Experiments are English-only, and judge transfer weakened on larger domain shifts, so Spanish-first deployment needs in-domain validation.
    − Faithfulness checks grounding in supplied context; ARES does not itself verify citation attribution or source provenance.
    [Wal25c] r=1.180 - Correctness is not Faithfulness in Retrieval Augmented Generation Attributions (2025)
    Proceedings of the 2025 International ACM SIGIR Conference on Innovative Concepts and Theories in Information Retrieval (ICTIR)
    By Jonas Wallat, ..., and Avishek Anand - 72 citations - 50 cit./yr
    Full text ✓
    Full text summary: This paper distinguishes citation correctness—whether a source supports a claim—from citation faithfulness—whether retrieved evidence genuinely influenced the generated claim—and tests for post-rationalized citations in RAG.
    + Its evaluation framing directly informs governed RAG: assess citation faithfulness separately from support, relevance, and coverage.
    + An intervention-based test found relevant-but-uncited documents were later cited in 57% of cases, illustrating a concrete attribution risk.
    • The authors propose counterfactual tests: changing cited evidence should affect claims, while irrelevant additions should not alter attribution.
    • Code and parameters are available under CC BY 4.0 at https://github.com/jwallat/RAG-attributions.
    − Evidence is preliminary: one model and dataset, and the insertion test is only a proxy; it does not establish internal causal influence.
    [Gao23c] r=1.152 - Retrieval-Augmented Generation for Large Language Models: A Survey (2023)
    ArXiv
    By Yun-Fan Gao, ..., and Hao-Fen Wang - 4933 citations - 1625 cit./yr
    Full text ✓
    Full text summary: This paper surveys more than 100 RAG studies, organizing system designs and methods across indexing, retrieval, generation, augmentation, and evaluation.
    + Useful design map covering chunking, hybrid sparse/dense retrieval, query rewriting, reranking, metadata, and evaluation dimensions.
    + Connects RAG’s updateable external knowledge to fine-tuning’s different role, supporting clear architecture boundaries.
    • It catalogs options rather than experimentally identifying an optimal pipeline; cited evidence varies in maturity.
    − Limited implementation guidance on Spanish-first retrieval, licensing, governance, security, and production cost; consult targeted sources for these requirements.
    [Ma23] r=1.152 - Query Rewriting in Retrieval-Augmented Large Language Models (2023)
    Conference on Empirical Methods in Natural Language Processing, pp. 5303-5315
    By Xin-Bei Ma, ..., and Nan Duan - 212 citations - 54 cit./yr
    Full text ✓
    Full text summary: This paper tests a Rewrite–Retrieve–Read pipeline that rewrites questions before retrieval, using either a prompted LLM or a task-trained rewriter with a frozen reader.
    + Rewriting generally improves QA over direct retrieval on tested tasks, supporting it as a separately measurable stage in a RAG pipeline.
    + The trained rewriter uses reader feedback and retrieval answer-hit signals, illustrating how to optimize rewriting for a specific retriever–reader setup.
    + It measures retrieval answer-hit rates alongside final QA accuracy, showing that retrieval gains do not necessarily translate into equal answer gains.
    − Experiments use Bing and English QA benchmarks; the paper does not establish results for a governed scholarly corpus, multilingual retrieval, or provenance and security requirements.
    [Deb25] r=1.124 - Defeating Prompt Injections by Design (2025)
    2026 IEEE Conference on Secure and Trustworthy Machine Learning (SaTML), pp. 587-618
    By Edoardo Debenedetti, ..., and Florian Tramèr - 640 citations - 361 cit./yr
    Full text ✓
    Full text summary: This paper presents CaMeL, a system-layer design for protecting tool-using LLM agents by separating trusted planning from untrusted retrieved content and enforcing provenance-aware policies on tool actions.
    + Offers a concrete pattern for treating retrieved documents as untrusted and restricting how their contents can influence actions or reach recipients.
    • Evaluates agent-task security, not RAG retrieval, scholarly-corpus quality, or citation faithfulness.
    • The approach requires instrumented tools and maintained policies; its reported token overhead is substantial, and task utility falls somewhat.
    [Abi25] r=1.124 - Evaluating Lexical, Dense, and Hybrid Retrieval Pipelines for RAG (2025)
    2025 IEEE Pune Section International Conference (PuneCon), pp. 1-6
    By S. Abirami, ..., and M. K. Gajendran - 4 citations - 3.8 cit./yr
    Full text X
    Abstract-only summary: This paper compares lexical, dense, hybrid, and reranked retrieval pipelines for RAG, measuring ranking quality alongside runtime and memory on Natural Questions.
    + It reports dense retrieval outperforming BM25, while HNSW preserves retrieval quality with little overhead.
    + Hybrid reciprocal-rank fusion nearly maximizes recall at 100, but improves ranking accuracy only modestly.
    + Cross-encoder reranking achieves the best reported effectiveness, at over 50 times dense retrieval’s runtime.
    • The evaluation uses one benchmark, Natural Questions, so its results do not establish performance for Spanish-first or multilingual corpora.
    [Mue22c] r=1.124 - MTEB: Massive Text Embedding Benchmark (2022)
    Conference of the European Chapter of the Association for Computational Linguistics, pp. 2006-2029
    By Niklas Muennighoff, ..., and Nils Reimers - 1277 citations - 303 cit./yr
    Full text ✓
    Full text summary: This paper introduces MTEB, an open benchmark for comparing text-embedding models across eight tasks, 58 datasets, and 112 languages.
    + Its task-level results show that strong semantic-similarity scores do not guarantee strong retrieval, supporting evaluation on Isabella’s actual use cases.
    + The code, datasets, and leaderboard offer a reproducible starting point for comparing embedding models and tracking quality, speed, and storage trade-offs.
    • MTEB evaluates embeddings, not end-to-end RAG quality, citation faithfulness, corpus governance, or production performance.
    − Its retrieval datasets are English-only, so it does not identify the best embedding model for Spanish scholarly retrieval.
    [Cir26] r=1.124 - Benchmarking Google Embeddings 2 against Open-Source Models for Multilingual Dense Retrieval and RAG Systems (2026)
    ArXiv
    By S. Cirillo, ..., and Giandomenico Solimando - 1 citations - 1.6 cit./yr
    Full text ✓
    Full text summary: This paper benchmarks six dense embedding models on selected BEIR datasets and a synthetic Italian retrieval corpus, including latency and chunking experiments.
    + On its Italian benchmark, local multilingual E5 nearly matches hosted Google embeddings while showing much lower measured CPU latency.
    + Its SHA-256-keyed embedding cache and published benchmark code offer practical ideas for reproducible, resumable indexing.
    • For this short-passage corpus, retrieval mostly plateaus by 32-token chunks; semantic segmentation helps chiefly at 16 tokens, so results may not transfer to scholarly documents.
    − It does not evaluate Spanish, generated-answer or citation quality, hybrid retrieval, reranking, or approximate indexing; its narrow benchmark offers limited evidence for a Spanish-first RAG design.
    [Sin26h] r=1.124 - To Memorize or to Retrieve: Scaling the Interaction Between Pretraining and Retrieval (2026)
    Unknown Journal
    By Karan Singh, ..., and Steven Y. Feng - 2 citations - 2.7 cit./yr
    Full text ✓
    Full text summary: This paper experimentally measures how retrieval-store size and source interact with model scale and pretraining exposure across QA and reasoning tasks, using OLMo-2-based models up to 3B parameters.
    + Finds retrieval gains are front-loaded: median models reach 91% of their largest measured gain at about one retrieval token per model parameter.
    + Shows reusing pretraining data retains 72–92% of held-out retrieval gains for tested larger models, informing corpus novelty decisions.
    • Retrieval’s effect depends on task and metric: smaller models gain more in gold-answer likelihood, while larger, more-pretrained models gain more in decision accuracy.
    − Evidence comes from English web data and one fixed retriever, chunking, and top-five setup; it does not validate multilingual or production architecture choices.
    [Jin24b] r=1.124 - RAGCache: Efficient Knowledge Caching for Retrieval-Augmented Generation (2024)
    ACM Transactions on Computer Systems, pp. 1 - 27
    By Chao Jin, ..., and Xin Jin - 196 citations - 73 cit./yr
    Full text ✓
    Full text summary: This paper presents RAGCache, a serving system that reuses prefix-dependent LLM KV-cache states and overlaps retrieval with generation to reduce RAG latency.
    + Its prefix-aware, multi-tier cache and load-controlled retrieval–generation overlap offer concrete runtime optimizations; reported gains reach 4× lower TTFT and 2.1× higher throughput.
    + The prototype builds on vLLM and Faiss, making its design relevant to implementation choices for a RAG serving stack.
    • Performance results come from selected workloads and hardware; gains depend on document reuse, cache capacity, request load, and retrieval settings.
    − It addresses serving latency, not corpus ingestion, governance, multilingual retrieval, citation faithfulness, or answer quality.

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
