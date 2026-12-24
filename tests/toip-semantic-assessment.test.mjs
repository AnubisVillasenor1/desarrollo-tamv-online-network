import test from "node:test";
import assert from "node:assert/strict";
import { createToipRecord, generateToipEd25519KeyPair } from "../lib/toip/v0_3.ts";
import { createIndependentSemanticAssessment, verifyIndependentSemanticAssessment } from "../lib/toip/semantic-assessment.ts";

function fixture() {
  const issuerKeys = generateToipEd25519KeyPair();
  const assessorKeys = generateToipEd25519KeyPair();
  const sourceContent = "Original source paragraph.";
  const evaluatedContent = "Transformed source paragraph.";
  const record = createToipRecord({
    recordId: "semantic:test-record",
    kind: "primary",
    issuer: "tamv:issuer",
    content: evaluatedContent,
    createdAt: new Date().toISOString(),
    policyVersion: "TOIP-0.3-test",
    maturity: "IMPLEMENTED",
    privateKeyPem: issuerKeys.privateKeyPem,
    publicKeyPem: issuerKeys.publicKeyPem,
  });
  return { issuerKeys, assessorKeys, sourceContent, evaluatedContent, record };
}

test("independent semantic assessment verifies with a separate Ed25519 assessor key", () => {
  const f = fixture();
  const assessment = createIndependentSemanticAssessment({
    record: f.record,
    sourceContent: f.sourceContent,
    evaluatedContent: f.evaluatedContent,
    status: "modified",
    assessor: "tamv:independent-assessor",
    evidenceRefs: ["bookpi:evidence:source-01", "bookpi:evidence:comparison-01"],
    privateKeyPem: f.assessorKeys.privateKeyPem,
    publicKeyPem: f.assessorKeys.publicKeyPem,
  });
  assert.equal(verifyIndependentSemanticAssessment(assessment, f.record, f.sourceContent, f.evaluatedContent).valid, true);
});

test("semantic assessment rejects altered signature and content", () => {
  const f = fixture();
  const assessment = createIndependentSemanticAssessment({
    record: f.record, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "modified", assessor: "tamv:independent-assessor",
    evidenceRefs: ["bookpi:evidence:comparison-02"],
    privateKeyPem: f.assessorKeys.privateKeyPem, publicKeyPem: f.assessorKeys.publicKeyPem,
  });
  assert.deepEqual(verifyIndependentSemanticAssessment({ ...assessment, signature: "AAAA" }, f.record, f.sourceContent, f.evaluatedContent),
    { valid: false, code: "SIGNATURE_INVALID" });
  assert.deepEqual(verifyIndependentSemanticAssessment(assessment, f.record, "tampered source", f.evaluatedContent),
    { valid: false, code: "CONTENT_DIGEST_MISMATCH" });
});

test("semantic assessment rejects an assessor sharing issuer identity or key", () => {
  const f = fixture();
  assert.throws(() => createIndependentSemanticAssessment({
    record: f.record, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "modified", assessor: f.record.payload.issuer,
    evidenceRefs: ["bookpi:evidence:comparison-03"],
    privateKeyPem: f.assessorKeys.privateKeyPem, publicKeyPem: f.assessorKeys.publicKeyPem,
  }), /distinct from the record issuer/);
  assert.throws(() => createIndependentSemanticAssessment({
    record: f.record, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "modified", assessor: "tamv:independent-assessor",
    evidenceRefs: ["bookpi:evidence:comparison-04"],
    privateKeyPem: f.issuerKeys.privateKeyPem, publicKeyPem: f.issuerKeys.publicKeyPem,
  }), /distinct from the record issuer/);
});

test("preserved status requires identical source and evaluated content digests", () => {
  const f = fixture();
  assert.throws(() => createIndependentSemanticAssessment({
    record: f.record, sourceContent: f.sourceContent, evaluatedContent: f.evaluatedContent,
    status: "preserved", assessor: "tamv:independent-assessor",
    evidenceRefs: ["bookpi:evidence:comparison-05"],
    privateKeyPem: f.assessorKeys.privateKeyPem, publicKeyPem: f.assessorKeys.publicKeyPem,
  }), /identical source and evaluated content digests/);
});
