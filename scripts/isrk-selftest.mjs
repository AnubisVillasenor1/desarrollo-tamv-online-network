import assert from "node:assert/strict";
import { evaluateLease, verifyLeaseSignature, signLease } from "../lib/isabella/isrk.ts";

process.env.ISRK_SCL_SECRET = "test-secret-12345678901234567890";
process.env.ISRK_STATE = "CONNECTED";

function signable(lease) {
  const { signature, ...rest } = lease;
  return rest;
}
function canonicalLease(lease) {
  return JSON.stringify({
    schema: lease.schema,
    leaseId: lease.leaseId,
    runtimeId: lease.runtimeId,
    federation: lease.federation,
    capabilities: [...lease.capabilities].sort(),
    prohibitions: [...(lease.prohibitions||[])].sort(),
    policyVersion: lease.policyVersion,
    resourceLimits: lease.resourceLimits || {},
    dataScope: [...(lease.dataScope||[])].sort(),
    issuedAt: lease.issuedAt,
    expiresAt: lease.expiresAt,
    offlineAllowed: lease.offlineAllowed,
  });
}
async function hmac(payload) {
  const crypto = await import("node:crypto");
  return crypto.createHmac("sha256", process.env.ISRK_SCL_SECRET).update(payload).digest("hex");
}

const base = {
  schema: "tamv.scl.v1",
  leaseId: "lease-1",
  runtimeId: "isrk-local-01",
  federation: "F4",
  capabilities: ["local.read", "health.read"],
  prohibitions: ["admin.destroy"],
  policyVersion: "v1",
  issuedAt: "2026-12-22T00:00:00.000Z",
  expiresAt: "2026-12-23T00:00:00.000Z",
  offlineAllowed: false,
};
const sig = await hmac(canonicalLease(base));
const lease = { ...base, signature: sig };

assert.equal(verifyLeaseSignature(lease).ok, true);
assert.deepEqual(evaluateLease(lease, "local.read", new Date("2026-12-22T12:00:00Z")).decision, "ALLOW");
assert.deepEqual(evaluateLease(lease, "admin.destroy", new Date("2026-12-22T12:00:00Z")).decision, "DENY");
assert.deepEqual(evaluateLease(lease, "missing.cap", new Date("2026-12-22T12:00:00Z")).decision, "DENY");
assert.deepEqual(evaluateLease(lease, "local.read", new Date("2026-12-24T00:00:00Z")).reason, "lease_expired");

process.env.ISRK_STATE = "ISLAND";
assert.deepEqual(evaluateLease(lease, "local.read", new Date("2026-12-22T12:00:00Z")).reason, "offline_not_allowed");
const leaseOffline = { ...base, offlineAllowed: true, signature: await hmac(canonicalLease({ ...base, offlineAllowed: true })) };
assert.deepEqual(evaluateLease(leaseOffline, "local.read", new Date("2026-12-22T12:00:00Z")).decision, "ALLOW");

process.env.ISRK_STATE = "QUARANTINED";
assert.deepEqual(evaluateLease(leaseOffline, "local.read", new Date("2026-12-22T12:00:00Z")).reason, "quarantined");

process.env.ISRK_STATE = "DEGRADED";
const leaseGlobal = { ...base, capabilities: ["global.sync"], offlineAllowed: true, signature: await hmac(canonicalLease({ ...base, capabilities: ["global.sync"], offlineAllowed: true })) };
assert.deepEqual(evaluateLease(leaseGlobal, "global.sync", new Date("2026-12-22T12:00:00Z")).reason, "global_action_requires_connected");

// Roundtrip: signLease produces a verifiable signature (single-source canonicalization).
process.env.ISRK_STATE = "CONNECTED";
const now = new Date("2026-12-22T12:00:00Z");
const baseUnsigned = { schema:"tamv.scl.v1", leaseId:"l4", runtimeId:"isrk-local-01", federation:"F4", capabilities:["local.read"], prohibitions:[], policyVersion:"v1", resourceLimits:{}, dataScope:[], issuedAt:"2026-12-22T00:00:00.000Z", expiresAt:"2026-12-23T00:00:00.000Z", offlineAllowed:false };
const signed = { ...baseUnsigned, signature: signLease(baseUnsigned) };
assert.equal(evaluateLease(signed, "local.read", now).decision, "ALLOW", "signed roundtrip allow");
const signedTampered = { ...signed, capabilities:["local.read","global.admin"] };
assert.equal(evaluateLease(signedTampered, "global.admin", now).reason, "signature_invalid", "tamper after sign denied");

console.log("isrk-selftest: ok");

