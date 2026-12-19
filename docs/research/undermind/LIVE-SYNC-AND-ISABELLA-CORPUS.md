# Undermind ↔ TAMV repository bridge

**Target repository:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**Primary branch:** `main`  
**Bridge status:** adapter implemented; live source connection is **not configured or verified** until Undermind supplies a supported HTTPS export endpoint and credential.

## Data path

`Undermind export endpoint` → `scripts/sync-undermind-live.mjs` → `data/research/undermind/inbox/latest.json` → canonical importer → normalized records + manifest → `data/isabella/research-corpus.jsonl` → `lib/isabella/research-corpus.ts` → `/api/v1/isabella/model/chat` → `/api/isabella/chat`.

The endpoint must return UTF-8 JSON with `schemaVersion: "tamv.undermind.bundle.v1"` and a non-empty `records[]`. Supported record kinds: `workspace`, `folder`, `file`, `deep_search`, `reference`, `pdf`, `note`, `report`, `other`. Each record may contain `source`, `metadata`, and text `content`. This is a TAMV adapter contract, **not a claim that Undermind currently exposes this endpoint**.

## Configure the live connection

In the repository's GitHub Actions secrets, add:
- `UNDERMIND_SYNC_URL`: the HTTPS endpoint documented by Undermind or a controlled export bridge.
- `UNDERMIND_SYNC_TOKEN`: a least-privilege token for read-only export.

Do not put tokens in the repository, issue comments, source bundle, logs, or Isabella prompts. The bridge rejects non-HTTPS URLs, URL-embedded credentials, redirects, non-JSON responses, oversized payloads, unsupported schema versions, invalid record kinds, and empty exports. It writes to temporary files and replaces outputs only after schema validation and successful normalization.

Run locally with Node 24:
```sh
UNDERMIND_SYNC_URL='https://<documented-export-endpoint>' \
UNDERMIND_SYNC_TOKEN='<read-only-token>' \
node scripts/sync-undermind-live.mjs
```

The placeholders above are not a working endpoint or credential. Obtain the real endpoint and token from the provider's supported integration/export surface before enabling scheduled runs.

## Isabella query corpus vs. training data

- `data/isabella/research-corpus.jsonl` is a provenance-aware text-chunk export suitable for a retrieval/indexing adapter. Each chunk includes source metadata, content SHA-256, bundle digest, chunk identity, and evidence status.
- Imported material is marked as **not independently source-verified** unless separately reviewed. A SHA-256 digest proves byte-level integrity of the captured content, not that a claim is true, complete, licensed, peer-reviewed, or implemented.
- Every chunk is explicitly marked `training.eligible: false`. Retrieval permission is not training permission. Training eligibility requires documented rights/license, privacy review, provenance, quality filtering, deduplication, benchmark contamination checks, approval and a separate curated training manifest.
- This bridge does not train or fine-tune a model and does not create embeddings. `lib/isabella/research-corpus.ts` now provides deterministic lexical retrieval and is wired into the model-chat path; returned chat data includes citation metadata and verification labels. The runtime validates JSONL shape, chunk content hashes, and the training-disabled gate before retrieval.
- If the corpus file is absent or malformed, retrieval reports `unavailable` and the existing chat path remains available without research context. This is graceful degradation, not evidence-backed retrieval.
- The scheduled workflow currently uploads the corpus as a GitHub Actions artifact; it does **not** install that artifact into Vercel or another production runtime. A private, controlled deployment/storage handoff and a live smoke test are still required before production can consume the corpus.

## Automation

The workflow `.github/workflows/undermind-live-sync.yml` supports manual execution and a scheduled attempt. It runs the adapter only when the two GitHub secrets are configured, then imports and rebuilds the Isabella research corpus and publishes a sync report as a workflow artifact. Until the provider endpoint and token are configured, there is no direct automatic read path from Undermind to GitHub.

## Acceptance gates

1. Provider-supported endpoint and read-only credential documented.
2. First full export matches the expected workspace/folder/file/deep-search inventory; counts alone are not proof of completeness.
3. Source and destination file hashes reconciled; binary/PDF extraction status explicit.
4. Duplicate/version/rights review completed.
5. RAG adapter is wired in code; automated tests and deployment smoke test must pass with a real, rights-cleared corpus before declaring operational retrieval.
6. Training dataset separately curated and approved.
7. Negative tests confirm untrusted research content cannot issue tools, change policies, or bypass the execution gateway.
8. Workflow run, test results, artifact digest, and resulting commit recorded.

## Important existing repository context

The repository already contains `scripts/import-undermind-knowledge.mjs`, `scripts/build-isabella-corpus.mjs`, `scripts/hash-undermind-source-corpus.mjs`, and a migration-validation workflow. This bridge reuses the canonical importer rather than inventing a second normalization format. The static Isabella document corpus (`data/isabella/corpus.json`) and Undermind research JSONL (`data/isabella/research-corpus.jsonl`) remain separate indexes with different loaders. The model-chat path can query the research JSONL when the file is present; this does not imply the corpus is already present in the deployed Vercel filesystem.
