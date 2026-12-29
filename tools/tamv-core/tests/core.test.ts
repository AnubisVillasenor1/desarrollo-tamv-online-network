import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  DecisionEngine, Ledger, Tina, merkle, sniffImage, toAnswer, validateImage, verifyProof,
  type DecisionProvider, type Question, type RawAnswer,
} from "../src/index.js";

const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;
const choice: Question = { type: "choice", instructions: "x", criteria: { a: "A", b: "B" } };
const score: Question = { type: "score", instructions: "x", criteria: ["bajo", "medio", "alto"] };

test("score = suma i*p", () => {
  const a = toAnswer("s", score, { type: "score", probabilities: [0.2, 0.3, 0.5] });
  assert.equal(a.type, "score");
  if (a.type === "score") { assert.ok(Math.abs(a.score - 1.3) < 1e-9); assert.equal(a.levelLabel, "alto"); }
});

test("nada ausente se rellena", () => {
  const bad: [Question, RawAnswer | undefined][] = [
    [choice, undefined],
    [choice, { type: "choice", probabilities: { a: 1 } }],
    [choice, { type: "choice", probabilities: { a: 0.5, c: 0.5 } }],
    [choice, { type: "choice", probabilities: { a: 0.9, b: 0.9 } }],
    [choice, { type: "choice", probabilities: { a: 0.5, b: 0.5 } }],
    [score, { type: "score", probabilities: [0.5, 0.5] }],
    [score, { type: "score", probabilities: [NaN, 0.5, 0.5] }],
    [{ type: "noul", instructions: "x" }, { type: "noul", value: undefined as unknown as number }],
    [{ type: "noul", instructions: "x" }, { type: "noul", value: 1.2 }],
  ];
  for (const [q, raw] of bad) assert.throws(() => toAnswer("q", q, raw), code("INVALID_MODEL_OUTPUT"));
});

test("noul = 0 es una respuesta, no una ausencia", () => {
  assert.deepEqual(toAnswer("n", { type: "noul", instructions: "x" }, { type: "noul", value: 0 }), { type: "noul", noul: 0, calibrated: false });
});

test("imagen: firma real, no el tipo declarado", () => {
  const png = new Uint8Array(24); png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(validateImage(png, "image/png").sha256.length, 64);
  assert.throws(() => validateImage(png, "image/jpeg"), code("IMAGE_TYPE_MISMATCH"));
  assert.throws(() => validateImage(new Uint8Array(0), "image/png"), code("IMAGE_EMPTY"));
  assert.equal(sniffImage(new TextEncoder().encode("<svg></svg>")), null);
});

test("BookPI detecta edición y, con checkpoint, truncado", () => {
  const path = join(mkdtempSync(join(tmpdir(), "tamv-")), "l.jsonl");
  const ledger = new Ledger(path);
  for (let i = 0; i < 5; i++) ledger.append("doc", "retrieved", { i });
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const cp = ledger.checkpoint(privateKey);
  assert.equal(new Ledger(path).verifyCheckpoint(cp, publicKey), true);

  const lines = readFileSync(path, "utf8").trim().split("\n");
  writeFileSync(path, lines.slice(0, 3).join("\n") + "\n");
  assert.equal(new Ledger(path).verifyCheckpoint(cp, publicKey), false);

  writeFileSync(path, lines.join("\n").replace('"i":2', '"i":9') + "\n");
  assert.throws(() => new Ledger(path), code("LEDGER_TAMPERED"));
  writeFileSync(path, "{roto\n");
  assert.throws(() => new Ledger(path), code("LEDGER_TAMPERED"));
});

test("Merkle: prueba de inclusión para cada entrada", () => {
  const hashes = ["a", "b", "c", "d", "e"];
  hashes.forEach((h, i) => {
    const { root, proof } = merkle(hashes, i);
    assert.equal(verifyProof(h, proof, root), true);
    assert.equal(verifyProof("z", proof, root), false);
  });
});

test("TINA: rol, aprobación ligada a parámetros, un solo uso, vencimiento", () => {
  let now = 0;
  const tina = new Tina({ reembolsar: { roles: ["cobros"], requiresHumanApproval: true } }, new Ledger(), "approver", () => now);
  const ana = { id: "ana", roles: ["cobros", "approver"] }, beto = { id: "beto", roles: ["approver"] };
  const action = { name: "reembolsar", params: { monto: 100 } };
  assert.throws(() => tina.authorize(ana, action), code("APPROVAL_REQUIRED"));
  assert.throws(() => tina.authorize(beto, action), code("ROLE_DENIED"));
  assert.throws(() => tina.authorize(ana, { name: "toString", params: {} }), code("ACTION_UNKNOWN"));
  assert.throws(() => tina.approve(ana, ana, action), code("SELF_APPROVAL"));
  const id = tina.approve(beto, ana, action);
  assert.throws(() => tina.authorize(ana, { name: "reembolsar", params: { monto: 9999 } }, id), code("APPROVAL_MISMATCH"));
  tina.authorize(ana, action, id);
  assert.throws(() => tina.authorize(ana, action, id), code("APPROVAL_REQUIRED"));
  const late = tina.approve(beto, ana, action, 1000);
  now = 1000;
  assert.throws(() => tina.authorize(ana, action, late), code("APPROVAL_EXPIRED"));
});

const stub = (decide: DecisionProvider["decide"]): DecisionProvider => ({ name: "stub", modelSha256: "0".repeat(64), decide });
const request = { requestId: "r", state: "dato personal secreto", questions: { q: choice } };

test("motor: registra éxito y fallo sin guardar el texto del estado", async () => {
  const ledger = new Ledger();
  const ok = new DecisionEngine(stub(async () => ({ q: { type: "choice", probabilities: { a: 0.7, b: 0.3 } } })), ledger);
  await ok.decide(request);
  await assert.rejects(new DecisionEngine(stub(async () => ({})), ledger).decide(request), code("INVALID_MODEL_OUTPUT"));
  await assert.rejects(new DecisionEngine(stub(() => new Promise(() => {})), ledger, 20).decide(request), code("TIMEOUT"));
  assert.deepEqual(ledger.all().map((e) => e.kind), ["decision", "decision_failed", "decision_failed"]);
  assert.ok(!JSON.stringify(ledger.all()).includes("secreto"));
  await assert.rejects(ok.decide({ ...request, state: " " }), code("INVALID_REQUEST"));
});
