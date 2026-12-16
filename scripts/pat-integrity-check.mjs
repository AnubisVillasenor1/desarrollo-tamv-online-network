import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { fitRotation, fitRidge } from "../lib/pat/map.ts";
import { fromRows, mul, transpose, identity } from "../lib/pat/linalg.ts";
import { rankByCosine } from "../lib/pat/retrieve.ts";
import { decryptPatText, encryptPatText } from "../lib/pat/crypto.ts";

const fixture = JSON.parse(readFileSync("data/pat/tamv-pat-vectors-1.json", "utf8"));
const close = (actual, expected, tolerance) => {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < actual.length; i += 1) {
    if (Array.isArray(expected[i])) close(actual[i], expected[i], tolerance);
    else assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, "numeric mismatch at " + i + ": " + actual[i] + " vs " + expected[i]);
  }
};

const ridge = fitRidge(fromRows(fixture.ridge.X), fromRows(fixture.ridge.Y), fixture.ridge.lambda);
close(Array.from({ length: ridge.rows }, (_, row) => Array.from(ridge.data.slice(row * ridge.cols, (row + 1) * ridge.cols))), fixture.ridge.W, fixture.tolerance);

const q = fitRotation(fromRows(fixture.procrustes.X), fromRows(fixture.procrustes.Y));
close(Array.from({ length: q.rows }, (_, row) => Array.from(q.data.slice(row * q.cols, (row + 1) * q.cols))), fixture.procrustes.Q, fixture.tolerance);
const qq = mul(transpose(q), q);
close(Array.from({ length: qq.rows }, (_, row) => Array.from(qq.data.slice(row * qq.cols, (row + 1) * qq.cols))),
  Array.from({ length: 3 }, (_, i) => Array.from(identity(3).data.slice(i * 3, (i + 1) * 3))), 1e-9);

const ranked = rankByCosine(fixture.retrieval.corpus, fixture.retrieval.query);
assert.deepEqual(ranked.map((item) => item.index), fixture.retrieval.order);

const key = randomBytes(32);
const sealed = encryptPatText("TAMV PAT integrity check", key, "self-test");
assert.equal(decryptPatText(sealed, key, "self-test"), "TAMV PAT integrity check");
assert.equal(decryptPatText(sealed, key, "wrong-context"), null);

const migration = await readFile("migrations/0027_pat_anchor_bridge.sql", "utf8");
const complianceMigration = await readFile("migrations/0028_pat_compliance.sql", "utf8");
for (const token of ["pat_anchor","pat_map","pat_corpus_text","pat_corpus_embedding","pat_audit_event"]) assert.ok(migration.includes(token), "missing migration object: " + token);
for (const token of ["pat_processing_policy","pat_data_subject_request","pat_processing_event"]) assert.ok(complianceMigration.includes(token), "missing compliance object: " + token);

console.log(JSON.stringify({ ok: true, checks: ["ridge","procrustes","retrieval","aes-256-gcm","schema-0027","schema-0028"] }));
