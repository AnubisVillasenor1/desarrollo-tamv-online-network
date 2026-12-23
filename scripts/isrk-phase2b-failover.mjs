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
const sign=(l,s)=>crypto.createHmac("sha256",s).update(canonicalLease(l)).digest("hex");
const now=new Date("2026-12-22T12:00:00Z");

// F4-A compromised/quarantined
process.env.ISRK_RUNTIME_ID="isrk-f4-a"; process.env.ISRK_FEDERATION="F4"; process.env.ISRK_STATE="QUARANTINED"; process.env.ISRK_COORDINATOR_REACHABLE="false"; process.env.ISRK_DATA_DIR="./data/isrk/f4-a"; process.env.ISRK_SCL_SECRET="secret-f4-a";
const aStatus=getIsrkStatus();
const leaseA={schema:"tamv.scl.v1",leaseId:"lease-a",runtimeId:"isrk-f4-a",federation:"F4",capabilities:["local.read"],prohibitions:[],policyVersion:"v1",issuedAt:"2026-12-22T00:00:00.000Z",expiresAt:"2026-12-23T00:00:00.000Z",offlineAllowed:true};
leaseA.signature=sign(leaseA,"secret-f4-a");
const aDecision=evaluateLease(leaseA,"local.read",now);
await appendIsrkAudit({runtimeId:aStatus.runtimeId,state:aStatus.state,action:"phase2b.quarantine",decision:aDecision.decision,reason:aDecision.reason});

// F4-B survives in island mode
process.env.ISRK_RUNTIME_ID="isrk-f4-b"; process.env.ISRK_FEDERATION="F4"; process.env.ISRK_STATE="ISLAND"; process.env.ISRK_COORDINATOR_REACHABLE="false"; process.env.ISRK_DATA_DIR="./data/isrk/f4-b"; process.env.ISRK_SCL_SECRET="secret-f4-b";
const bStatus=getIsrkStatus();
const leaseB={schema:"tamv.scl.v1",leaseId:"lease-b",runtimeId:"isrk-f4-b",federation:"F4",capabilities:["local.read","health.read"],prohibitions:[],policyVersion:"v1",issuedAt:"2026-12-22T00:00:00.000Z",expiresAt:"2026-12-23T00:00:00.000Z",offlineAllowed:true};
leaseB.signature=sign(leaseB,"secret-f4-b");
const bDecision=evaluateLease(leaseB,"local.read",now);
const bDeniedGlobal=evaluateLease({...leaseB,capabilities:["global.sync"],signature:sign({...leaseB,capabilities:["global.sync"]},"secret-f4-b")},"global.sync",now);
await appendIsrkAudit({runtimeId:bStatus.runtimeId,state:bStatus.state,action:"phase2b.island_continue",decision:bDecision.decision,reason:bDecision.reason});

const evidence={schema:"tamv.isrk.evidence.v1",phase:"2b",generatedAt:new Date().toISOString(),
  scenario:"F4-A quarantined/compromised simulation; F4-B island continuity",
  a:{status:aStatus,decision:aDecision}, b:{status:bStatus,decision:bDecision,denyGlobal:bDeniedGlobal},
  result:(aDecision.decision==="DENY" && aDecision.reason==="quarantined" && bDecision.decision==="ALLOW" && bDeniedGlobal.decision==="DENY")?"PASS":"FAIL",
  note:"Simulación local. No demuestra compromiso real detectado, aislamiento L3/L4, ni SSAC 1/14."};
fs.mkdirSync(path.resolve("evidence/isrk"),{recursive:true});
fs.writeFileSync(path.resolve("evidence/isrk/phase2b-quarantine-f4a-f4b-continues.json"), JSON.stringify(evidence,null,2)+"\n","utf8");
console.log(JSON.stringify({result:evidence.result, a:aDecision.reason, b:bDecision.reason}));
if(evidence.result!=="PASS") process.exit(1);
