import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { createToipRecord, generateToipEd25519KeyPair, verifyToipRecord, verifyToipGenealogy, toipMerkleRoot, toipRecordToBookpiInput } from "../lib/toip/v0_3.ts";
import { registerVerifiedToipRecordInBookpi } from "../lib/toip/bookpi-bridge.ts";
import { BookpiEvidenceRegistry } from "../lib/isabella/cognitive/bookpi-evidence-registry.ts";
class MemoryStore { records = new Map(); async get(id) { return this.records.get(id) ?? null; } async putIfAbsent(record) { if (this.records.has(record.id)) return "exists"; this.records.set(record.id, structuredClone(record)); return "inserted"; } }
const keys = generateToipEd25519KeyPair();
const root = () => createToipRecord({ recordId:"doc:origin-1", kind:"primary", issuer:"tamv:key-1", content:"Fuente primaria TAMV", createdAt:"2026-12-24T00:00:00Z", policyVersion:"PNSAO-0.3", maturity:"TESTED", federationId:"F7", privateKeyPem:keys.privateKeyPem, publicKeyPem:keys.publicKeyPem });
test("Ed25519 signature and SHA-256 content integrity verify", () => { const r=root(); assert.equal(verifyToipRecord(r,"Fuente primaria TAMV").valid,true); assert.deepEqual(verifyToipRecord(r,"contenido alterado"),{valid:false,code:"CONTENT_DIGEST_MISMATCH"}); assert.equal(verifyToipRecord({...r,payload:{...r.payload,issuer:"forged"}},"Fuente primaria TAMV").valid,false); });
test("tampered signature and substituted public key are rejected", () => {
 const r = root();
 assert.deepEqual(verifyToipRecord({ ...r, signature: "AAAA" }, "Fuente primaria TAMV"), { valid: false, code: "SIGNATURE_INVALID" });
 const other = generateToipEd25519KeyPair();
 const substitutedKey = Buffer.from(other.publicKeyPem.replace(/-----[^-]+-----/g, "").replace(/\s/g, ""), "base64").toString("base64");
 const fingerprint = createHash("sha256").update(Buffer.from(substitutedKey, "base64")).digest("hex");
 assert.deepEqual(verifyToipRecord({ ...r, publicKey: substitutedKey, keyFingerprint: fingerprint }, "Fuente primaria TAMV"), { valid: false, code: "SIGNATURE_INVALID" });
});
test("genealogy rejects a tampered record even when parent links still look consistent", () => {
 const p = root();
 const child = createToipRecord({ recordId:"doc:child-signed", kind:"derived", issuer:"tamv:key-1", content:"Resumen", createdAt:"2026-12-24T00:01:00Z", parents:[{recordId:p.payload.recordId,digest:p.recordDigest,relation:"derived_from"}], policyVersion:"PNSAO-0.3", maturity:"TESTED", federationId:"F2", privateKeyPem:keys.privateKeyPem, publicKeyPem:keys.publicKeyPem });
 const forged = { ...child, payload: { ...child.payload, issuer: "tamv:forged-issuer" } };
 const result = verifyToipGenealogy([p, forged]);
 assert.equal(result.valid, false);
 assert.ok(result.errors.some(error => error.startsWith("invalid_record:doc:child-signed:RECORD_DIGEST_MISMATCH")));
});
test("semantic assessments require assessor and evidence references", () => {
 assert.throws(() => createToipRecord({ recordId:"doc:semantic-invalid", kind:"primary", issuer:"tamv:key-1", content:"source", createdAt:"2026-12-24T00:00:00Z", policyVersion:"PNSAO-0.3", maturity:"IMPLEMENTED", semanticAssessment:{status:"preserved",assessor:"reviewer",evidenceRefs:[]}, privateKeyPem:keys.privateKeyPem, publicKeyPem:keys.publicKeyPem }), /Invalid TOIP/);
});
test("primary records cannot have parents and derived records require parents", () => {
 assert.throws(()=>createToipRecord({recordId:"doc:bad",kind:"primary",issuer:"x",content:"x",createdAt:"2026-12-24T00:00:00Z",parents:[{recordId:"parent",digest:"a".repeat(64),relation:"derived_from"}],policyVersion:"p1",maturity:"IMPLEMENTED",privateKeyPem:keys.privateKeyPem,publicKeyPem:keys.publicKeyPem}),/Invalid TOIP/);
 assert.throws(()=>createToipRecord({recordId:"doc:bad-derived",kind:"derived",issuer:"x",content:"x",createdAt:"2026-12-24T00:00:00Z",policyVersion:"p1",maturity:"IMPLEMENTED",privateKeyPem:keys.privateKeyPem,publicKeyPem:keys.publicKeyPem}),/Invalid TOIP/);
});
test("genealogy verifies parent digests and rejects missing parents", () => { const p=root(); const c=createToipRecord({recordId:"doc:child",kind:"derived",issuer:"tamv:key-1",content:"Resumen",createdAt:"2026-12-24T00:01:00Z",parents:[{recordId:p.payload.recordId,digest:p.recordDigest,relation:"derived_from"}],policyVersion:"PNSAO-0.3",maturity:"TESTED",federationId:"F2",privateKeyPem:keys.privateKeyPem,publicKeyPem:keys.publicKeyPem}); assert.deepEqual(verifyToipGenealogy([p,c]),{valid:true,errors:[]}); assert.equal(verifyToipGenealogy([c]).valid,false); const altered={...c,payload:{...c.payload,parents:[{...c.payload.parents[0],digest:"b".repeat(64)}]}}; assert.equal(verifyToipGenealogy([p,altered]).valid,false); });
test("Merkle root is deterministic, order-sensitive and validates inputs", () => { const a=root(); const b=createToipRecord({recordId:"doc:origin-2",kind:"primary",issuer:"tamv:key-1",content:"otra fuente",createdAt:"2026-12-24T00:00:01Z",policyVersion:"PNSAO-0.3",maturity:"TESTED",privateKeyPem:keys.privateKeyPem,publicKeyPem:keys.publicKeyPem}); assert.equal(toipMerkleRoot([a.recordDigest,b.recordDigest]),toipMerkleRoot([a.recordDigest,b.recordDigest])); assert.notEqual(toipMerkleRoot([a.recordDigest,b.recordDigest]),toipMerkleRoot([b.recordDigest,a.recordDigest])); assert.throws(()=>toipMerkleRoot([])); assert.throws(()=>toipMerkleRoot(["bad"])); });
test("BookPI projection carries TOIP digest metadata without claiming persistence", () => { const r=root(); const b=toipRecordToBookpiInput(r,"Fuente primaria"); assert.equal(b.kind,"document"); assert.equal(b.contentSha256,r.payload.contentDigest.value); assert.equal(b.metadata.recordDigest,r.recordDigest); assert.match(b.id,/^toip:[a-f0-9]{64}$/); });

test("TOIP-to-BookPI bridge verifies signed bytes before durable-registry adapter", async () => {
 const store = new MemoryStore();
 const registry = new BookpiEvidenceRegistry(store);
 const r = root();
 const ok = await registerVerifiedToipRecordInBookpi(registry,r,"Fuente primaria TAMV","Fuente primaria");
 assert.equal(ok.ok,true);
 assert.equal(store.records.size,1);
 if (ok.ok) assert.equal(ok.record.metadata.recordDigest,r.recordDigest);
 const rejected = await registerVerifiedToipRecordInBookpi(registry,r,"bytes alterados","Fuente primaria");
 assert.deepEqual(rejected,{ok:false,code:"TOIP_VERIFICATION_FAILED",detail:"CONTENT_DIGEST_MISMATCH"});
 assert.equal(store.records.size,1,"invalid content must never reach the evidence store");
});

test("genealogy verification rejects malformed untrusted entries without throwing", () => {
 const source = root();
 const malformedParent = { ...source, payload: { ...source.payload, parents: [null] } };
 assert.doesNotThrow(() => verifyToipGenealogy([null, malformedParent]));
 const result = verifyToipGenealogy([null, malformedParent]);
 assert.equal(result.valid, false);
 assert.ok(result.errors.some(error => error.startsWith("invalid_record:unknown:INVALID_SHAPE")));
 assert.ok(result.errors.some(error => error.startsWith("invalid_record:doc:origin-1:INVALID_SHAPE")));
});
