import test from "node:test";
import assert from "node:assert/strict";
import { createToipRecord, generateToipEd25519KeyPair } from "../lib/toip/v0_3.ts";
import { createIndependentSemanticAssessment, verifyIndependentSemanticAssessment } from "../lib/toip/semantic-assessment.ts";

function fixture() {
  const issuerKeys = generateToipEd25519KeyPair();
  const assessorKeys = generateToipEd25519KeyPair();
  const sourceContent = "Original source paragraph.";
  const evaluatedContent = "Transformed source paragraph.";
  const createdAt = new Date().toISOString();
  const sourceRecord = createToipRecord({
    recordId: "semantic:source-record", kind: "primary", issuer: "tamv:issuer",
    content: sourceContent, createdAt, policyVersion: "TOIP-0.3-test", maturity: "IMPLEMENTED",
    privateKeyPem: issuerKeys.privateKeyPem, publicKeyPem: issuerKeys.publicKeyPem,
  });
  const record = createToipRecord({
    recordId: "semantic:derived-record", kind: "derived", issuer: "tamv:issuer",
    content: evaluatedContent, createdAt, policyVersion: "TOIP-0.3-test", maturity: "IMPLEMENTED",
    parents: [{ recordId: sourceRecord.payload.recordId, digest: sourceRecord.recordDigest, relation: "derived_from" }],
    privateKeyPem: issuerKeys.privateKeyPem, publicKeyPem: issuerKeys.publicKeyPem,
  });
  return { issuerKeys, assessorKeys, sourceContent, evaluatedContent, sourceRecord, record };
}

function create(f, overrides = {}) {
  return createIndependentSemanticAssessment({
    record: f.record, sourceRecord: f.sourceRecord, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "modified", assessor: "tamv:independent-assessor",
    evidenceRefs: ["bookpi:evidence:source-01", "bookpi:evidence:comparison-01"],
    privateKeyPem: f.assessorKeys.privateKeyPem, publicKeyPem: f.assessorKeys.publicKeyPem,
    ...overrides,
  });
}

test("independent semantic assessment verifies against a signed source parent", () => {
  const f = fixture();
  const assessment = create(f);
  assert.equal(verifyIndependentSemanticAssessment(assessment, f.record, f.sourceRecord, f.sourceContent, f.evaluatedContent).valid, true);
});

test("semantic assessment rejects altered signature and source/output content", () => {
  const f = fixture();
  const assessment = create(f);
  assert.deepEqual(verifyIndependentSemanticAssessment({ ...assessment, signature: "AAAA" }, f.record, f.sourceRecord, f.sourceContent, f.evaluatedContent),
    { valid: false, code: "SIGNATURE_INVALID" });
  assert.deepEqual(verifyIndependentSemanticAssessment(assessment, f.record, f.sourceRecord, "tampered source", f.evaluatedContent),
    { valid: false, code: "SOURCE_RECORD_MISMATCH" });
  assert.deepEqual(verifyIndependentSemanticAssessment(assessment, f.record, f.sourceRecord, f.sourceContent, "tampered output"),
    { valid: false, code: "CONTENT_DIGEST_MISMATCH" });
});

test("semantic assessment rejects an assessor sharing issuer identity or key", () => {
  const f = fixture();
  assert.throws(() => create(f, { assessor: f.record.payload.issuer }), /distinct from the record issuer/);
  assert.throws(() => create(f, { privateKeyPem: f.issuerKeys.privateKeyPem, publicKeyPem: f.issuerKeys.publicKeyPem }),
    /distinct from the record issuer/);
});

test("preserved status requires identical source and evaluated content digests", () => {
  const f = fixture();
  assert.throws(() => create(f, { status: "preserved" }), /identical source and evaluated content digests/);
});

test("semantic assessment rejects a source not linked from the subject genealogy", () => {
  const f = fixture();
  const unrelated = createToipRecord({
    recordId: "semantic:unrelated-source", kind: "primary", issuer: "tamv:issuer",
    content: f.sourceContent, createdAt: new Date().toISOString(), policyVersion: "TOIP-0.3-test",
    maturity: "IMPLEMENTED", privateKeyPem: f.issuerKeys.privateKeyPem, publicKeyPem: f.issuerKeys.publicKeyPem,
  });
  assert.throws(() => createIndependentSemanticAssessment({
    record: f.record, sourceRecord: unrelated, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "modified", assessor: "tamv:independent-assessor", evidenceRefs: ["bookpi:evidence:comparison-06"],
    privateKeyPem: f.assessorKeys.privateKeyPem, publicKeyPem: f.assessorKeys.publicKeyPem,
  }), /signed source as a derived_from parent/);
});
