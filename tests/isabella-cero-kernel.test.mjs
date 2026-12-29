import test from "node:test";
import assert from "node:assert/strict";

import {
  CERO_KERNEL_VERSION,
  IsabellaCeroKernel,
  authorizeCrown,
  CeroBookPI,
  CeroHexPipeline,
} from "../lib/isabella/cero-kernel.ts";

const principal = { subject: "isabella-cero", federation: "F1", scopes: ["infer", "review"] };

test("isabella-cero kernel status is local and UNVERIFIED", () => {
  const kernel = new IsabellaCeroKernel({ bookpiKey: Buffer.alloc(32, 7) });
  const status = kernel.status();
  assert.equal(status.version, CERO_KERNEL_VERSION);
  assert.equal(status.brand, "Isabella Cero / TAMV Online Network");
  assert.equal(status.operationalVerification, "UNVERIFIED");
  assert.equal(status.bookpiEntries, 0);
  assert.equal(status.bookpiVerified, true);
});

test("CROWN fail-closed: denies cross-federation and missing scope", () => {
  assert.deepEqual(authorizeCrown(principal, "infer", "F1"), { allowed: true, reason: "ALLOWED" });
  assert.deepEqual(authorizeCrown(principal, "infer", "F2"), { allowed: false, reason: "CROSS_FEDERATION_DENIED" });
  assert.deepEqual(authorizeCrown(principal, "deploy", "F1"), { allowed: false, reason: "SCOPE_DENIED" });
  assert.deepEqual(authorizeCrown({ subject: "", federation: "F1", scopes: ["infer"] }, "infer", "F1"), { allowed: false, reason: "INVALID_PRINCIPAL" });
});

test("BookPI HMAC hash chain appends and verifies", () => {
  const book = new CeroBookPI(Buffer.alloc(32, 9));
  const a = book.append("F1", "TEST_EVENT", { ok: true });
  const b = book.append("F1", "TEST_EVENT_2", { n: 2 });
  assert.equal(book.list().length, 2);
  assert.equal(book.verify(), true);
  assert.equal(a.prev, "0".repeat(64));
  assert.equal(b.prev, a.digest);
  assert.match(a.signature, /^[a-f0-9]{64}$/);
});

test("hex pipeline reserves authorize/commit and runs in order", async () => {
  const kernel = new IsabellaCeroKernel({ bookpiKey: Buffer.alloc(32, 1) });
  const seen = [];
  kernel.hot.register("ingress", (d) => { seen.push("ingress"); return { ...d, ingress: true }; });
  kernel.hot.register("validate", (d) => { seen.push("validate"); return { ...d, valid: true }; });
  kernel.hot.register("transform", (d) => { seen.push("transform"); return { ...d, transformed: true }; });
  kernel.hot.register("execute", (d) => { seen.push("execute"); return { ...d, output: "ok" }; });
  assert.throws(() => kernel.hot.register("authorize", (d) => d), /RESERVED_STAGE/);

  const result = await kernel.hyper.submit("turbo", principal, "infer", { input: "hola" });
  assert.equal(result.ok, true);
  assert.equal(result.mode, "hot");
  assert.equal(result.lane, "turbo");
  assert.equal(result.output.output, "ok");
  assert.deepEqual(seen, ["ingress", "validate", "transform", "execute"]);
  assert.deepEqual(result.attempts.map((a) => a.stage), ["ingress", "validate", "authorize", "transform", "execute", "commit"]);
  assert.equal(kernel.book.verify(), true);
  assert.equal(kernel.book.list().length, 1);
});

test("CROWN denial is fail-closed and does not commit BookPI", async () => {
  const kernel = new IsabellaCeroKernel({ bookpiKey: Buffer.alloc(32, 2) });
  const result = await kernel.hyper.submit("turbo", { ...principal, scopes: [] }, "infer", { input: "hola" });
  assert.equal(result.ok, false);
  assert.equal(result.error, "SCOPE_DENIED");
  assert.equal(kernel.book.list().length, 0);
});

test("bounded lanes return BACKPRESSURE when saturated", async () => {
  const kernel = new IsabellaCeroKernel({ bookpiKey: Buffer.alloc(32, 3), laneLimits: { turbo: 1, batch: 1, guardian: 1 } });
  let release;
  kernel.hot.register("execute", async (d) => {
    await new Promise((resolve) => { release = resolve; });
    return d;
  });
  const p1 = kernel.hyper.submit("turbo", principal, "infer", { input: "a" });
  const p2 = kernel.hyper.submit("turbo", principal, "infer", { input: "b" });
  const r2 = await p2;
  assert.equal(r2.ok, false);
  assert.equal(r2.error, "BACKPRESSURE");
  release();
  const r1 = await p1;
  assert.equal(r1.ok, true);
});

test("invalid payload is rejected fail-closed", async () => {
  const kernel = new IsabellaCeroKernel({ bookpiKey: Buffer.alloc(32, 4) });
  const result = await kernel.hyper.submit("turbo", principal, "infer", "not-an-object");
  assert.equal(result.ok, false);
  assert.equal(result.error, "PAYLOAD_MUST_BE_OBJECT");
});
