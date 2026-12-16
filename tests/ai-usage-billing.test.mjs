import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("migrations/0019_ai_usage_billing_controls.sql", "utf8");
const service = readFileSync("lib/usage-billing/ai-usage.ts", "utf8");
const gateway = readFileSync("lib/isabella/model/gateway.ts", "utf8");
const adminRoute = readFileSync("app/api/admin/ai-usage/route.ts", "utf8");
const dashboard = readFileSync("components/admin/ai-usage-billing-panel.tsx", "utf8");

test("AI usage migration defines persistent budgets and token ledger without prompt content", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.ai_usage_budgets/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.ai_usage_events/u);
  assert.match(migration, /prompt_tokens integer NOT NULL/u);
  assert.match(migration, /completion_tokens integer NOT NULL/u);
  assert.match(migration, /ai_credit_pools/u);
  assert.match(migration, /reject_ai_usage_event_mutation/u);
  assert.doesNotMatch(migration, /prompt_text|response_text|conversation_body/u);
});

test("budget enforcement requires explicit pricing and an organization budget", () => {
  assert.match(service, /TAMV_AI_INPUT_USD_PER_MILLION_TOKENS/u);
  assert.match(service, /TAMV_AI_OUTPUT_USD_PER_MILLION_TOKENS/u);
  assert.match(service, /budget_not_configured/u);
  assert.match(service, /budget_exceeded/u);
  assert.match(service, /credit_pool_exhausted/u);
  assert.match(service, /TAMV_AI_CREDITS_PER_USD/u);
  assert.match(service, /FOR UPDATE/u);
});

test("Isabella reserves budget before contacting the external provider and reconciles usage", () => {
  const reservation = gateway.indexOf("reserveAiUsage(usageInput)");
  const providerCall = gateway.indexOf("const result = await invokeModel(");
  const reconciliation = gateway.indexOf("completeAiUsage(");
  assert.ok(reservation >= 0);
  assert.ok(providerCall > reservation);
  assert.ok(reconciliation > providerCall);
  assert.match(gateway, /AI_BUDGET_EXCEEDED/u);
  assert.match(gateway, /AI_USAGE_RECONCILIATION_REQUIRED/u);
});

test("AI budget administration is server-authorized and same-origin protected", () => {
  assert.match(adminRoute, /auth\.api\.getSession/u);
  assert.match(adminRoute, /getAppRole\(session\.user\.id\) !== "admin"/u);
  assert.match(adminRoute, /isSameOriginRequest\(request\)/u);
  assert.match(adminRoute, /limitUsd > 1_000_000/u);
  assert.match(dashboard, /\/api\/admin\/ai-usage/u);
});
