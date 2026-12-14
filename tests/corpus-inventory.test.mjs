import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  buildReport,
  classifyFile,
  isSensitiveName,
  renderMarkdown,
  summarizeRecords,
} from "../scripts/inventory-external-corpus.mjs";

test("credential-like names are classified as sensitive without being code", () => {
  for (const name of [
    "github-recovery-codes.txt",
    "vercel-recovery-codes-2026.txt",
    ".env",
    ".env.local",
    "auth-token.json",
    "id_ed25519",
    "server.pem",
  ]) {
    assert.equal(isSensitiveName(name), true, name);
    assert.equal(classifyFile(name), "sensitive", name);
  }
  assert.equal(isSensitiveName("design-tokens.css"), false);
  assert.equal(classifyFile("page.tsx"), "code");
  assert.equal(classifyFile("README.md"), "document");
  assert.equal(classifyFile("clip.mp4"), "media");
});

test("summaries sort by count and aggregate bytes and top-level directories", () => {
  const records = [
    { path: "a/one.ts", name: "one.ts", extension: ".ts", category: "code", sizeBytes: 10, directory: "a" },
    { path: "a/two.ts", name: "two.ts", extension: ".ts", category: "code", sizeBytes: 20, directory: "a" },
    { path: "b/notes.md", name: "notes.md", extension: ".md", category: "document", sizeBytes: 5, directory: "b" },
    { path: "secret.env", name: "secret.env", extension: "(none)", category: "sensitive", sizeBytes: 1, directory: "." },
  ];
  const totals = summarizeRecords(records);
  assert.equal(totals.files, 4);
  assert.equal(totals.bytes, 36);
  assert.equal(totals.byCategory.code, 2);
  assert.equal(totals.byCategoryBytes.code, 30);
  assert.deepEqual(Object.keys(totals.byExtension).slice(0, 2), [".ts", ".md"]);
  assert.equal(totals.byTopLevel.a, 2);
  assert.equal(totals.byTopLevelBytes.a, 30);
  assert.equal(totals.sensitiveFiles, 1);
});

test("buildReport walks metadata, honours exclusions and only hashes when asked", () => {
  const root = mkdtempSync(join(tmpdir(), "tamv-inventory-"));
  try {
    mkdirSync(join(root, "keep"));
    mkdirSync(join(root, "skip"));
    writeFileSync(join(root, "keep", "page.ts"), "export const x = 1;\n");
    writeFileSync(join(root, "keep", "notes.md"), "# Notas\n");
    writeFileSync(join(root, "keep", "recovery-codes.txt"), "no leer\n");
    writeFileSync(join(root, "skip", "page.ts"), "export const y = 2;\n");

    const plain = buildReport(root, { exclude: ["skip"], generatedAt: "2026-12-14T00:00:00.000Z", actionableLimit: 10 });
    assert.equal(plain.totals.files, 3);
    assert.equal(plain.totals.byTopLevel.keep, 3);
    assert.equal(plain.totals.byTopLevel.skip, undefined);
    assert.equal(plain.totals.sensitiveFiles, 1);
    assert.equal(plain.actionableCount, 2);
    assert.equal(plain.actionable.every((record) => record.category !== "sensitive"), true);
    assert.equal(plain.records.every((record) => record.sha256 === undefined), true);

    const hashed = buildReport(root, { exclude: ["skip"], hash: true, actionableLimit: 2 });
    const page = hashed.records.find((record) => record.path.endsWith("page.ts"));
    assert.match(page.sha256, /^[a-f0-9]{64}$/);
    const sensitive = hashed.records.find((record) => record.category === "sensitive");
    assert.equal(sensitive.sha256, undefined);

    const markdown = renderMarkdown(plain);
    assert.match(markdown, /Inventario externo/u);
    assert.match(markdown, /Total de candidatos: 2/u);
    assert.doesNotMatch(markdown, /no leer/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
