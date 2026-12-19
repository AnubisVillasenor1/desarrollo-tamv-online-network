import { evaluateMLOpsPolicy } from "../lib/isabella/mlops-policy.ts";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import { aibomSigningPayload, canonicalJson, heptaVotePayload, sha256Hex, verifyAibomSignature, verifyHeptaQuorum } from "../lib/isabella/mlops-crypto.ts";
import { computeDistributionDrift } from "../lib/isabella/mlops-metrics.ts";
import { readFile } from "node:fs/promises";

function keyPair(){const kp=generateKeyPairSync("ed25519"),der=kp.publicKey.export({type:"spki",format:"der"});return {privateKey:kp.privateKey,publicKeyHex:der.subarray(der.length-32).toString("hex")};}
test("canonical JSON is deterministic and rejects unsupported values",()=>{assert.equal(canonicalJson({z:1,a:{y:2,b:true}}),'{"a":{"b":true,"y":2},"z":1}');assert.throws(()=>canonicalJson({x:Number.NaN}),/CANONICAL_NUMBER_NOT_FINITE/);});
test("AIBOM JSON-LD signature checks trusted Ed25519 key, exact digest and payload",()=>{
 const k=keyPair(),id="18d2a0ae-16b9-4f6e-8c0d-df3f02c3e708",weights="a".repeat(64);
 const input={modelId:id,spdxId:"SPDXRef-TAMV-Isabella-001",schemaVersion:"3.0.0-AI",weightsSha256:weights,weightsUri:"tamv-db://isabella_ml_models/"+id,
  manifestJson:{"@context":"https://spdx.org/rdf/3.0.1/spdx-context.jsonld","@graph":[{"@id":"SPDXRef-Model",weightsSha256:weights}]}};
 const payload=aibomSigningPayload(input),sig=sign(null,Buffer.from(payload),k.privateKey).toString("base64");
 assert.equal(verifyAibomSignature({...input,signedPayloadHash:sha256Hex(payload),ed25519Signature:sig,signerPublicKeyHex:k.publicKeyHex},k.publicKeyHex).ok,true);
 assert.equal(verifyAibomSignature({...input,spdxId:"SPDXRef-Tampered",signedPayloadHash:sha256Hex(payload),ed25519Signature:sig,signerPublicKeyHex:k.publicKeyHex},k.publicKeyHex).ok,false);
 assert.equal(verifyAibomSignature({...input,signedPayloadHash:sha256Hex(payload),ed25519Signature:sig,signerPublicKeyHex:k.publicKeyHex}, "b".repeat(64)).ok,false);
});
test("promotion requires a fresh signed vote from each F1-F7 federation",()=>{
 const subject={modelId:"18d2a0ae-16b9-4f6e-8c0d-df3f02c3e708",weightsSha256:"c".repeat(64),manifestId:"c61c9441-9890-4e58-b135-8f991f814d43",targetStatus:"PRODUCTION"};
 const now=Date.parse("2026-12-18T20:00:00.000Z"),nodes=[],votes=[];
 for(let i=1;i<=7;i++){const k=keyPair(),f="F"+i,nodeId="tamv-"+f.toLowerCase()+"-test",node={federationCode:f,nodeId,publicKeyHex:k.publicKeyHex};nodes.push(node);
  const v={federationCode:f,nodeId,issuedAt:new Date(now-10000).toISOString()};votes.push({...v,signatureBase64:sign(null,Buffer.from(heptaVotePayload(subject,v)),k.privateKey).toString("base64")});}
 assert.equal(verifyHeptaQuorum(votes,nodes,subject,now).ok,true);
 assert.equal(verifyHeptaQuorum(votes.slice(1),nodes,subject,now).ok,false);
 assert.equal(verifyHeptaQuorum(votes,nodes,{...subject,weightsSha256:"d".repeat(64)},now).ok,false);
 assert.equal(verifyHeptaQuorum(votes,nodes,subject,now+600000).ok,false);
});
test("KS/PSI/MMD detect shifted and preserve stable feature",()=>{
 const reference=Array.from({length:100},(_,i)=>[i/100,(i%7)/7]),current=Array.from({length:100},(_,i)=>[5+i/100,(i%7)/7]);
 const result=computeDistributionDrift({featureNames:["shifted","stable"],reference,current});
 assert.equal(result.length,2);assert.ok(result[0].ksStatistic>0.9);assert.ok(result[0].psiScore>0.2);assert.equal(result[0].driftDetected,true);
 assert.equal(result[1].driftDetected,false);assert.ok(result.every(x=>Number.isFinite(x.ksPValue)&&Number.isFinite(x.mmdDistance)));
});
test("migration has append-only receipts, fenced jobs and no automatic model activation",async()=>{
 const migration=await readFile(new URL("../migrations/0055_isabella_mlops_governance.sql",import.meta.url),"utf8");
 assert.match(migration,/BEFORE UPDATE OR DELETE/);
 assert.match(migration,/BEFORE TRUNCATE/);
 assert.match(migration,/lease_token/);
 assert.match(migration,/SKIP LOCKED/);
 assert.match(migration,/DEFAULT false/);
});
test("runtime endpoints require separate credential scopes, signed manifest and seven-node quorum",async()=>{
 const root=new URL("../app/api/v1/isabella/ml/",import.meta.url);
 const registry=await readFile(new URL("registry/route.ts",root),"utf8");
 const promotion=await readFile(new URL("models/[id]/promote/route.ts",root),"utf8");
 const drift=await readFile(new URL("drift/route.ts",root),"utf8");
 const jobs=await readFile(new URL("jobs/route.ts",root),"utf8");
 const predict=await readFile(new URL("predict/route.ts",root),"utf8");
 assert.match(registry,/ISABELLA_ML_TRAIN_TOKEN/);assert.match(registry,/verifyAibomSignature/);
 assert.match(promotion,/ISABELLA_ML_REVIEW_TOKEN/);assert.match(promotion,/verifyHeptaQuorum/);
 assert.match(drift,/QUARANTINED/);assert.match(jobs,/SKIP LOCKED/);
 assert.match(predict,/GOVERNED_PRODUCTION_MODEL_REQUIRED/);assert.match(predict,/appendMLReceipt/);
});


test("MLOps constitutional policy multiplies all five server-evaluated factors",()=>{
 const safe={identityVerified:true,authorityGranted:true,policyCompliant:true,evidenceValidated:true,safetyPassed:true};
 const allowed=evaluateMLOpsPolicy(safe);assert.equal(allowed.allowed,true);assert.equal(allowed.allowProduct,1);assert.deepEqual(allowed.failedFactors,[]);
 const denied=evaluateMLOpsPolicy({...safe,evidenceValidated:false,safetyPassed:false,safetyReasons:["HEPTA_HEARTBEAT_STALE_OR_FEDERATION_MISSING"]});
 assert.equal(denied.allowed,false);assert.equal(denied.allowProduct,0);assert.ok(denied.failedFactors.includes("EVIDENCE"));assert.ok(denied.failedFactors.includes("SAFETY"));assert.ok(denied.reasons.includes("HEPTA_HEARTBEAT_STALE_OR_FEDERATION_MISSING"));
});
