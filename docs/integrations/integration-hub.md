# TAMV Integration Hub — capability and activation ledger

## Purpose

The authenticated route /portal/integraciones exposes a conservative registry of provider capabilities. It separates code paths, server-side environment configuration, and externally verified connectivity. The page does not expose secrets and does not claim that a provider is connected merely because a variable exists.

## Provider status semantics

- **configured**: all expected server-side variables are non-empty. This does not prove that a provider installed a webhook or completed an end-to-end transaction.
- **available**: a public read-only metadata search is implemented in the research search path. It does not imply authenticated write access.
- **partial**: a workflow exists but is incomplete, or some required variables are missing.
- **pending**: a provider-specific implementation or configuration remains to be completed.

## Current boundaries

| Provider | Existing capability | Not established by this registry |
| --- | --- | --- |
| GitHub collaboration | Signed pull-request webhook receiver, delivery deduplication and staging-repository policy | Installation in GitHub settings, valid production secrets, successful end-to-end delivery |
| ORCID | OAuth account-linking flow with server-side token handling | Production client registration, live round-trip verification, validation of all works, or publication to ORCID |
| Zenodo | Public metadata search through the research search path | Deposit creation, file uploads, private account access, or a Zenodo webhook |
| Figshare | Public metadata search plus an admin-gated private account API for listing/reading articles and creating private drafts | Valid account token, uploads, publication, webhook delivery or DOI issuance; configuration is not live-connectivity proof |
| Social Relay | Canonical publication records and an authenticated editorial center | Automated posting to each social network, OAuth scopes, or successful platform-side publication |
| GitHub Discussions / open-source forums | GitHub pull-request collaboration workflow exists separately | Discussions events, Discourse integration, cross-forum moderation, or universal forum support |
| Neon / PostgreSQL | The main TAMV app uses a shared `pg` pool and Drizzle over `DATABASE_URL` | Live connectivity, applied migrations, or production readiness from environment-variable presence alone |
| Supabase | Optional Isabella adapters exist; environment variables are present in this project | The main web app does not use Supabase as its primary database; the production Isabella repository factory permits PostgreSQL/Neon, not Supabase |
| Stripe | The checkout, webhook, idempotency, and entitlement code exists | Live or test checkout is not active unless the mode and webhook configuration pass server-side gates |
| Vercel AI Gateway | The website and Isabella service use the AI SDK Gateway adapter | A live model request or successful provider response from this audit |
| Prisma | An Isabella accounting adapter imports a generated Prisma client | A checked-in Prisma schema/client, a declared Prisma package in the service manifest, or an operational Prisma connection |

## Platform connection snapshot — 2026-12-11

The v0 integration inventory reported **Neon, Supabase, Stripe, and Vercel AI Gateway connected**. The Vercel Connect inventory returned **zero configured connectors**. These are separate surfaces: Marketplace integration status does not prove the app's provider workflow is live, and a GitHub repository connection is not an app-level GitHub API token.

The workspace environment contained `DATABASE_URL`, Supabase variable names, Stripe key variable names, and Vercel/Neon AI Gateway variable names. It did **not** contain the Better Auth secret, ORCID client/encryption variables, `STRIPE_WEBHOOK_SECRET`, or `TAMV_BILLING_MODE`. Therefore the app's sign-in flow cannot be considered deployment-ready, ORCID OAuth is not configured, and Stripe checkout remains disabled by its default server policy. Secret values are intentionally not recorded here.

Prisma is an ORM, not a Vercel Marketplace connector. The Next.js application uses Drizzle; the separate Isabella service contains a Prisma adapter but this checkout has no `.prisma` schema or generated client and its package manifest does not declare Prisma. It is not reported as connected or operational.

## Required activation sequence

1. Configure secrets in the deployment environment or secret manager; never commit them or expose them with a NEXT_PUBLIC_ prefix.
2. For each provider, verify official app registration, callback URL, least-privilege scopes, signature algorithm and delivery retry semantics.
3. Run a staging end-to-end test and record provider delivery ID, response status, timestamp, and redacted evidence.
4. Verify idempotency under duplicate delivery, replay rejection where supported, bounded request size, rate limiting, safe error handling and authorization.
5. Only then mark the integration operational in deployment evidence. The registry reports configuration/capability, not live connectivity.

## HCU visual controls

The HCU CSS layer increases contrast for quarantined nodes, model assumptions, status indicators, edge cards and focus states. Visual severity is an interface cue; it does not replace model validation, empirical evidence, or backend authorization.

## Validation boundary

The registry is a status report, not a live health monitor. It checks only whether expected variable names have non-empty values and whether code paths exist; it does not transmit credentials to providers. This change does not apply database migrations, create external provider applications, install webhooks, issue social posts, upload datasets, change ORCID records, or deploy to production.

## Figshare private API bridge

The main TAMV app now has admin-gated server routes for Figshare account status, article listing/lookup and private draft creation. See [the API contract and limits](figshare-private-api.md) and [Vercel environment setup](FIGSHARE-VERCEL-SETUP.md). The route requires an authenticated TAMV administrator; mutating requests require same-origin and a stricter rate limit. It does not upload files or publish items. The integration registry only reports whether the server-side token variable is present, not whether Figshare accepted it.
