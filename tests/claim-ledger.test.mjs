import test from "node:test";
import assert from "node:assert/strict";
import { validateEntry } from "../scripts/validate-claim-ledger.mjs";
const base = {schemaVersion:"tamv.claim-ledger.entry.v1",claimId:"claim:tamv.runtime.exists",claim:"El runtime consume el corpus.",language:"es",status:"specified",sources:[{sourceId:"repo:file",sourceType:"file",locator:"docs/runtime.md#L1",passage:"La especificación define el consumo.",relationship:"supports",verification:"passage_checked"}],contraryEvidence:[],review:{reviewState:"unreviewed",reviewedAt:null,method:"Inspección documental; no prueba de ejecución."},createdAt:"2026-12-18T00:00:00.000Z",updatedAt:"2026-12-18T00:00:00.000Z"};
test("accepts specified claim with traceable source",()=>assert.equal(validateEntry(base),true));
test("rejects production claim without implementation",()=>assert.throws(()=>validateEntry({...base,status:"observed_in_production"}),/requires implementation evidence/));
test("rejects evidence with empty passage",()=>assert.throws(()=>validateEntry({...base,sources:[{...base.sources[0],passage:" "}]},2),/empty passage/));
test("rejects unknown verification status",()=>assert.throws(()=>validateEntry({...base,sources:[{...base.sources[0],verification:"trusted"}]}),/invalid verification/));
