# TAMV revenue engine: delivery report (29 Dec 2026)

## Verdict
**Not production ready. Do not enable live payments or Marketplace sales.** This delivery fixes defects and adds foundations. It covers only part of your document.

## Blocker: the locked Connect setup cannot keep the 75/25 rule
- With `fees_collector: stripe` and direct charges, Stripe takes its processing fee from the creator's account, on top of the application fee.
- TAMV can refund part of its application fee to repay that fee, but only up to the 25%. After a full refund the creator ends down by the processing fee, which Stripe does not return.
- Source: https://docs.stripe.com/connect/direct-charges-fee-payer-behavior (the refund case is my own calculation from how application-fee refunds work; confirm in a sandbox).
- Options: (A, recommended) `fees_collector: application`, keeping direct charges: TAMV pays Stripe's fee, creators get exactly 75%. Confirm in a sandbox that Stripe accepts it with full dashboard and Stripe-held losses. (B) Keep the current setup and change the contract so creators bear processing fees. (C) Keep both and repay creators outside Stripe after refunds.
- Existing public text (`lib/licensing/monetization.ts`) says 75% is computed *after* processor fees. That contradicts your document and needs a decision too.

## 1. Repository
AnubisVillasenor1/desarrollo-tamv-online-network, base `main` @ 356590a. Local branch `feature/revenue-integrity` (commits ef5a02f, 8a07f30). **Not pushed: no write access.** Apply with `git am tamv-revenue-integrity.patch`.

## 2. Capability status
| Capability | Status |
|---|---|
| Webhook reads the current subscription from Stripe; handles current API field locations and same-second ordering | TESTED (logic and source checks; no real Stripe events) |
| Profit Guard uses gross margin (100 at 25% = 133.34) | TESTED |
| 75/25 calculation and partial-refund reversal | TESTED (not used by any payment flow) |
| Double-entry subledger: balanced, append-only, sealed (migration 0071) | TESTED on PostgreSQL 16; no payment flow posts to it yet |
| Usage metering: idempotent store, outbox, retries, quarantine, Stripe sender | TESTED (sender request shape only); no service records usage, no worker or schedule runs it |
| Connect Accounts v2 onboarding (replaces `type=express`) | IMPLEMENTED; request logic tested, never called against Stripe |
| Marketplace checkout, allocation posting, disputes, Connect webhooks | BLOCKED (above) |
| Old in-memory metering in `services/isabella` (re-adds all events on every flush) | NOT_IMPLEMENTED: defect confirmed, still present |
| Product registry, the 18+ products, usage pricing, rate/quota limits | NOT_IMPLEMENTED |
| Plan changes, dunning, refunds | NOT_IMPLEMENTED |
| Enterprise contracts, donations and funding, admin view, monitoring | NOT_IMPLEMENTED |
| BookPI evidence writes (journals only store a reference) | NOT_IMPLEMENTED |
| End-to-end tests | NOT_IMPLEMENTED |

Nothing is STAGING_VERIFIED or PRODUCTION_VERIFIED. No product is newly sellable.

## 3. Test evidence
| Command | Result |
|---|---|
| `pnpm typecheck` (tsc --noEmit) | exit 0 |
| `pnpm test`, before | exit 1: 2344 tests, 9 fail, 6 skipped |
| `pnpm test`, after (with a test database) | exit 1: 2366 tests, 2351 pass, same 9 fail, 6 skipped |
| `node scripts/db-bootstrap.mjs`, empty PostgreSQL 16 | exit 0, 76 migrations verified |
| `pnpm build` | exit 0 |
| `scripts/check-secret-boundary.mjs` | exit 0 |
| `scripts/check-isabella-drift.mjs` | exit 0 |
| `scripts/quarantine-check.mjs` | exit 3: flags AI authorship and sensitive paths for owner review (expected) |

No lint script exists. Tests ran on Node 22; the project asks for Node 24.

The 9 failures that predate this work: generated inventory out of date (1), post-quantum crypto (4), versioned presentation out of date (1), LATIDO-G image (1), encyclopedia reader (1), variables missing from `.env.example` (1).

## 4. Before deploying
1. Owner review, then apply migration 0071 with `pnpm db:migrate` (review the plan) and `--apply`. It only adds tables. Rollback: revert the code; leave the tables.
2. In a Stripe **sandbox**: confirm Connect is enabled for your Mexican account, run seller onboarding once (the v2 status query is untested), save Customer Portal settings, send test webhooks.
3. The webhook now needs `STRIPE_SECRET_KEY` as well as `STRIPE_WEBHOOK_SECRET`.
4. Apply the Profit Guard fix upstream in ISABELLA-VERSION-TERMINUS-V6, or the next sync will undo it.
5. Vercel project: **not verified** (access to team `tamvonlinenetwork` was refused).

## 5. Next steps
1. You choose A, B or C.
2. You give write access to the repo (for a pull request) and Vercel team access.
3. Then: Marketplace checkout, a Connect webhook and ledger posting; then the product registry and wiring real services to metering.
