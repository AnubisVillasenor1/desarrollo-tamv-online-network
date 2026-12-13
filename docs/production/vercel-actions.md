# Vercel Actions (manual automation)

`/.github/workflows/vercel-actions.yml` groups five opt-in operations behind
`workflow_dispatch`. It does not run on push or pull request, and it never
prints secret values.

## Operations

| Operation | Action | Purpose |
| --- | --- | --- |
| `deploy-preview` | `nexterias/actions-vercel` | Deploy the default branch to a preview environment. |
| `deploy-production` | `nexterias/actions-vercel` | Deploy to production. Requires `confirm_production=DEPLOY` and the `production` GitHub environment. |
| `sync-public-env` | `HackzCompany/vercel-env-push-action` | Push only `APP_URL` and `BETTER_AUTH_URL` as plain values. It does not push credentials, `DATABASE_URL`, tokens or private keys. |
| `generate-embeddings` | `PieterDePauw/mdx-embeddings-actions` | Write documentation embeddings to a dedicated vector database. |
| `ai-release-notes` | `vercel/ai-action` | Generate a non-authoritative draft for the workflow summary. |

The Turborepo cache action is wired into `ci.yml` but only runs when a
`turbo.json` pipeline exists. This repository does not use Turborepo today, so
the step is inert.

## Repository variables

Set these in **Settings → Secrets and variables → Actions → Variables**:

| Variable | Used by | Notes |
| --- | --- | --- |
| `VERCEL_PROJECT_ID` | deploy | Exact Vercel project ID. Do not guess it. |
| `VERCEL_PROJECT_NAME` | env sync | Exact project name used by the Vercel API. |
| `VERCEL_ORG_ID` | deploy, env sync | Team ID (`team_...`) that owns the project. |
| `APP_URL` | env sync | Canonical HTTPS origin, without a path. |
| `BETTER_AUTH_URL` | env sync | Canonical HTTPS origin accepted by Better Auth. |
| `AI_GATEWAY_MODEL` | AI draft | Exact provider/model ID available in Vercel AI Gateway. |

## Repository secrets

| Secret | Used by | Notes |
| --- | --- | --- |
| `VERCEL_TOKEN` | deploy, env sync | Project-scoped Vercel token. |
| `AI_GATEWAY_API_KEY` | AI draft | Server-side key; never `NEXT_PUBLIC_*`. |
| `OPENAI_API_KEY` | embeddings | Scoped key for the embeddings provider. |
| `EMBEDDINGS_DATABASE_URL` | embeddings | Dedicated vector database. Never the membership or production `DATABASE_URL`. |

The preflight job checks that the names exist for the selected operation and
fails closed. It reports only the missing variable or secret names.

## Safety boundaries

- Every external action is pinned to a full 40-character commit SHA.
- Production deploys require the literal `DEPLOY` confirmation and should also
  use a protected GitHub environment with required reviewers.
- Env sync pushes only public URLs with `env_type: plain`; it never writes
  encrypted values or secrets.
- Embeddings write to `EMBEDDINGS_DATABASE_URL`, a separate database, because
  the action mutates the target schema. Use a disposable or staging vector
  database until the schema is reviewed.
- AI output is an untrusted draft. It is not a certification, audit, release
  approval or deployment evidence.
- The workflow does not prove that Vercel served the new build. Verify the
  deployment URL and commit SHA separately.

## Known limitations

- GitHub Actions is currently blocked on this repository by account billing, so
  these jobs cannot execute until that is resolved.
- `HackzCompany/vercel-env-push-action@v4.0` declares `node16`; GitHub may
  require a maintained replacement in the future.
- `PieterDePauw/mdx-embeddings-actions@v.0.0.9-alpha` is an alpha action and
  expects the `headless-vector-search` database schema.
- The repository uses Vercel Git integration today. Running this workflow in
  parallel with that integration can create duplicate deployments. Disable one
  path before using the other.
