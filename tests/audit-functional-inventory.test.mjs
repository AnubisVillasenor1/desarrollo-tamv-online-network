import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { auditFunctionalInventory } from "../scripts/audit-functional-inventory.mjs";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "tamv-functional-audit-"));
  mkdirSync(join(root, "tests"), { recursive: true });
  writeFileSync(join(root, "tests", "sample.test.mjs"), "export {};");
  mkdirSync(join(root, "app/api/account"), { recursive: true });
  return root;
}

test("accepts a record whose evidence target exists", () => {
  const root = fixture();
  try {
    const findings = auditFunctionalInventory({
      root,
      packageJson: { scripts: { "smoke:forum": "node ./scripts/smoke.mjs" } },
      registry: { schema: "tamv-functional-status/v1", functions: [
        { area: "Test", name: "Sample", level: "tested", evidence: "tests/sample.test.mjs" }
      ] }
    });
    assert.deepEqual(findings, []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("flags unknown levels, duplicate capabilities and missing evidence paths", () => {
  const root = fixture();
  try {
    const registry = { schema: "tamv-functional-status/v1", functions: [
      { area: "Test", name: "Missing route", level: "implemented", evidence: "app/api/not-real/route.ts" },
      { area: "Test", name: "Missing route", level: "missing", evidence: "docs/" }
    ] };
    const findings = auditFunctionalInventory({ root, registry, packageJson: { scripts: {} } });
    assert.ok(findings.some((item) => item.code === "unknown-level"));
    assert.ok(findings.some((item) => item.code === "duplicate-function"));
    assert.ok(findings.some((item) => item.code === "missing-evidence-target"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("detects missing scripts and API directories without a route handler", () => {
  const root = fixture();
  try {
    const registry = { schema: "tamv-functional-status/v1", functions: [
      { area: "Test", name: "Missing script", level: "e2e", evidence: "pnpm smoke:not-real" },
      { area: "Test", name: "Route folder only", level: "partial", evidence: "app/api/account" }
    ] };
    const findings = auditFunctionalInventory({ root, registry, packageJson: { scripts: {} } });
    assert.ok(findings.some((item) => item.code === "missing-package-script"));
    assert.ok(findings.some((item) => item.code === "missing-evidence-target"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("does not conflate the global project baseline with inventory completion", () => {
  const root = fixture();
  try {
    const findings = auditFunctionalInventory({
      root,
      registry: { schema: "tamv-functional-status/v1", functions: [
        { area: "Test", name: "One", level: "tested", evidence: "tests/sample.test.mjs" }
      ] }
    });
    assert.equal(findings.some((item) => item.code === "global-progress"), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("returns findings instead of crashing on a malformed or null registry", () => {
  const root = fixture();
  try {
    const findings = auditFunctionalInventory({ root, registry: null, packageJson: { scripts: {} } });
    assert.ok(findings.some((item) => item.code === "invalid-schema"));
    assert.ok(findings.some((item) => item.code === "empty-inventory"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
