import { createHash } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { retrieveResearchContext, invalidateResearchCorpusCache } from "../lib/isabella/research-corpus.ts";

function fixture(t, rows) {
 const root = mkdtempSync(join(tmpdir(), "tamv-research-"));
 mkdirSync(join(root, "data/isabella"), { recursive: true });
 writeFileSync(join(root, "data/isabella/research-corpus.jsonl"), rows.map(x=>JSON.stringify(x)).join("\n")+"\n");
 t.after(()=>{invalidateResearchCorpusCache();rmSync(root,{recursive:true,force:true});});
 return root;
}
function row(id, content, title="Isabella") {
 return {schemaVersion:"tamv.isabella.research-chunk.v1",id,source:{sourceId:"test:"+id,path:"docs/"+id},metadata:{title,tags:["isabella"],url:null,doi:null},content,contentSha256:createHash("sha256").update(content).digest("hex"),provenance:{sourceVerification:"not_independently_verified",licenseVerification:"not_independently_verified"},retrieval:{eligible:true},training:{eligible:false}};
}
test("retrieves relevant research and marks unverified provenance", t=>{
 const root=fixture(t,[row("a","Isabella research corpus retrieval evidence","Research retrieval"),row("b","Tourism historic buildings")]);
 const result=retrieveResearchContext("research corpus retrieval",{root});
 assert.equal(result.status,"retrieved_unverified_sources");
 assert.equal(result.citations[0].id,"a");
 assert.equal(result.citations[0].trainingEligible,false);
 assert.match(result.context[0].text,/not_independently_verified/);
});
test("does not return unrelated chunks", t=>{
 const root=fixture(t,[row("a","Tourism historic buildings")]);
 assert.equal(retrieveResearchContext("quantum cryptography governance",{root}).status,"no_match");
});
test("fails closed on malformed corpus", t=>{
 const root=mkdtempSync(join(tmpdir(),"tamv-research-bad-"));
 mkdirSync(join(root,"data/isabella"),{recursive:true});
 writeFileSync(join(root,"data/isabella/research-corpus.jsonl"),"{bad json}\n");
 t.after(()=>{invalidateResearchCorpusCache();rmSync(root,{recursive:true,force:true});});
 assert.equal(retrieveResearchContext("isabella",{root}).status,"unavailable");
});
