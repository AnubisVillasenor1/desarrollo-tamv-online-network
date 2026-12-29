import assert from "node:assert/strict";
import test from "node:test";
import { classifyLicenseValues, evaluateSboms } from "../scripts/check-license-sbom.mjs";

const policy = {
  version: "test",
  allow: ["Apache-2.0", "MIT", "BSD-3-Clause"],
  review: ["GPL-3.0-only", "AGPL-3.0-only", "NOASSERTION", "NONE", "UNLICENSED"],
  deny: ["LicenseRef-TAMV-FORBIDDEN"],
  reviewPrefixes: ["LicenseRef-", "DocumentRef-"],
  allowExceptions: ["Classpath-exception-2.0"],
};

test("permissive SPDX IDs are allowed", () => {
  assert.equal(classifyLicenseValues(["MIT", "Apache-2.0"], policy).status, "allowed");
});

test("explicitly allowed SPDX exceptions do not become fake license IDs", () => {
  assert.equal(classifyLicenseValues(["MIT WITH Classpath-exception-2.0"], policy).status, "allowed");
  assert.equal(classifyLicenseValues(["MIT WITH Unapproved-exception"], policy).status, "review");
});

test("missing and unknown license metadata require review", () => {
  assert.equal(classifyLicenseValues([], policy).status, "review");
  assert.equal(classifyLicenseValues(["NOASSERTION"], policy).status, "review");
  assert.equal(classifyLicenseValues(["Custom-License-XYZ"], policy).status, "review");
});

test("copyleft expression requires review even when one OR option is permissive", () => {
  assert.equal(classifyLicenseValues(["MIT OR GPL-3.0-only"], policy).status, "review");
});

test("explicit project-denied license blocks", () => {
  assert.equal(classifyLicenseValues(["LicenseRef-TAMV-FORBIDDEN"], policy).status, "denied");
});

test("SPDX and CycloneDX package inventories are combined without counting root projects", () => {
  const spdx = {
    documentDescribes: ["SPDXRef-root"],
    packages: [
      { SPDXID: "SPDXRef-root", name: "tamv", versionInfo: "1.0.0", licenseDeclared: "NOASSERTION" },
      { SPDXID: "SPDXRef-mit", name: "left-pad", versionInfo: "1.3.0", licenseDeclared: "MIT" },
      { SPDXID: "SPDXRef-unknown", name: "unknown-lib", versionInfo: "2.0.0", licenseDeclared: "NOASSERTION" },
    ],
  };
  const cyclonedx = {
    metadata: { component: { name: "tamv", version: "1.0.0" } },
    components: [
      { name: "left-pad", version: "1.3.0", licenses: [{ license: { id: "MIT" } }] },
      { name: "unknown-lib", version: "2.0.0", licenses: [] },
    ],
  };
  const report = evaluateSboms(spdx, cyclonedx, policy);
  assert.equal(report.decision, "REVIEW_REQUIRED");
  assert.equal(report.summary.total, 2);
  assert.equal(report.summary.allowed, 1);
  assert.equal(report.summary.review, 1);
  assert.equal(report.summary.rootPackagesExcluded, 1);
  assert.equal(report.packages.find((item) => item.name === "left-pad").status, "allowed");
});

test("empty SBOM inventory requires review instead of passing", () => {
  const report = evaluateSboms({ packages: [], documentDescribes: [] }, { components: [] }, policy);
  assert.equal(report.decision, "REVIEW_REQUIRED");
  assert.equal(report.summary.inventoryEmpty, true);
});
