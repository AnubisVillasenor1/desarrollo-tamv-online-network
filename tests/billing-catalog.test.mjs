import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TIERS, getTier, isTierSellable, tierDeliversHeadline, tierAmountUsdCents, tierEnvFlagName, deliveredCapabilities } from "../lib/billing/catalog.ts";
import { resolveCheckoutPlan } from "../lib/billing/plans.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("USD ladder prices are fixed and annual equals ten months", () => {
  const expected = { plus: 1899, creator: 2499, creator_pro: 4999, enterprise: 8999, enterprise_plus: 12999 };
  for (const [id, cents] of Object.entries(expected)) {
    assert.equal(tierAmountUsdCents(id, "month"), cents, id);
    assert.equal(tierAmountUsdCents(id, "year"), cents * 10, id);
  }
  const custom = getTier("custom");
  assert.equal(custom.monthlyUsdCents, null);
  assert.deepEqual([...custom.quoteRangeUsdCents], [14999, 69999]);
});

test("only tiers whose headline capabilities exist can be sold, and the operator flag is also required", () => {
  const deliverable = TIERS.filter(tierDeliversHeadline).map((tier) => tier.id);
  assert.deepEqual(deliverable, ["plus"]);
  assert.equal(isTierSellable("plus", false), false);
  assert.equal(isTierSellable("plus", true), true);
  for (const id of ["creator", "creator_pro", "enterprise", "enterprise_plus", "custom", "nope"]) {
    assert.equal(isTierSellable(id, true), false, id);
  }
  assert.ok(deliveredCapabilities("plus").length >= 3);
  assert.equal(deliveredCapabilities("creator").length, 0);
  assert.equal(tierEnvFlagName("creator_pro"), "TAMV_TIER_CREATOR_PRO_ENABLED");
});

test("server resolves checkout amounts; legacy MXN plans stay monthly and custom is never self-serve", () => {
  const plus = resolveCheckoutPlan("plus", "year");
  assert.equal(plus.currency, "usd");
  assert.equal(plus.amountMinor, 18990);
  assert.equal(plus.interval, "year");
  assert.equal(resolveCheckoutPlan("individual", "year"), null);
  assert.equal(resolveCheckoutPlan("custom", "month"), null);
  const business = resolveCheckoutPlan("business", "month");
  assert.equal(business.currency, "mxn");
  assert.equal(business.amountMinor, 69900);
});

test("checkout route never trusts client amounts and gates tiers server-side", () => {
  const route = read("app/api/billing/checkout/route.ts");
  assert.match(route, /resolveCheckoutPlan\(/);
  assert.match(route, /isTierSellable\(/);
  assert.doesNotMatch(route, /input\.amount/);
  assert.match(route, /z\.enum\(\["month", "year"\]\)/);
});

test("migration 0034 constrains plans, currencies and consistent amounts", () => {
  const sql = read("migrations/0034_membership_price_ladder.sql");
  for (const name of ["membership_plan_known", "membership_currency_known", "membership_interval_known", "membership_amount_consistent"]) {
    assert.match(sql, new RegExp(name));
  }
  assert.match(sql, /amount_minor/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DROP SCHEMA/i);
});

test("memberships page keeps legacy gates and labels planned capabilities", () => {
  const page = read("app/membresias/page.tsx");
  assert.match(page, /En desarrollo/);
  assert.match(page, /isTierSellable/);
  assert.match(page, /\$229/);
  assert.match(page, /\$699/);
});
