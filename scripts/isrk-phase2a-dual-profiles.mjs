import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { evaluateLease, getIsrkStatus, appendIsrkAudit } from "../lib/isabella/isrk.ts";

function canonicalLease(lease) {
  return JSON.stringify({
    schema: lease.schema, leaseId: lease.leaseId, runtimeId: lease.runtimeId, federation: lease.federation,
    capabilities: [...lease.capabilities].sort(), prohibitions: [...(lease.prohibitions||[])].sort(),
    policyVersion: lease.policyVersion, resourceLimits: lease.resourceLimits || {}, dataScope: [...(lease.dataScope||[])].sort(),
    issuedAt: lease.issuedAt, expiresAt: lease.expiresAt, offlineAllowed: lease.offlineAllowed,
  });
}
function sign(lease, secret){ return crypto.createHmac("sha256", secret).update(canonicalLease(lease)).digest("hex"); }

function runProfile(name, env, secret) {
  process.env.ISRK_RUNTIME_ID = env.ISRK_RUNTIME_ID;
  process.env.ISRK_FEDERATION = env.ISRK_FEDERATION;
  process.env.ISRK_STATE = env.ISRK_STATE;
  process.env.ISRK_COORDINATOR_REACHABLE = env.ISRK_COORDINATOR_REACHABLE;
  process.env.ISRK_DATA_DIR = env.ISRK_DATA_DIR;
  process.env.ISRK_SCL_SECRET = secret;
  const base = {
    schema:"tamv.scl.v1", leaseId:`lease-${name}-1`, runtimeId:env.ISRK_RUNTIME_ID, federation:env.ISRK_FEDERATION,
    capabilities:["health.read","local.read","local.plan"], prohibitions:["global.override"], policyVersion:"v1",
    issuedAt:"2026-12-22T00:00:00.000Z", expiresAt:"2026-12-23T00:00:00.000Z", offlineAllowed: name === "f4-b"
  };
  const lease = { ...base, signature: sign(base, secret) };
  const now = new Date("2026-12-22T12:00:00Z");
  const status = getIsrkStatus();
  const allowLocal = evaluateLease(lease, "local.read", now);
  const denyGlobal = evaluateLease(lease, "global.override", now);
  // Cross-check: signature from other runtime secret must fail.
  const wrong = { ...lease, signature: sign(base, secret + "-wrong") };
  const denyWrongSig = evaluateLease(wrong, "local.read", now);
  return { name, status, allowLocal, denyGlobal, denyWrongSig };
}

const a = runProfile("f4-a", {
  ISRK_RUNTIME_ID:"isrk-f4-a", ISRK_FEDERATION:"F4", ISRK_STATE:"CONNECTED", ISRK_COORDINATOR_REACHABLE:"true", ISRK_DATA_DIR:"./data/isrk/f4-a"
}, "secret-f4-a");
const b = runProfile("f4-b", {
  ISRK_RUNTIME_ID:"isrk-f4-b", ISRK_FEDERATION:"F4", ISRK_STATE:"ISLAND", ISRK_COORDINATOR_REACHABLE:"false", ISRK_DATA_DIR:"./data/isrk/f4-b"
}, "secret-f4-b");

// ensure separate audit dirs
const aAudit = path.resolve("data/isrk/f4-a/audit.jsonl");
const bAudit = path.resolve("data/isrk/f4-b/audit.jsonl");
fs.mkdirSync(path.dirname(aAudit), { recursive: true });
fs.mkdirSync(path.dirname(bAudit), { recursive: true });
// append evidence markers in each dir by switching env
process.env.ISRK_DATA_DIR="./data/isrk/f4-a"; process.env.ISRK_RUNTIME_ID="isrk-f4-a"; process.env.ISRK_STATE="CONNECTED";
await appendIsrkAudit({ runtimeId:"isrk-f4-a", state:"CONNECTED", action:"phase2a.evidence", decision:"ALLOW", reason:"dual_profile_check" });
process.env.ISRK_DATA_DIR="./data/isrk/f4-b"; process.env.ISRK_RUNTIME_ID="isrk-f4-b"; process.env.ISRK_STATE="ISLAND";
await appendIsrkAudit({ runtimeId:"isrk-f4-b", state:"ISLAND", action:"phase2a.evidence", decision:"ALLOW", reason:"dual_profile_check" });

const evidence = {
  schema:"tamv.isrk.evidence.v1",
  phase:"2a",
  generatedAt:new Date().toISOString(),
  profiles:[a,b],
  separateAuditDirs:{ f4a: fs.existsSync(aAudit), f4b: fs.existsSync(bAudit), different: aAudit !== bAudit },
  result: (a.allowLocal.decision==="ALLOW" && a.denyWrongSig.decision==="DENY" && b.allowLocal.decision==="ALLOW" && b.denyWrongSig.decision==="DENY" && a.status.runtimeId!=="isrk-f4-b") ? "PASS" : "FAIL",
  note:"Prueba local de dos perfiles F4-A/F4-B con IDs/estados/secretos/data dirs separados. No demuestra aislamiento L3/L4 ni SSAC."
};
fs.mkdirSync(path.resolve("evidence/isrk"),{recursive:true});
fs.writeFileSync(path.resolve("evidence/isrk/phase2a-dual-profiles.json"), JSON.stringify(evidence,null,2)+"\n","utf8");
console.log(JSON.stringify({result:evidence.result, a:a.status.runtimeId, b:b.status.runtimeId}));
if(evidence.result!=="PASS") process.exit(1);
