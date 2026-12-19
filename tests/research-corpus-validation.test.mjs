import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { validateResearchCorpus } from "../scripts/validate-research-corpus.mjs";
const sha256 = value => createHash("sha256").update(value).digest("hex");
function chunk(id, content) {
 return {schemaVersion:"tamv.isabella.research-chunk.v1",id:id.repeat(64).slice(0,64),source:{sourceId:"source:"+id},metadata:{title:"Research"},content,contentSha256:sha256(content),provenance:{bundleSha256:"b".repeat(64)},retrieval:{eligible:true},training:{eligible:false}};
}
test("accepts a traceable retrieval chunk with training disabled",()=>{
 const raw=JSON.stringify(chunk("a","Research source text"))+"\n";
 const report={schemaVersion:"tamv.undermind.sync-report.v1",retrievalChunks:1,trainingEligibleChunks:0};
 assert.equal(validateResearchCorpus(raw,report).status,"valid");
});
test("rejects tampered content hash",()=>{
 const row=chunk("a","Original text"); row.content="Tampered text";
 assert.throws(()=>validateResearchCorpus(JSON.stringify(row)),/SHA-256 mismatch/);
});
test("rejects any chunk enabled for training",()=>{
 const row=chunk("a","Research source text"); row.training.eligible=true;
 assert.throws(()=>validateResearchCorpus(JSON.stringify(row)),/training must remain disabled/);
});
test("rejects report counts that disagree with corpus",()=>{
 const raw=JSON.stringify(chunk("a","Research source text"));
 assert.throws(()=>validateResearchCorpus(raw,{schemaVersion:"tamv.undermind.sync-report.v1",retrievalChunks:2,trainingEligibleChunks:0}),/count does not match/);
});
