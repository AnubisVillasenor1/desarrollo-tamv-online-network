# TAMV native AI usage and budget controls

## Purpose

This module adapts usage-based billing principles to TAMV's own AI runtime: measure provider-reported token usage, estimate cost from explicit rates, configure daily/monthly budgets, and optionally block new inference requests before the provider call when a hard budget would be exceeded.

It is **not GitHub Copilot billing**, does not read GitHub invoices, does not allocate Copilot credits, and does not charge users. Provider prices can change; rates are operational configuration, not authoritative invoices.

## Components

- Migration 0019 creates budget policies and the usage ledger.
- The usage service estimates token cost, reserves budgets transactionally, and returns usage snapshots.
- The admin API is at /api/admin/ai-usage.
- The admin dashboard is at /portal/administracion/uso-ia.
- Isabella's external-model gateway requests a reservation before inference and records provider-reported token usage after completion.

## Required configuration

Set rates for the exact model selected by `TAMV_ISABELLA_MODEL`, in USD per one million tokens, and define the internal credit conversion. Isabella routes through Vercel AI Gateway, but the configured rates must match the underlying model's current input/output prices; the app does not infer or verify a provider's invoice:

- TAMV_AI_INPUT_USD_PER_MILLION_TOKENS
- TAMV_AI_OUTPUT_USD_PER_MILLION_TOKENS
- TAMV_AI_CREDITS_PER_USD

To enforce hard budgets, set TAMV_AI_BILLING_ENFORCEMENT=true only after migration 0019 has been applied and an active organization/tamv budget exists. Missing rates, missing credit conversion, missing shared credit pool, missing organization budget, or storage errors block inference when enforcement is enabled. With enforcement disabled, usage telemetry can be collected, but requests are not blocked by budgets.

## Scope limitations

This phase implements token telemetry, configurable USD cost estimates, a normalized shared organization credit pool, and organization-level hard budgets. User budgets are checked when the gateway receives an authenticated actor ID, but the current Isabella service gateway does not yet propagate one. Team budgets are configuration-only until TAMV has a verified team membership mapping and supplies authenticated team context to the inference gateway.


Reservations are based on prompt-size estimates and configured maximum output tokens. The final record uses provider-reported token counts. Usage events do not store prompts or responses. Costs are estimates, not provider invoices.

## Safe activation sequence

1. Apply the migration using the repository's migration plan/digest workflow against a non-production PostgreSQL database.
2. Configure and verify provider-specific token rates.
3. Configure a positive, governance-approved TAMV_AI_CREDITS_PER_USD conversion and grant a small shared credit pool in the dashboard.
4. Configure a small organization/tamv daily or monthly hard budget in the dashboard.
5. Run tests for budget exhaustion, credit pool exhaustion, concurrency, missing rates, database errors, provider failures, and usage reconciliation.
6. Enable enforcement in preview only; verify denial happens before provider inference.
7. Promote only after CI and staging verification.

Do not enable enforcement before the migration, positive pricing and credit-conversion rates, shared credit pool, and organization budget exist. No migration is applied by this change.
