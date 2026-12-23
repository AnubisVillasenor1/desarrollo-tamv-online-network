import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { evaluateLease, getIsrkStatus, appendIsrkAudit } from "../lib/isabella/isrk.ts";

process.env.ISRK_SCL_SECRET = process.env.ISRK_SCL_SECRET || "dev-secret-isrk-1234567890";
process.env.ISRK_COORDINATOR_REACHABLE = "false";
process.env.ISRK_STATE = "ISLAND";
process.env.ISRK_RUNTIME_ID = process.env.ISRK_RUNTIME_ID || "isrk-f4-b-local";
process.env.ISRK_FEDERATION = process.env.ISRK_FEDERATION || "F4";

function canonicalLease(lease) {
  return JSON.stringify({
    schema: lease.schema, leaseId: lease.leaseId, runtimeId: lease.runtimeId, federation: lease.federation,
    capabilities: [...lease.capabilities].sort(), prohibitions: [...(lease.prohibitions||[])].sort(),
    policyVersion: lease.policyVersion, resourceLimits: lease.resourceLimits || {}, dataScope: [...(lease.dataScope||[])].sort(),
    issuedAt: lease.issuedAt, expiresAt: lease.expiresAt, offlineAllowed: lease.offlineAllowed,
  });
}
function sign(lease){ return crypto.createHmac("sha256", process.env.ISRK_SCL_SECRET).update(canonicalLease(lease)).digest("hex"); }

const base = {
  schema:"tamv.scl.v1", leaseId:"lease-island-1", runtimeId:process.env.ISRK_RUNTIME_ID, federation:"F4",
  capabilities:["health.read","local.read"], prohibitions:["global.sync"], policyVersion:"v1",
  issuedAt:"2026-12-22T00:00:00.000Z", expiresAt:"2026-12-23T00:00:00.000Z", offlineAllowed:true
};
const lease = { ...base, signature: sign(base) };
const now = new Date("2026-12-22T12:00:00Z");
const status = getIsrkStatus();
const allow = evaluateLease(lease, "local.read", now);
const denyGlobal = evaluateLease(lease, "global.sync", now);
const denyExpired = evaluateLease(lease, "local.read", new Date("2026-12-24T00:00:00Z"));
const audit = await appendIsrkAudit({ runtimeId: status.runtimeId, state: status.state, action:"isrk.1d.evidence", decision:"ALLOW", reason:"offline_local_evaluation" });

const evidence = {
  schema: "tamv.isrk.evidence.v1",
  phase: "1d",
  generatedAt: new Date().toISOString(),
  coordinatorReachable: false,
  status,
  checks: { allow, denyGlobal, denyExpired },
  auditEntry: { seq: audit.seq, hash: audit.hash, prevHash: audit.prevHash },
  result: allow.decision==="ALLOW" && denyGlobal.decision==="DENY" && denyExpired.decision==="DENY" ? "PASS" : "FAIL",
  note: "Prueba local sin coordinador (funciones ISRK). No demuestra SSAC/L3/L4 ni despliegue distribuido."
};
const outDir = path.resolve("evidence/isrk");
fs.mkdirSync(outDir,{recursive:true});
const out = path.join(outDir, "phase1d-no-coordinator.json");
fs.writeFileSync(out, JSON.stringify(evidence,null,2)+"\n","utf8");
console.log(JSON.stringify({out, result:evidence.result, state:status.state, seq:audit.seq}));
if (evidence.result !== "PASS") process.exit(1);
