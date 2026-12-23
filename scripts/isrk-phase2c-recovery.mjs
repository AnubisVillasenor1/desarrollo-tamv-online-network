import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { evaluateLease, getIsrkStatus, appendIsrkAudit } from "../lib/isabella/isrk.ts";
function canonicalLease(lease){return JSON.stringify({schema:lease.schema,leaseId:lease.leaseId,runtimeId:lease.runtimeId,federation:lease.federation,capabilities:[...lease.capabilities].sort(),prohibitions:[...(lease.prohibitions||[])].sort(),policyVersion:lease.policyVersion,resourceLimits:lease.resourceLimits||{},dataScope:[...(lease.dataScope||[])].sort(),issuedAt:lease.issuedAt,expiresAt:lease.expiresAt,offlineAllowed:lease.offlineAllowed});}
const sign=(l,s)=>crypto.createHmac("sha256",s).update(canonicalLease(l)).digest("hex");
const now=new Date("2026-12-22T12:00:00Z");
const base={schema:"tamv.scl.v1",leaseId:"lease-rec-1",runtimeId:"isrk-f4-a",federation:"F4",capabilities:["health.read","local.read"],prohibitions:[],policyVersion:"v1",issuedAt:"2026-12-22T00:00:00.000Z",expiresAt:"2026-12-23T00:00:00.000Z",offlineAllowed:true};
const lease={...base,signature:sign(base,"secret-f4-a")};

process.env.ISRK_RUNTIME_ID="isrk-f4-a"; process.env.ISRK_FEDERATION="F4"; process.env.ISRK_DATA_DIR="./data/isrk/f4-a"; process.env.ISRK_SCL_SECRET="secret-f4-a"; process.env.ISRK_COORDINATOR_REACHABLE="false";

process.env.ISRK_STATE="RECOVERY_PENDING";
const pendingStatus=getIsrkStatus();
const pendingHealth=evaluateLease(lease,"health.read",now);
const pendingLocal=evaluateLease(lease,"local.read",now);
await appendIsrkAudit({runtimeId:"isrk-f4-a",state:"RECOVERY_PENDING",action:"phase2c.recovery_pending",decision:pendingLocal.decision,reason:pendingLocal.reason});

// simulated validation passed -> CONNECTED
process.env.ISRK_STATE="CONNECTED"; process.env.ISRK_COORDINATOR_REACHABLE="true";
const connectedStatus=getIsrkStatus();
const connectedLocal=evaluateLease(lease,"local.read",now);
await appendIsrkAudit({runtimeId:"isrk-f4-a",state:"CONNECTED",action:"phase2c.reintegrated",decision:connectedLocal.decision,reason:connectedLocal.reason});

const evidence={schema:"tamv.isrk.evidence.v1",phase:"2c",generatedAt:new Date().toISOString(),
  pending:{status:pendingStatus,pendingHealth,pendingLocal}, connected:{status:connectedStatus,connectedLocal},
  result:(pendingHealth.decision==="ALLOW" && pendingLocal.decision==="DENY" && pendingLocal.reason==="recovery_pending" && connectedLocal.decision==="ALLOW")?"PASS":"FAIL",
  note:"Simulación local de RECOVERY_PENDING -> CONNECTED. No demuestra validación real de integridad/software/attestation."};
fs.mkdirSync(path.resolve("evidence/isrk"),{recursive:true});
fs.writeFileSync(path.resolve("evidence/isrk/phase2c-recovery-pending.json"), JSON.stringify(evidence,null,2)+"\n","utf8");
console.log(JSON.stringify({result:evidence.result}));
if(evidence.result!=="PASS") process.exit(1);
