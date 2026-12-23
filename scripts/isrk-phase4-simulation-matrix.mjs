import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { evaluateLease, getIsrkStatus, appendIsrkAudit } from "../lib/isabella/isrk.ts";
function canonicalLease(lease){return JSON.stringify({schema:lease.schema,leaseId:lease.leaseId,runtimeId:lease.runtimeId,federation:lease.federation,capabilities:[...lease.capabilities].sort(),prohibitions:[...(lease.prohibitions||[])].sort(),policyVersion:lease.policyVersion,resourceLimits:lease.resourceLimits||{},dataScope:[...(lease.dataScope||[])].sort(),issuedAt:lease.issuedAt,expiresAt:lease.expiresAt,offlineAllowed:lease.offlineAllowed});}
const sign=(l,s)=>crypto.createHmac("sha256",s).update(canonicalLease(l)).digest("hex");
const now=new Date("2026-12-22T12:00:00Z");
const runtimes=[];
for (const f of ["f1","f2","f3","f4","f5","f6","f7"]) for (const r of ["a","b"]) runtimes.push(`isrk-${f}-${r}`);
const results=[];
for (const survivor of runtimes) {
  process.env.ISRK_RUNTIME_ID=survivor; process.env.ISRK_FEDERATION=survivor.split("-")[1].toUpperCase();
  process.env.ISRK_STATE="ISLAND"; process.env.ISRK_COORDINATOR_REACHABLE="false"; process.env.ISRK_DATA_DIR=`./data/isrk/${survivor}`; process.env.ISRK_SCL_SECRET=`secret-${survivor}`;
  const base={schema:"tamv.scl.v1",leaseId:`lease-${survivor}`,runtimeId:survivor,federation:process.env.ISRK_FEDERATION,capabilities:["health.read","local.read"],prohibitions:[],policyVersion:"v1",issuedAt:"2026-12-22T00:00:00.000Z",expiresAt:"2026-12-23T00:00:00.000Z",offlineAllowed:true};
  const lease={...base,signature:sign(base,process.env.ISRK_SCL_SECRET)};
  const allow=evaluateLease(lease,"local.read",now);
  const denyGlobal=evaluateLease({...lease,capabilities:["global.sync"],signature:sign({...base,capabilities:["global.sync"]},process.env.ISRK_SCL_SECRET)},"global.sync",now);
  await appendIsrkAudit({runtimeId:survivor,state:"ISLAND",action:"phase4.simulated_survivor",decision:allow.decision,reason:allow.reason});
  results.push({survivor, allow:allow.decision, denyGlobal:denyGlobal.decision, pass: allow.decision==="ALLOW" && denyGlobal.decision==="DENY"});
}
const evidence={schema:"tamv.isrk.evidence.v1",phase:"4-simulation",generatedAt:new Date().toISOString(),total:runtimes.length,pass:results.filter(r=>r.pass).length,fail:results.filter(r=>!r.pass).length,results,
  result: results.every(r=>r.pass)?"PASS_SIMULATION":"FAIL",
  note:"SIMULACIÓN LÓGICA LOCAL únicamente. NO es prueba SSAC 1/14 real. Falta aislamiento L3/L4, hosts/VMs independientes, compromiso controlado, desconexión de red real y evidencia de laboratorio."};
fs.mkdirSync(path.resolve("evidence/isrk"),{recursive:true});
fs.writeFileSync(path.resolve("evidence/isrk/phase4-ssac-simulation-matrix.json"), JSON.stringify(evidence,null,2)+"\n","utf8");
console.log(JSON.stringify({result:evidence.result,pass:evidence.pass,total:evidence.total}));
if(evidence.result!=="PASS_SIMULATION") process.exit(1);

