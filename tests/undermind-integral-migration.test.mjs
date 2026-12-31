import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { validateManifest } from "../scripts/validate-undermind-integral-migration.mjs";

const manifestPath = "docs/research/undermind/investigacion-integral/MIGRATION-MANIFEST.json";

test("curated Undermind migration has valid provenance and source-body hashes", () => {
  const result = validateManifest({ root: process.cwd(), manifestPath });
  assert.equal(result.valid, true);
  assert.equal(result.entriesValidated, 27);
});

test("migration validator rejects a changed source body", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "tamv-undermind-migration-"));
  try {
    const rel = "docs/research/example.md";
    const sourcePath = "/investigacion-integral/example";
    const workspaceId = "35383148-1cf7-4662-8e78-a2ce27051a53";
    const body = "# Original source\n";
    const digest = createHash("sha256").update(body.trimEnd(), "utf8").digest("hex");
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), `<!--\nSource: Undermind workspace ${workspaceId}\nSource path: ${sourcePath}\nMigration status: curated research import; not proof of implementation or independent verification.\nContent SHA-256: ${digest}\n-->\n\n# Tampered source\n`);
    const manifest = {
      schemaVersion: "tamv.undermind.integral-migration.v1",
      source: { workspaceId },
      entries: [{ sourcePath, repositoryPath: rel, sourceContentSha256: digest, status: "migrated_curated", implementationStatus: "research_artifact_only", licenseStatus: "review_required" }]
    };
    const testManifest = "docs/research/example-manifest.json";
    writeFileSync(path.join(root, testManifest), JSON.stringify(manifest));
    assert.throws(() => validateManifest({ root, manifestPath: testManifest }), /source body SHA-256 mismatch/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
