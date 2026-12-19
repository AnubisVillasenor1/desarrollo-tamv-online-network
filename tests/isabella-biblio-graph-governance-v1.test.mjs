import test from "node:test";
import assert from "node:assert/strict";
import {
  deriveAggregateOperationalState,
  sanitizeOperationalEvent,
  validateSpdxExpression,
  validateLicenseAssignment,
  validateAuthorshipManifest,
  transitionContribution,
  validateGovernanceDecision,
  validateCompatibilityContract,
  verifyArtifactHash,
  sha256Hex,
} from "../lib/isabella/biblio-graph/governance-v1.ts";

test("SPDX expressions accept a known license and reject ambiguous or unknown identifiers", () => {
  assert.deepEqual(validateSpdxExpression("Apache-2.0"), { valid: true });
  assert.deepEqual(validateSpdxExpression("CC-BY-4.0 OR Apache-2.0"), { valid: true });
  assert.equal(validateSpdxExpression("CC-BY-4.0 / AGPL-3.0-only").valid, false);
  assert.equal(validateSpdxExpression("Definitely-Not-A-License").valid, false);
});

test("commercial and third-party license records require an explicit rights basis", () => {
  const commercial = validateLicenseAssignment({
    assetId: "asset-1",
    packageName: "@isabella/private-edition",
    domain: "COMMERCIAL",
    spdxExpression: "UNLICENSED",
    publicDistribution: false,
    approvedBy: "reviewer-1",
    approvedAtIso: "2026-12-19T12:00:00.000Z",
    rightsBasis: "SERVICE_CONTRACT",
  });
  assert.equal(commercial.valid, false);
  assert.ok(commercial.reasons.some((reason) => reason.includes("instrument reference")));

  const thirdParty = validateLicenseAssignment({
    assetId: "asset-2",
    packageName: "third-party-paper",
    domain: "THIRD_PARTY",
    spdxExpression: "CC-BY-4.0",
    publicDistribution: true,
    approvedBy: "reviewer-1",
    approvedAtIso: "2026-12-19T12:00:00.000Z",
    rightsBasis: "OWNED",
  });
  assert.equal(thirdParty.valid, false);
});

test("authorship manifest validates schema, digest format and canonical ORCID", () => {
  const manifest = {
    schemaVersion: "1.0",
    projectId: "tamv",
    artifactId: "biblio-graph-v3",
    title: "Isabella BiblioGraph Intelligence",
    creator: { displayName: "Edwin Oswaldo Castillo Trejo", orcid: "0009-0008-5050-1539" },
    organization: "TAMV ONLINE NETWORK",
    attribution: "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses",
    licenseExpression: "CC-BY-4.0",
    createdAtIso: "2026-12-19T12:00:00.000Z",
    artifactHashSha256: "a".repeat(64),
  };
  assert.deepEqual(validateAuthorshipManifest(manifest), { valid: true, reasons: [] });
  assert.equal(validateAuthorshipManifest({ ...manifest, artifactHashSha256: "not-a-hash" }).valid, false);
  assert.equal(validateAuthorshipManifest({ ...manifest, creator: { ...manifest.creator, orcid: "0000-invalid" } }).valid, false);
});

test("contributions cannot be accepted without all reviews and rights evidence", () => {
  const record = {
    contributionId: "c-1",
    repositoryId: "tamv",
    contributorId: "contributor-1",
    commitSha: "a".repeat(40),
    affectedFiles: ["lib/example.ts"],
    declaredLicense: "Apache-2.0",
    reviewStatus: "UNDER_REVIEW",
  };
  assert.throws(() => transitionContribution(record, "ACCEPTED", {
    technicalReviewPassed: true,
    securityReviewPassed: true,
    licenseReviewPassed: false,
  }), /reviews to pass/);
  const accepted = transitionContribution(record, "ACCEPTED", {
    technicalReviewPassed: true,
    securityReviewPassed: true,
    licenseReviewPassed: true,
    rightsDeclarationRef: "rights://contrib/c-1",
    nowIso: "2026-12-19T12:00:00.000Z",
  });
  assert.equal(accepted.reviewStatus, "ACCEPTED");
  assert.equal(accepted.rightsDeclarationRef, "rights://contrib/c-1");
  assert.throws(() => transitionContribution(accepted, "UNDER_REVIEW", {
    technicalReviewPassed: true, securityReviewPassed: true, licenseReviewPassed: true,
  }), /Invalid contribution transition/);
});

test("sensitive governance decisions require evidence and an independent approver", () => {
  const decision = {
    decisionId: "d-1",
    subjectId: "license:package",
    decisionType: "LICENSE_CHANGE",
    proposerId: "person-1",
    approverIds: ["person-1"],
    rationale: "Change license",
    supportingEvidenceIds: [],
    effectiveAtIso: "2026-12-19T12:00:00.000Z",
    status: "APPROVED",
  };
  const result = validateGovernanceDecision(decision);
  assert.equal(result.valid, false);
  assert.ok(result.reasons.some((reason) => reason.includes("evidence")));
  assert.ok(result.reasons.some((reason) => reason.includes("proposer")));
});

test("aggregate operational state does not hide a component in security lockdown", () => {
  assert.equal(deriveAggregateOperationalState([
    { componentId: "graph", state: "HEALTHY", checkedAtIso: "2026-12-19T12:00:00.000Z" },
    { componentId: "vault", state: "SECURITY_LOCKDOWN", checkedAtIso: "2026-12-19T12:00:00.000Z" },
  ]), "SECURITY_LOCKDOWN");
  assert.equal(deriveAggregateOperationalState([]), "OFFLINE");
});

test("operational telemetry strips sensitive metadata keys", () => {
  const event = {
    eventId: "e-1",
    operationId: "op-1",
    component: "biblio-graph",
    operation: "search",
    startedAtIso: "2026-12-19T12:00:00.000Z",
    status: "SUCCESS",
    metadata: { provider: "crossref", accessToken: "should-not-leak", prompt: "private", resultCount: 3 },
  };
  const sanitized = sanitizeOperationalEvent(event);
  assert.deepEqual(sanitized.metadata, { provider: "crossref", resultCount: 3 });
});

test("compatibility contracts require independently versioned numeric schemas", () => {
  assert.equal(validateCompatibilityContract({
    application: "isabella-biblio-graph-ai",
    version: "3.0.0",
    compatibility: { graphSchema: "3.0", evidenceSchema: "2.0", vaultEnvelope: "3.0", bundleFormat: "2.0", bookpiContract: "2.0" },
  }).valid, true);
  assert.equal(validateCompatibilityContract({
    application: "isabella-biblio-graph-ai",
    version: "latest",
    compatibility: { graphSchema: "next" },
  }).valid, false);
});

test("artifact digest is checked against actual bytes, not only manifest shape", () => {
  const bytes = Buffer.from("TAMV artifact bytes", "utf8");
  const manifest = { artifactHashSha256: sha256Hex(bytes) };
  assert.equal(verifyArtifactHash(manifest, bytes), true);
  assert.equal(verifyArtifactHash(manifest, Buffer.from("tampered", "utf8")), false);
});
