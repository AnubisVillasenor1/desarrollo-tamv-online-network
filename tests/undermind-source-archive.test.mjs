import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateSourceArchive } from "../scripts/validate-undermind-source-archive.mjs";

const manifestPath = "docs/research/undermind/investigacion-integral/SOURCE-ARCHIVE-EXPORT-MANIFEST.json";
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");

test("Undermind source archive export validates all source records and bundles", () => {
  const result = validateSourceArchive({ root: process.cwd(), manifestPath });
  assert.equal(result.valid, true);
  assert.equal(result.entriesValidated, 158);
  assert.equal(result.chunksValidated, 17);
  assert.equal(result.redactedEntries, 3);
  assert.equal(result.unchangedEntries, 155);
});

test("source archive validator rejects a changed bundle", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "tamv-undermind-archive-"));
  try {
    const chunkPath = "archive/part-001.json";
    const manifestRel = "archive/MANIFEST.json";
    const content = "safe source text";
    const record = { sourcePath: "/investigacion-integral/archivos-tamv-fuente/example.txt", contentSha256: sha256(content), content, redacted: false, licenseStatus: "review_required" };
    const chunk = { schemaVersion: "tamv.undermind.source-archive-chunk.v1", sourceWorkspaceId: "ws-test", entries: [record] };
    const chunkText = JSON.stringify(chunk, null, 2) + "\n";
    mkdirSync(path.dirname(path.join(root, chunkPath)), { recursive: true });
    writeFileSync(path.join(root, chunkPath), chunkText.replace("safe source text", "tampered source text"));
    const manifest = {
      schemaVersion: "tamv.undermind.source-archive-export.v1",
      source: { workspaceId: "ws-test" },
      summary: { sourceItems: 1, exportedItems: 1, unchangedItems: 1, redactedItems: 0, excludedItems: 0, chunks: 1 },
      chunks: [{ path: chunkPath, sha256: sha256(chunkText), bytes: chunkText.length, entries: 1 }],
      entries: [{ sourcePath: record.sourcePath, chunkPath, sourceTextSha256: sha256(content), exportedTextSha256: record.contentSha256, redacted: false, licenseStatus: "review_required" }]
    };
    writeFileSync(path.join(root, manifestRel), JSON.stringify(manifest, null, 2));
    assert.throws(() => validateSourceArchive({ root, manifestPath: manifestRel }), /chunk SHA-256 mismatch/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
