import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archiveDir = path.join(root, "data/archive/deepseek-2026-12-27");
const manifest = JSON.parse(fs.readFileSync(path.join(archiveDir, "manifest.json"), "utf8"));
const sessionsDoc = JSON.parse(fs.readFileSync(path.join(archiveDir, "sessions.index.json"), "utf8"));
const catalog = fs
  .readFileSync(path.join(archiveDir, "code-catalog.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const candidates = fs
  .readFileSync(path.join(archiveDir, "code-candidates.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));

test("Archivo DeepSeek: hashes y tamaños del manifiesto coinciden", () => {
  assert.equal(manifest.schema, "tamv.deepseek-archive.manifest.v1");
  for (const file of manifest.files) {
    const content = fs.readFileSync(path.join(archiveDir, file.name));
    assert.equal(content.length, file.bytes, file.name);
    assert.equal(crypto.createHash("sha256").update(content).digest("hex"), file.sha256, file.name);
  }
});

test("Archivo DeepSeek: conteos de sesiones, catálogo y candidatos son coherentes", () => {
  assert.equal(manifest.counts.sessions, sessionsDoc.sessions.length);
  assert.equal(manifest.counts.sessions, 129);
  assert.equal(manifest.counts.unique_code_blocks, catalog.length);
  assert.equal(manifest.counts.candidate_code_blocks, candidates.length);
  assert.equal(manifest.counts.candidate_code_blocks + manifest.counts.held_code_blocks, catalog.length);
  assert.equal(sessionsDoc.sessions.reduce((sum, s) => sum + s.messages, 0), manifest.counts.messages);
});

test("Archivo DeepSeek: el índice no contiene correos electrónicos", () => {
  const raw = fs.readFileSync(path.join(archiveDir, "sessions.index.json"), "utf8");
  assert.equal(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(raw), false);
});

test("Archivo DeepSeek: los candidatos son código íntegro y sin patrones de riesgo", () => {
  const risky = [
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\beval\(/,
    /new Function\(/,
    /execSync\(/,
    new RegExp("dangerouslySet" + "InnerHTML|innerHTML\\s*="),
    /DROP\s+TABLE|DELETE\s+FROM\s+\w+\s*;/,
  ];
  for (const c of candidates) {
    assert.equal(c.status, "candidate-unverified");
    assert.ok(c.lines >= 15, `${c.session_id}#${c.block_id}`);
    assert.deepEqual(c.risk_flags, []);
    assert.equal(crypto.createHash("sha256").update(c.content).digest("hex"), c.sha256);
    for (const re of risky) {
      assert.equal(re.test(c.content), false, `${c.session_id}#${c.block_id} disparó ${re}`);
    }
  }
});

test("Archivo DeepSeek: los bloques retenidos no publican contenido", () => {
  const held = catalog.filter((r) => r.status === "hold");
  assert.ok(held.length > 0);
  for (const r of held) {
    assert.equal("content" in r, false);
  }
  const candidateIds = new Set(candidates.map((c) => c.sha256));
  for (const r of held) assert.equal(candidateIds.has(r.sha256), false);
});
