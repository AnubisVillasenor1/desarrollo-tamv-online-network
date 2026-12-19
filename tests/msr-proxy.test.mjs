import test from "node:test";
import assert from "node:assert/strict";
import { handleMsrProxyRequest } from "../lib/msr/msr-proxy.ts";

const chain = "a".repeat(64);
const env = {
  TAMV_MSR_PROXY_TOKEN: "token-".repeat(8) + "secure-value",
  TAMV_MSR_NODE_URL: "https://msr.example",
  TAMV_MSR_CHAIN: chain,
};
const info = {
  chain, network: "tamv-msr-pilot", version: "0.1.0", seq: 2,
  head: "b".repeat(64), params: {}, fenix_cell: "fenix", infra_cell: "infra",
};
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "content-type": "application/json" },
});
const request = (path, method = "GET", body) => new Request("https://tamv.example/api/v1/msr/" + path, {
  method,
  headers: { authorization: "Bearer " + env.TAMV_MSR_PROXY_TOKEN, ...(body === undefined ? {} : { "content-type": "application/json" }) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

test("applies the shared distributed limiter before proxy authentication or upstream requests", async () => {
  let rateLimitCalls = 0;
  let upstreamCalls = 0;
  const blocked = Response.json({ error: "rate_limit_exceeded" }, { status: 429 });
  const response = await handleMsrProxyRequest(
    new Request("https://tamv.example/api/v1/msr/info"),
    ["info"],
    env,
    async () => { upstreamCalls += 1; return json(info); },
    async (receivedRequest, policy) => {
      rateLimitCalls += 1;
      assert.equal(receivedRequest.url, "https://tamv.example/api/v1/msr/info");
      assert.deepEqual(policy, { scope: "msr-proxy", limit: 60, windowMs: 60_000 });
      return blocked;
    },
  );

  assert.equal(response, blocked);
  assert.equal(rateLimitCalls, 1);
  assert.equal(upstreamCalls, 0);
});

test("fails closed without proxy token and rejects invalid credentials before network I/O", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(info); };
  const noConfig = await handleMsrProxyRequest(new Request("https://tamv.example/api/v1/msr/info"), ["info"], {}, fetchImpl);
  assert.equal(noConfig.status, 503);
  const unauthorized = await handleMsrProxyRequest(new Request("https://tamv.example/api/v1/msr/info", {
    headers: { authorization: "Bearer wrong-token" },
  }), ["info"], env, fetchImpl);
  assert.equal(unauthorized.status, 401);
  assert.equal(calls, 0);
});

test("serves info only when the upstream genesis chain matches the independent pin", async () => {
  const response = await handleMsrProxyRequest(request("info"), ["info"], env, async () => json(info));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.deepEqual((await response.json()).data, info);
  const wrong = await handleMsrProxyRequest(request("info"), ["info"], env, async () => json({ ...info, chain: "c".repeat(64) }));
  assert.equal(wrong.status, 502);
  assert.equal((await wrong.json()).error, "MSR_CHAIN_MISMATCH");
});

test("rejects transaction chain mismatch before contacting the node", async () => {
  let calls = 0;
  const tx = { body: { chain: "c".repeat(64), type: "mint", actor: "did:tamv:test", nonce: 0, expires: 1, payload: {} }, signatures: [{ ed25519: "sig" }] };
  const response = await handleMsrProxyRequest(request("transactions", "POST", tx), ["transactions"], env, async () => { calls++; return json(info); });
  assert.equal(response.status, 400);
  assert.equal(calls, 0);
});

test("validates proof and transaction receipt hashes", async () => {
  const proofHash = "f".repeat(64);
  let call = 0;
  const proof = await handleMsrProxyRequest(request("proof/" + proofHash), ["proof", proofHash], env, async () => {
    call++;
    return call === 1 ? json(info) : json({ entry_hash: proofHash, master_msr_root: "9".repeat(64) });
  });
  assert.equal(proof.status, 200);

  call = 0;
  const tx = { body: { chain, type: "create_cell", actor: "did:tamv:test", nonce: 0, expires: 1, payload: {} }, signatures: [{ ed25519: "sig" }] };
  const receipt = await handleMsrProxyRequest(request("transactions", "POST", tx), ["transactions"], env, async () => {
    call++;
    return call === 1 ? json(info) : json({ seq: 3, tx_hash: "bad", entry_hash: "e".repeat(64), status: "APPROVED" }, 201);
  });
  assert.equal(receipt.status, 502);
  assert.equal((await receipt.json()).error, "MSR_RECEIPT_INVALID");
});

test("does not expose upstream error bodies or accept unknown paths", async () => {
  const failed = await handleMsrProxyRequest(request("info"), ["info"], env, async () => new Response("private upstream detail", {
    status: 500, headers: { "content-type": "application/json" },
  }));
  assert.equal(failed.status, 502);
  assert.equal(JSON.stringify(await failed.json()).includes("private upstream detail"), false);
  const unknown = await handleMsrProxyRequest(request("admin"), ["admin"], env, async () => json(info));
  assert.equal(unknown.status, 404);
});

test("serves the bookkeeping position and validates the node response; the old balance route is gone", async () => {
  const ok = { cell_id: "cell-ana", position: { MXN: -100000, USD: 5 }, frozen: false };
  let call = 0;
  const served = await handleMsrProxyRequest(request("position/cell-ana"), ["position", "cell-ana"], env, async (url) => {
    call++;
    if (call === 2) assert.equal(new URL(String(url)).pathname, "/v3/msr/cells/cell-ana/position");
    return call === 1 ? json(info) : json(ok);
  });
  assert.equal(served.status, 200);
  assert.deepEqual((await served.json()).data, ok);

  for (const bad of [
    { ...ok, cell_id: "otra" },
    { ...ok, position: { MXN: 1.5 } },
    { ...ok, frozen: "no" },
  ]) {
    let n = 0;
    const rejected = await handleMsrProxyRequest(request("position/cell-ana"), ["position", "cell-ana"], env,
      async () => (++n === 1 ? json(info) : json(bad)));
    assert.equal(rejected.status, 502);
  }

  const legacy = await handleMsrProxyRequest(request("balance/cell-ana"), ["balance", "cell-ana"], env, async () => json(info));
  assert.equal(legacy.status, 404);
});
