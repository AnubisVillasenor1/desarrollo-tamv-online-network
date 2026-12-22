import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { evaluateMuoTamv } from "../lib/governance/muo-tamv.ts";
import { readIsabellaGate } from "../lib/governance/isabella-gate.ts";
import { settleSale } from "../lib/licensing/monetization.ts";
import { splitAmount, MsrLedger } from "../lib/msr/ledger.ts";

const context = {
  federation: "F1", level: "L2", sublevel: "P3", mode: "online", intent: "technical_analysis",
  requestedAction: "draft",
  identity: { authenticated: true, subjectId: "user:1" },
  authority: { granted: true, scope: ["draft"] },
  policy: { accepted: true, policyVersion: "v1", license: "HYBRID" },
  evidence: { present: true, refs: ["consent:1"], hashes: ["a".repeat(64)] },
  safety: { passed: true, timeUpClear: true },
};

test("each governance factor requires a boolean and complete unique evidence", () => {
  for (const [field, value] of Object.entries(context)) {
    if (typeof value !== "object") continue;
    for (const key of Object.keys(value).filter(k => value[k] === true)) {
      assert.equal(evaluateMuoTamv({ ...context, [field]: { ...value, [key]: "false" } }).allowed, false);
    }
  }
  for (const patch of [
    { mode: "other" }, { intent: "" }, { federation: "F8" }, { level: "L11" }, { sublevel: "P11" },
    { policy: { ...context.policy, license: "other" } },
    { authority: { granted: true, scope: ["foreign"] }, requestedAction: "foreign" },
    { evidence: { ...context.evidence, refs: ["a", "b"] } },
    { evidence: { present: true, refs: ["a", "a"], hashes: Array(2).fill("a".repeat(64)) } },
  ]) assert.equal(evaluateMuoTamv({ ...context, ...patch }).allowed, false);
});

test("chat accepts only matching fresh governance receipts across federation coordinates", async () => {
  const audit = { eventId: "muo-00000000-0000-4000-8000-000000000001", hash: "b".repeat(64), sequence: 1 };
  const read = payload => readIsabellaGate(Response.json(payload), context.intent);
  const receipt = { success: true, execution: "NOT_EXECUTED", decision: evaluateMuoTamv(context), audit };
  assert.deepEqual(await read(receipt), audit);
  for (let f = 1; f <= 7; f++) {
    for (let l = 0; l <= 10; l++) {
      for (let p = 0; p <= 10; p++) {
        const decision = evaluateMuoTamv({ ...context, federation: "F" + f, level: "L" + l, sublevel: "P" + p });
        assert.equal(decision.allowed, true);
        const result = await read({ ...receipt, decision });
        if (f === 1 && l === 2 && p === 3) assert.deepEqual(result, audit);
        else assert.equal(result.status, 502);
      }
    }
  }
  for (const patch of [
    { audit: null }, { audit: { ...audit, sequence: 0 } }, { audit: { ...audit, hash: "bad" } },
    { decision: evaluateMuoTamv({ ...context, intent: "commercial_flow" }) },
    { decision: evaluateMuoTamv({ ...context, authority: null }) },
  ]) assert.equal((await read({ ...receipt, ...patch })).status, 502);
  const rejected = await readIsabellaGate(new Response("internal details", { status: 403 }), context.intent);
  assert.equal(rejected.status, 403);
  assert.doesNotMatch(await rejected.text(), /internal details/);
});

test("settlements preserve whole cents and reject unknown policies or unsafe amounts", () => {
  const assetClass = "marketplace_listing";
  for (let n = Number.MAX_SAFE_INTEGER; n > Number.MAX_SAFE_INTEGER - 10; n--) {
    const sale = settleSale({ assetClass, grossCents: n });
    assert.equal(sale.creatorCents, Number(BigInt(n) * 3n / 4n));
    assert.equal(sale.creatorCents + sale.platformCents, n);
  }
  assert.throws(() => settleSale({ assetClass, grossCents: 2 ** 53 }), /INVALID_AMOUNT/);
  assert.throws(() => settleSale({ assetClass: "constructor", grossCents: 0 }), /UNKNOWN_ASSET_CLASS/);
  assert.throws(() => splitAmount(100, NaN));
  assert.throws(() => new MsrLedger({ creatorShare: NaN }));
});

test("standard checker rejects invalid dates, duplicates and unexpected flags", () => {
  const file = "examples/standard-declaration.json";
  for (const args of [["--reference-date", "2026-02-30"], ["--reference-date"], ["--json", "--json"], ["--unknown"], [file]]) {
    const result = spawnSync(process.execPath, ["scripts/standard-check.mjs", file, ...args], { encoding: "utf8", timeout: 10000 });
    assert.equal(result.status, 3);
    assert.match(result.stderr, /Usage:/);
  }
});
