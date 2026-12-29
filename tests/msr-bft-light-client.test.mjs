import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  BftVerifyError,
  canonicalJson,
  didOf,
  hobj,
  mldsaAvailable,
  quorum,
  validatorTable,
  verifyBftChain,
} from "../lib/msr/bft-light-client.ts";

const vector = JSON.parse(readFileSync(new URL("../tamv-msr/vectors/bft-commit-0.3.json", import.meta.url), "utf8"));
const clone = (value) => JSON.parse(JSON.stringify(value));
const code = (fn) => {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof BftVerifyError, String(error));
    return error.code;
  }
  return null;
};
const hasMlDsa = mldsaAvailable();

test("canonicalización idéntica a la del nodo Python (vectores generados por Python)", () => {
  for (const sample of vector.canonical_samples) {
    assert.equal(canonicalJson(sample.value), sample.canonical);
  }
});

test("canonicalización rechaza decimales y enteros fuera de rango", () => {
  assert.equal(code(() => canonicalJson({ a: 1.5 })), "BAD_JSON");
  assert.equal(code(() => canonicalJson({ a: 2 ** 60 })), "BAD_JSON");
});

test("el hash de génesis y los DIDs coinciden con los que calculó Python", () => {
  assert.equal(hobj("genesis", vector.genesis), vector.chain);
  const table = validatorTable(vector.genesis);
  assert.equal(table.size, 4);
  for (const did of table.keys()) assert.match(did, /^did:tamv:nvida:[0-9a-f]{40}$/);
  assert.equal(didOf(vector.genesis.validators[0]), [...table.keys()][0]);
  assert.equal(quorum(4), 3);
  assert.equal(quorum(7), 5);
});

test("sin ML-DSA-65 la verificación falla cerrada; con él, valida los certificados reales", () => {
  if (!hasMlDsa) {
    assert.equal(code(() => verifyBftChain(vector.genesis, vector.entries, vector.chain)), "ML_DSA_UNAVAILABLE");
    return;
  }
  const result = verifyBftChain(vector.genesis, vector.entries, vector.chain);
  assert.equal(result.height, 3);
  assert.equal(result.head, vector.entries[2].entry_hash);
  assert.equal(result.quorum, 3);
});

test("rechaza génesis ajeno, entradas con hueco y enlaces rotos (antes de tocar firmas)", () => {
  assert.equal(code(() => verifyBftChain(vector.genesis, vector.entries, "00".repeat(32))), "WRONG_CHAIN");
  assert.equal(code(() => verifyBftChain(vector.genesis, vector.entries.slice(1), vector.chain)), "CHAIN_GAP");
  const broken = clone(vector.entries);
  broken[1].prev = "11".repeat(32);
  assert.equal(code(() => verifyBftChain(vector.genesis, broken, vector.chain)), "CHAIN_BROKEN");
  const tampered = clone(vector.entries);
  tampered[0].tx.body.payload.cell_id = "otra";
  assert.equal(code(() => verifyBftChain(vector.genesis, tampered, vector.chain)), "CHAIN_TAMPERED");
  const retimed = clone(vector.entries);
  retimed[0].ts += 1;
  assert.equal(code(() => verifyBftChain(vector.genesis, retimed, vector.chain)), "CHAIN_TAMPERED");
});

test("certificados falsos: quórum corto, firmante repetido o ajeno, firma alterada", { skip: !hasMlDsa }, () => {
  const short = clone(vector.entries);
  short[0].commit.sigs = short[0].commit.sigs.slice(0, 2);
  assert.equal(code(() => verifyBftChain(vector.genesis, short, vector.chain)), "COMMIT_QUORUM");
  const dup = clone(vector.entries);
  dup[0].commit.sigs = [dup[0].commit.sigs[0], dup[0].commit.sigs[0], dup[0].commit.sigs[1]];
  assert.equal(code(() => verifyBftChain(vector.genesis, dup, vector.chain)), "BAD_COMMIT");
  const alien = clone(vector.entries);
  alien[0].commit.sigs[0].signer = "did:tamv:nvida:" + "ab".repeat(20);
  assert.equal(code(() => verifyBftChain(vector.genesis, alien, vector.chain)), "BAD_COMMIT");
  for (const part of ["ed25519", "mldsa65"]) {
    const flipped = clone(vector.entries);
    const sig = flipped[0].commit.sigs[0];
    sig[part] = (sig[part][0] === "0" ? "1" : "0") + sig[part].slice(1);
    assert.equal(code(() => verifyBftChain(vector.genesis, flipped, vector.chain)), "BAD_SIGNATURE");
  }
  const otherRound = clone(vector.entries);
  otherRound[0].commit.round += 1; // la firma cubre la ronda: ya no vale
  assert.equal(code(() => verifyBftChain(vector.genesis, otherRound, vector.chain)), "BAD_SIGNATURE");
});
