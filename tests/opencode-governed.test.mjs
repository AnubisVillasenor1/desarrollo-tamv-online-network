import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  assertFreeAgentModel, getOpenCodeCatalog, parseOpenCodeCatalog,
  resetOpenCodeCatalogCacheForTests,
} from "../lib/opencode/catalog.ts";
import { callConsoleChat, checkOpenCodeServer, validateOpenCodeServerUrl } from "../lib/opencode/clients.ts";
import { commissionUsd, evaluateChargingGate, readOpenCodeConfig } from "../lib/opencode/config.ts";
import { evaluateOpenCodeCall, isPathAllowedForOpenCode } from "../lib/opencode/governance.ts";
import { marketplaceCards } from "../lib/opencode/marketplace.ts";
import { decideBudget, estimateCostUsd } from "../lib/opencode/metering.ts";

// Fixture mínima con la forma oficial verificada el 2026-12-18 en
// GET https://opencode.ai/inference/v1/models (sin red ni secretos).
const OFFICIAL_FIXTURE = {
  object: "list",
  data: [
    {
      id: "deepseek-v4.1-flash-free", object: "model", owned_by: "opencode",
      name: "DeepSeek V4.1 Flash 1214 Free", type: "chat",
      limit: { context: 200000, output: 32000 },
      cost: { text: { input: { price: 0, cache: { read: 0 } }, output: { price: 0 } } },
      recommended_api: "chat-completions",
    },
    {
      id: "big-pickle", object: "model", owned_by: "opencode",
      name: "Big Pickle", type: "chat", limit: { context: 200000 },
      cost: { text: { input: { price: 0, cache: { read: 0, write: 0 } }, output: { price: 0 } } },
      recommended_api: "chat-completions",
    },
    {
      id: "claude-haiku-5-5", object: "model", owned_by: "opencode",
      name: "Claude Haiku 5.5", canonical_id: "anthropic/claude-haiku-5-5", type: "chat",
      limit: { context: 1000000, output: 128000 },
      cost: { text: {
        input: { price: 0.1, cache: { read: 0.01, write: 0.125 },
          overrides: [{ when: { context: { gt: 100000 } }, price: 0.5, cache: { read: 0.05, write: 0.625 } }] },
        output: { price: 0.5, overrides: [{ when: { context: { gt: 100000 } }, price: 2.5 }] },
      } },
      recommended_api: "messages",
    },
    { id: "text-embedding-3-small", type: "embedding", cost: { text: { input: { price: 0.02 } } } },
  ],
};
const catalog = parseOpenCodeCatalog(OFFICIAL_FIXTURE, "2026-12-18T18:04:00.000Z");
const byId = (id) => catalog.models.find((m) => m.id === id);

test("catálogo oficial: parsea precios, excluye no-chat y clasifica privacidad fechada", () => {
  assert.equal(catalog.models.length, 3);
  assert.equal(byId("deepseek-v4.1-flash-free").free, true);
  assert.equal(byId("deepseek-v4.1-flash-free").dataUse, "zero_retention_declared");
  assert.equal(byId("big-pickle").dataUse, "retained_for_improvement");
  assert.equal(byId("claude-haiku-5-5").free, false);
  assert.equal(byId("claude-haiku-5-5").dataUse, "retained_30d");
  assert.match(catalog.digest, /^sha256:[a-f0-9]{64}$/u);
  assert.throws(() => parseOpenCodeCatalog({ data: [] }, "2026-12-18T00:00:00.000Z"));
});

test("agente gratuito: solo modelos gratuitos del catálogo vivo", () => {
  assert.equal(assertFreeAgentModel(catalog, "deepseek-v4.1-flash-free").id, "deepseek-v4.1-flash-free");
  assert.throws(() => assertFreeAgentModel(catalog, "claude-haiku-5-5"), /no gratuito/u);
  assert.throws(() => assertFreeAgentModel(catalog, "modelo-inexistente"), /no presente/u);
});

test("catálogo runtime: caché, stale honesto y fail-closed sin caché", async () => {
  resetOpenCodeCatalogCacheForTests();
  let calls = 0;
  const okFetch = async () => { calls += 1; return Response.json(OFFICIAL_FIXTURE); };
  const first = await getOpenCodeCatalog({ fetchFn: okFetch, now: () => new Date("2026-12-18T18:04:00Z") });
  const second = await getOpenCodeCatalog({ fetchFn: okFetch, now: () => new Date("2026-12-18T18:05:00Z") });
  assert.equal(calls, 1);
  assert.equal(first.stale, false);
  assert.equal(second.digest, first.digest);
  const stale = await getOpenCodeCatalog({
    fetchFn: async () => { throw new Error("down"); },
    now: () => new Date("2026-12-18T19:04:00Z"),
  });
  assert.equal(stale.stale, true);
  resetOpenCodeCatalogCacheForTests();
  await assert.rejects(
    getOpenCodeCatalog({ fetchFn: async () => { throw new Error("down"); } }),
    /no disponible y sin caché/u,
  );
});

test("coste: precio oficial, caché y override por contexto; null si falta precio", () => {
  const paid = byId("claude-haiku-5-5");
  assert.equal(estimateCostUsd(paid, { inputTokens: 50_000, outputTokens: 100_000 }), 0.055);
  // Sobre 100K de contexto rige el override oficial (0.5 entrada / 2.5 salida).
  assert.equal(estimateCostUsd(paid, { inputTokens: 1_000_000, outputTokens: 1_000_000 }), 3);
  assert.equal(estimateCostUsd(paid, { inputTokens: 200_000, outputTokens: 100_000 }), 0.35);
  assert.equal(estimateCostUsd(byId("big-pickle"), { inputTokens: 999, outputTokens: 999 }), 0);
  assert.equal(estimateCostUsd(paid, { inputTokens: -1, outputTokens: 0 }), null);
});

test("presupuesto: pago sin presupuesto bloqueado; topes usuario/workspace", () => {
  const config = readOpenCodeConfig({});
  const paid = byId("claude-haiku-5-5");
  const empty = { userSpentUsd: 0, workspaceSpentUsd: 0, budgetConfigured: false, hardLimitUsd: null, hardLimitSpentUsd: 0 };
  assert.equal(decideBudget(paid, 0.1, empty, config).code, "budget_not_configured");
  assert.equal(decideBudget(byId("big-pickle"), 0, empty, config).allowed, true);
  const capped = readOpenCodeConfig({ TAMV_OPENCODE_USER_MONTHLY_CAP_USD: "1" });
  assert.equal(decideBudget(paid, 0.2, { ...empty, userSpentUsd: 0.9 }, capped).code, "user_cap_exceeded");
  assert.equal(decideBudget(paid, 0.05, { ...empty, userSpentUsd: 0.9 }, capped).allowed, true);
});

test("comisión pendiente de Edwin: null y cobro gated con motivos", () => {
  const config = readOpenCodeConfig({});
  assert.equal(config.commissionPercent, null);
  assert.equal(commissionUsd(10, config), null);
  const gate = evaluateChargingGate(config);
  assert.equal(gate.canCharge, false);
  for (const blocker of ["commission_percent_pending_edwin", "payment_provider_pending",
    "console_api_key_missing", "legal_fiscal_review_pending", "checkout_not_implemented"]) {
    assert.ok(gate.blockers.includes(blocker), blocker);
  }
  const withPercent = readOpenCodeConfig({ TAMV_OPENCODE_COMMISSION_PERCENT: "10" });
  assert.equal(commissionUsd(10, withPercent), 1);
  assert.equal(readOpenCodeConfig({ TAMV_OPENCODE_COMMISSION_PERCENT: "999" }).commissionPercent, null);
});

function govern(overrides = {}) {
  return evaluateOpenCodeCall({
    operationId: "op-test-1", actorUserId: "user-1", workspaceId: "tamv",
    model: byId("deepseek-v4.1-flash-free"), catalog,
    classification: "internal", estimatedCostUsd: 0, budgetChecked: true,
    evaluatedAt: "2026-12-18T18:04:00.000Z", ...overrides,
  });
}

test("gobernanza: gratuito interno permitido; sensible a gratuito bloqueado siempre", () => {
  assert.equal(govern().allowed, true);
  const blocked = govern({ classification: "personal" });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, "sensitive_data_to_free_model_blocked");
  assert.equal(blocked.evidence.contentStored, false);
  assert.match(blocked.evidence.digest, /^sha256:[a-f0-9]{64}$/u);
});

test("gobernanza: pago sensible exige aprobación humana y reconocimiento de retención", () => {
  const paid = byId("claude-haiku-5-5");
  assert.equal(govern({ model: paid, classification: "confidential", estimatedCostUsd: 0.1 }).code,
    "human_approval_required");
  assert.equal(govern({ model: paid, classification: "confidential", estimatedCostUsd: 0.1,
    humanApprovalRef: "aprobacion-edwin-1" }).code, "retention_acknowledgement_required");
  const ok = govern({ model: paid, classification: "confidential", estimatedCostUsd: 0.1,
    humanApprovalRef: "aprobacion-edwin-1", retentionAcknowledged: true, sensitiveAction: true });
  assert.equal(ok.allowed, true);
  assert.equal(govern({ budgetChecked: false }).allowed, false);
});

test("clientes: gratuito rechazado en Console directo; servidor exige loopback/https y contraseña", async () => {
  await assert.rejects(
    callConsoleChat({ apiKey: "k", model: byId("big-pickle"),
      messages: [{ role: "user", content: "hola" }], maxOutputTokens: 16 }),
    /exigen OpenCode/u,
  );
  await assert.rejects(
    callConsoleChat({ apiKey: undefined, model: byId("claude-haiku-5-5"),
      messages: [{ role: "user", content: "hola" }], maxOutputTokens: 16 }),
    /fail-closed/u,
  );
  assert.throws(() => validateOpenCodeServerUrl("http://example.com:4096"), /loopback/u);
  assert.equal(validateOpenCodeServerUrl("http://127.0.0.1:4096").hostname, "127.0.0.1");
  await assert.rejects(
    checkOpenCodeServer({ serverUrl: "http://127.0.0.1:4096", password: undefined }),
    /fail-closed/u,
  );
  const health = await checkOpenCodeServer({
    serverUrl: "http://127.0.0.1:4096", password: "secreto-de-prueba",
    fetchFn: async (url, init) => {
      assert.match(String(url), /\/api\/info$/u);
      assert.match(init.headers.authorization, /^Basic /u);
      return Response.json({ version: "fixture" });
    },
  });
  assert.equal(health.ok, true);
});

test("fichas marketplace: no vendibles y precio final null mientras el cobro esté gated", () => {
  const cards = marketplaceCards(catalog, readOpenCodeConfig({}));
  assert.equal(cards.length, 3);
  assert.ok(cards.every((c) => c.sellable === false && c.finalPriceUsdPerMillion === null));
  assert.ok(cards.find((c) => c.modelId === "big-pickle").warnings.length > 0);
});

test("allowlist de rutas y config gobernada versionada", () => {
  assert.equal(isPathAllowedForOpenCode("lib/opencode/catalog.ts"), true);
  assert.equal(isPathAllowedForOpenCode(".env"), false);
  assert.equal(isPathAllowedForOpenCode("../fuera.ts"), false);
  assert.equal(isPathAllowedForOpenCode("/etc/passwd"), false);
  const config = readFileSync("opencode.jsonc", "utf8");
  assert.match(config, /"share": "disabled"/u);
  assert.match(config, /opencode\/deepseek-v4\.1-flash-free/u);
  assert.match(config, /"action": "external_directory", "resource": "\*", "effect": "deny"/u);
  assert.doesNotMatch(config, /curl[^\n]*\|\s*bash/u);
  const envExample = readFileSync(".env.example", "utf8");
  assert.match(envExample, /^OPENCODE_API_KEY=$/mu);
  assert.match(envExample, /^TAMV_OPENCODE_COMMISSION_PERCENT=$/mu);
});
