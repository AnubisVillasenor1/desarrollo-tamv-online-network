# Undermind import — verification record

**Audit date:** 2026-12-15  
**Branch:** `research/undermind-library-import-2026-12-15`  
**Pull request:** [#13 — Import Undermind research library into TAMV](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/13)

## Data-level checks completed

The following checks were run by re-reading the files from the GitHub branch, parsing the JSON/CSV, and checking record-level invariants.

| Check | Result |
|---|---:|
| JSON bibliography records | 633 |
| Duplicate composite keys (`workspace_id + cite_key`) | 0 |
| Bibliography records with DOI | 583 |
| Records missing required cite key, title, workspace ID or source category | 0 |
| Records with DOI but without DOI URL | 0 |
| Curated folder membership rows | 480 |
| Unique curated folder cite keys | 476 |
| Source documents inventoried | 64 |
| Source documents copied | 62 |
| Documents with automated credential-pattern redaction | 10 |
| Documents withheld for privacy review | 2 |
| Deep-search reports imported | 28 |
| Key implementation/index files re-read from branch | 8 |

Files checked included `app/estudio/page.tsx`, `app/estudio/biblioteca/page.tsx`, `app/estudio/biblioteca/library.css`, `research/undermind/library/references-index.json`, `research/undermind/library/folder-membership-index.csv`, `research/undermind/source-file-index.csv`, `research/undermind/README.md` and the root `README.md`.

## Verification not completed

- **Build, strict TypeScript and test suite:** not executed in a local runtime during this import.
- **GitHub Actions:** the GitHub connector returned no Actions workflow runs associated with the inspected pull-request head at the time of check.
- **Vercel:** the available status checks returned `failure` with Vercel target URLs identifying `build-rate-limit`. This is a deployment/build-quota blocker; it is not evidence that the new route compiled or was deployed.
- **Live-route verification:** not established. The public Vercel route must not be treated as live until a valid deployment is completed and its deployment URL is inspected.
- **Secret and licence audit:** automated redaction was applied to ten imported documents, but a full secret scan and licence review still need to pass in the repository's normal CI.

## Privacy and rights

The personal CV and private correspondence were not copied into the public repository. PDF availability was imported only as metadata; third-party paper PDFs were not redistributed. The main folder tree was paginated across the exposed folder listing. The secondary workspace bibliography contains the references surfaced in the top 20 of each of its nine completed searches and is explicitly not represented as an exhaustive global Undermind export.

## Release gate

Do not merge or claim production readiness solely because the migration files are present. Require: a successful production build, strict typecheck, test suite, secret scanning, licence checks, review of automated redactions and a valid Vercel preview/deployment. Preserve the distinction:

`IMPORTED ≠ BUILT ≠ TESTED ≠ DEPLOYED ≠ INDEPENDENTLY VERIFIED`.
