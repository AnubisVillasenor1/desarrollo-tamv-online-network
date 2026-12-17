# Undermind → TAMV knowledge migration

The importer processes a JSON bundle assembled/exported from Undermind. It does not yet connect directly to Undermind automatically. Inventory discovery is not completed content migration.

## Inventory snapshot (2026-12-17)

| Workspace | ID | Files reported | Deep searches |
|---|---|---:|---:|
| TAMV Online Network — Investigación científica aplicada y evolución de producción | 35383148-1cf7-4662-8e78-a2ce27051a53 | 11 | 19 |
| TAMV Online Network — investigación profunda de licenciamiento híbrido, IP y gobernanza | 5a993225-4386-4dcd-918d-518f6c8ad5e4 | 59 | 9 |
| **Total** | 2 workspaces | **70** | **28** |

The first workspace reports folder paper counts of 260, 11, 6, 11, 7 and 200. These may overlap and are not a unique-reference count. The second workspace's full reference inventory has not yet been enumerated.

## Bundle contract

```json
{"schemaVersion":"tamv.undermind.bundle.v1","source":{"system":"Undermind","accountLabel":"Primary"},"records":[{"kind":"reference","source":{"workspaceId":"...","path":"/folder","citeKey":"Abc24","url":"..."},"metadata":{"title":"Paper","authors":["Author"],"year":2024,"doi":"10.xxxx/example","license":"CC BY 4.0"},"content":"abstract/report/document text"}]}
```

Kinds: workspace, folder, file, deep_search, reference, pdf, note, report, other.

Run: `pnpm undermind:import --input ./undermind-export.json --out ./data/research/undermind/imported`; use `--dry-run` first. The importer writes JSONL plus a SHA-256 manifest, duplicate candidates, and verification caveats. It retains duplicate source records and never mutates Undermind.

A PDF is migrated only when its actual bytes are in TAMV and hashed. A URL is metadata, not a transferred file. License strings remain unverified; no license is inferred. Hashing does not establish source authenticity, completeness, legal rights, or correctness.

## Acceptance gates
1. Enumerate all workspaces, folders, files, deep searches, references and available PDF links.
2. Export in bounded pages, preserving workspace ID, path, cite key and source URL.
3. Transfer only accessible content permitted by rights/terms; hash actual file bytes.
4. Reconcile source and destination counts and report inaccessible, skipped, failed and unverified items.
5. Run tests, dry-run and hash checks before committing the corpus.
6. Keep all source workspaces unchanged.

## Status — partial migration recorded

The feature branch now contains:
- 69 source text documents from the two Undermind workspaces, preserving source workspace IDs and paths in front matter;
- all 28 deep-search reports, with source paths and workspace links;
- reference-list snapshots for 495 folder entries and bibliographic metadata lookups for those entries;
- metadata lookups for 239 top-ranked deep-search reference entries. These overlap folder records and one another; they are not unique-work counts;
- a metadata-only record for the source PDF whose bytes could not be retrieved;
- an import CLI, unit tests, an inventory snapshot and migration documentation.

**Validation:** GitHub Actions run [50111142669](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions/runs/50111142669) passed the importer syntax check and targeted unit tests. At last check, full repository CI was queued and CodeQL was still running. Vercel preview checks failed because of the account's build-rate limit, not a reported application compilation result.

The 495 and 239 figures are record counts, not unique scholarly-work counts. PDF byte transfer, SHA-256 of actual PDF bytes, source/destination unique-reference reconciliation, license-rights review, full result-set export for all searches and production deployment remain pending. Source workspaces have not been modified.