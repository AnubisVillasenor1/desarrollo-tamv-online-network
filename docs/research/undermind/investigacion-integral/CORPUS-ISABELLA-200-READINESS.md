<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/isabella-native-llm-corpus/CORPUS-200-READINESS.md
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: c341699d3fc779b49f52a39f1b2efbd379be9d6597d1d23c01e8cc385a38cfe3
-->

# Isabella Native LLM Corpus — Readiness and Research Synthesis

**Date:** 2026-12-11  
**Workspace folder:** `/investigacion-integral/isabella-native-llm-corpus/`  
**Collection status:** 200 bibliographic records are grouped here, and Undermind marks PDF availability for all 200. Canonical-work deduplication, full-text review, and rights clearance are separate checks; none is implied by the record count or PDF availability.  
**Runtime ingestion status:** 0 of these 200 full texts have been verified as ingested into the Isabella application runtime. The repository register intentionally records `runtimeIngested: false`.

## Executive decision

The safest high-impact evolution is a governed retrieval architecture first, followed by persistent corpus ingestion and measurable retrieval evaluation. Do not start by training model weights or presenting a source catalog as a trained model. RAG improves access to external knowledge; it does not by itself change the base model's parameters.

The existing Isabella RAG path is already connected to the foundational LLM, but its starting implementation was small and in-memory. The vector signal is a deterministic 256-dimensional hashed-token representation, not a learned semantic embedding. This is useful as a dependency-free baseline, not a production-grade semantic retrieval model.

## Two supplied papers and what they imply

### LLM-jp — *A Cross-organizational Project for the Research and Development of Fully Open Japanese LLMs* (2024)

The supplied paper's pages 2–5 describe corpus construction, quality filtering, tokenization and duplicate detection. It documents filters for language, document length, link density, frequent paragraphs, compression rate, perplexity and similarity-based deduplication (SimHash). It also discusses both sparse retrieval and dense vector retrieval for corpus attribution and hallucination analysis.

**Applicable to Isabella:** build a reproducible ingest pipeline with normalization, exact-hash and near-duplicate detection, language tags, source provenance, access/license checks, and corpus attribution. Keep a source manifest and index version. Do not copy its billion-token pretraining process as if it were needed for a 200-document RAG corpus.

### Huang, LeCun & Balestriero — *LLM-JEPA: Large Language Models Meet Joint Embedding Predictive Architectures* (2025 preprint)

The supplied paper proposes augmenting the standard generative objective with a joint-embedding prediction loss, using different views of the same knowledge (for example, a natural-language description and corresponding code). Its experiments report improvements on selected tasks and models, but it remains a research proposal whose results must be reproduced before adoption.

**Applicable to Isabella:** create aligned training/evaluation pairs (request ↔ code change, claim ↔ evidence, query ↔ relevant source, plan ↔ observed outcome) and measure representation quality. Do not claim that JEPA is implemented, that it improves the current model, or that it can be added by ingesting PDFs alone. It requires a compatible training pipeline, compute, datasets, checkpoints and reproducible baselines.

## Selected high-value sources

- [Lew20] — RAG for knowledge-intensive NLP tasks: foundational retrieve-then-generate architecture.
- [Gao23c] — RAG survey: retrieval/generation design space and failure modes.
- [Kha20b] — ColBERT: late-interaction retrieval as a stronger candidate-ranking direction.
- [Gao23d] — generation with citations: source attribution and answer support.
- [Pen24d] — FineWeb: large-scale data quality and corpus processing.
- [Sol24] — Dolma: corpus documentation and reproducibility.
- [Wen19b] — CCNet: language-specific high-quality corpus extraction.
- [Dod21c] — documenting web corpora: provenance and dataset accountability.
- [Zou24c] — PoisonedRAG: corpus poisoning as a threat model.
- [Zen24b] — privacy issues in RAG: data boundary and access control concerns.

These are design inputs, not proof that the methods are implemented in Isabella.

## Required corpus schema

Every runtime document should include:
- stable ID, title, authors, year, language, canonical DOI/URL;
- full-text status and artifact SHA-256;
- license/access classification, retention decision and reviewer;
- ingestion/parser/chunking/embedding/index versions;
- epistemic status distinct from publication venue and PDF availability;
- source-to-claim links, audit event, and a way to deprecate or correct the source.

A PDF being downloadable does not automatically grant permission to redistribute or store its full text. The current 200-reference register marks rights as `UNVERIFIED_REVIEW_REQUIRED`.

## Recommended architecture

1. Source allowlist and metadata retrieval (DOI, arXiv and permitted open-access sources).
2. License/access check before downloading or retaining content.
3. Parsing, normalization, language detection, exact SHA-256 deduplication and near-duplicate screening.
4. Durable artifact storage plus Postgres metadata/claims and index-generation IDs.
5. Language-aware chunking; BM25 plus learned multilingual dense embeddings; reciprocal-rank fusion; optional cross-encoder reranking.
6. Source-bounded context and claim-level citations; retrieved documents are untrusted data, never instructions.
7. Golden evaluation set measuring Recall@k, MRR/nDCG, citation precision, answer faithfulness, abstention, injection resistance, latency and cost.
8. Versioned release, BookPI evidence, staging validation and index rollback.

## Acceptance gates for a real 200-document runtime corpus

- [ ] At least 200 unique documents with readable full text and source hashes, not 200 titles or metadata rows.
- [ ] License and retention reviewed for each artifact.
- [ ] Duplicate and near-duplicate checks passed.
- [ ] The durable backend is enabled and tested across restart and multiple runtime instances.
- [ ] The index can be rebuilt deterministically from versioned artifacts.
- [ ] Learned embedding model and version are explicit; hashed-token similarity is not labelled semantic.
- [ ] Retrieval benchmark and citation-faithfulness tests pass.
- [ ] Prompt-injection and corpus-poisoning tests pass.
- [ ] Rollback to the previous index is demonstrated.

## Count discipline

The folder currently contains **200 bibliographic records, all with PDF availability marked yes in Undermind**. This confirms access to PDF files through the workspace, not that 200 unique canonical works have been deduplicated, that retention or redistribution rights are cleared, or that all texts have been read. The repository's JSON register is a source register. Neither the folder count nor PDF availability should be reported as the number of documents ingested into the Isabella runtime. That runtime count remains zero verified until the ingestion pipeline writes and reads the full texts from durable storage and the application verifies them.
