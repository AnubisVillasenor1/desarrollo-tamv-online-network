import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  BaselineEvaluator,
  MemoryToipStore,
  Signer,
  ToipService,
  buildClaimset,
  canonicalJson,
  generateSeed,
  leafHash,
  parseSeedHex,
  recordHash,
  verifyClaimsetSpans,
  verifySignature,
} from "../lib/toip/index.ts";
import { hexToBytes, inclusionPath, merkleRoot, verifyInclusion } from "../lib/toip/merkle.ts";

const vectors = JSON.parse(
  readFileSync(resolve(process.cwd(), "services/toip/testvectors/toip-vectors-0.2.json"), "utf8"),
);

const PRIMARY_ID = "00000000-0000-4000-8000-0000000000a1";
const DERIVED_ID = "00000000-0000-4000-8000-0000000000a2";
const DUPLICATE_ID = "00000000-0000-4000-8000-0000000000a3";
const BOB_ID = "00000000-0000-4000-8000-0000000000b1";

const PRIMARY_TEXT = "Documento primario de prueba para el port TypeScript.";
const DERIVED_TEXT = "Resumen derivado del documento primario.";

function buildService() {
  const store = new MemoryToipStore();
  const operator = Signer.fromSeed("toip-log-operator", parseSeedHex(vectors.seed_hex));
  const service = new ToipService({ store, logSigner: operator });
  return { store, operator, service };
}

async function seededService() {
  const { store, operator, service } = buildService();
  await service.initialize();
  const alice = Signer.fromSeed("Alice", generateSeed());
  await service.registerIssuer("Alice", alice.publicB64);

  const primary = alice.primary(PRIMARY_TEXT, {
    recordId: PRIMARY_ID,
    createdAt: "2026-12-24T00:00:00+00:00",
  });
  const receipt = await service.submit(primary, Buffer.from(PRIMARY_TEXT, "utf8"));

  const derived = alice.derived(
    DERIVED_TEXT,
    [primary],
    "SUMMARY",
    { tool: "test-suite" },
    { recordId: DERIVED_ID, createdAt: "2026-12-24T00:05:00+00:00" },
  );
  await service.submit(derived, Buffer.from(DERIVED_TEXT, "utf8"));

  return { store, operator, service, alice, primary, derived, receipt };
}

test("TOIP 0.2 test vectors reproduce in the TypeScript port", () => {
  const signer = Signer.fromSeed("TAMV Online Network", parseSeedHex(vectors.seed_hex));
  assert.equal(signer.keyId, vectors.key_id);
  assert.equal(signer.publicB64, vectors.public_key_b64);
  assert.equal(canonicalJson(vectors.primary.payload), vectors.primary_canonical_payload);
  assert.equal(recordHash(vectors.primary), vectors.primary_record_hash);
  assert.equal(recordHash(vectors.derived), vectors.derived_record_hash);
  assert.equal(verifySignature(vectors.primary, signer.publicRaw), true);
  assert.equal(verifySignature(vectors.derived, signer.publicRaw), true);
});

test("tampered TOIP record payloads fail signature verification", () => {
  const signer = Signer.fromSeed("TAMV Online Network", parseSeedHex(vectors.seed_hex));
  const tampered = JSON.parse(JSON.stringify(vectors.primary));
  tampered.payload.metadata = { injected: "alterado" };
  assert.equal(verifySignature(tampered, signer.publicRaw), false);
  assert.notEqual(recordHash(tampered), vectors.primary_record_hash);
});

test("Merkle inclusion proofs verify for every leaf of trees from 1 to 16 leaves", () => {
  for (let size = 1; size <= 16; size += 1) {
    const leaves = Array.from({ length: size }, (_, index) => leafHash(Buffer.from(`leaf-${size}-${index}`)));
    const root = merkleRoot(leaves);
    for (let index = 0; index < size; index += 1) {
      const path = inclusionPath(index, leaves);
      assert.equal(verifyInclusion(leaves[index], index, size, path, root), true);
      assert.equal(verifyInclusion(leaves[index], index, size, path, Buffer.alloc(32, 7)), false);
      assert.equal(verifyInclusion(Buffer.alloc(32, 3), index, size, path, root), false);
    }
  }
});

test("TOIP service enforces PNSAO and reports every content verification status", async () => {
  const { service } = await seededService();
  const primaryBytes = Buffer.from(PRIMARY_TEXT, "utf8");
  const derivedBytes = Buffer.from(DERIVED_TEXT, "utf8");

  const primaryResult = await service.verifyContent(primaryBytes);
  assert.equal(primaryResult.status, "VERIFIED_PRIMARY");
  assert.equal(primaryResult.record_id, PRIMARY_ID);
  assert.equal(primaryResult.lineage?.status, "LINEAGE_VALID");
  assert.deepEqual(primaryResult.lineage?.roots, [PRIMARY_ID]);

  const derivedResult = await service.verifyContent(derivedBytes);
  assert.equal(derivedResult.status, "VERIFIED_DERIVED");
  assert.equal(derivedResult.record_id, DERIVED_ID);
  assert.deepEqual(derivedResult.lineage?.roots, [PRIMARY_ID]);

  const rejected = await service.verifyContent(derivedBytes, "PRIMARY");
  assert.equal(rejected.status, "AUTHORITY_CLAIM_REJECTED");
  assert.equal(rejected.record_id, DERIVED_ID);

  const unknown = await service.verifyContent(Buffer.from("contenido jamás registrado", "utf8"));
  assert.equal(unknown.status, "PROVENANCE_UNACCREDITED");
  assert.equal(unknown.record_id, null);

  const lineage = await service.lineage(DERIVED_ID);
  assert.equal(lineage.status, "LINEAGE_VALID");
  assert.deepEqual(lineage.roots, [PRIMARY_ID]);
  assert.deepEqual(
    lineage.chain?.map((node) => [node.record_id, node.depth, node.signature_valid]),
    [
      [DERIVED_ID, 0, true],
      [PRIMARY_ID, 1, true],
    ],
  );

  const missing = await service.lineage("00000000-0000-4000-8000-00000000ffff");
  assert.equal(missing.status, "NOT_FOUND");
});

test("two distinct issuers claiming the same content are reported as contested origin", async () => {
  const { service } = await seededService();
  const bob = Signer.fromSeed("Bob", generateSeed());
  await service.registerIssuer("Bob", bob.publicB64);
  await service.submit(
    bob.primary(PRIMARY_TEXT, { recordId: BOB_ID, createdAt: "2026-12-24T00:10:00+00:00" }),
    Buffer.from(PRIMARY_TEXT, "utf8"),
  );

  const result = await service.verifyContent(Buffer.from(PRIMARY_TEXT, "utf8"));
  assert.equal(result.status, "CONTESTED_ORIGIN");
  assert.equal(result.candidate_primaries?.length, 2);
  assert.match(result.note ?? "", /Orden de registro no prueba autoría/);
});

test("TOIP protocol rules reject invalid submissions before they reach the log", async () => {
  const { service, alice, primary, store } = await seededService();

  await assert.rejects(
    service.submit(alice.primary(PRIMARY_TEXT, { recordId: PRIMARY_ID }), Buffer.from(PRIMARY_TEXT, "utf8")),
    /record_id duplicado/,
  );

  const earlyDerived = alice.derived(
    "Derivado anterior a su fuente.",
    [primary],
    "SUMMARY",
    {},
    { recordId: DUPLICATE_ID, createdAt: "2026-12-23T23:59:00+00:00" },
  );
  await assert.rejects(service.submit(earlyDerived), /anterior a su antecedente/);

  await assert.rejects(
    service.submit(alice.primary(PRIMARY_TEXT, { recordId: "00000000-0000-4000-8000-0000000000d1" }), Buffer.from("otro contenido", "utf8")),
    /no coincide con los hash/,
  );

  const stranger = Signer.fromSeed("Stranger", generateSeed());
  await assert.rejects(
    service.submit(stranger.primary("texto ajeno", { recordId: "00000000-0000-4000-8000-0000000000d2" })),
    /Emisor no registrado/,
  );

  assert.equal(await store.size(), 2);
});

test("TOIP log exposes inclusion proofs, signed checkpoints and integrity", async () => {
  const { service, store, operator, alice, primary, receipt } = await seededService();

  assert.equal(receipt.seq, 1);
  assert.equal(receipt.bookpi, "unavailable");

  const proof = await service.proof(PRIMARY_ID);
  assert.ok(proof);
  assert.equal(proof.leaf_index, 0);
  assert.equal(proof.tree_size, 2);
  assert.equal(
    verifyInclusion(
      leafHash(hexToBytes(proof.record_hash)),
      proof.leaf_index,
      proof.tree_size,
      proof.audit_path.map(hexToBytes),
      hexToBytes(proof.root_hash),
    ),
    true,
  );

  const checkpoint = await service.checkpoint();
  assert.equal(checkpoint.payload.type, "CHECKPOINT");
  assert.equal(checkpoint.payload.tree_size, 2);
  assert.equal(verifySignature(checkpoint, operator.publicRaw), true);
  assert.equal(store.checkpoints.length, 1);

  const integrity = await service.integrity();
  assert.deepEqual(integrity, { ok: true, entries: 2, problems: [] });

  await assert.rejects(service.checkpoint(true), /Adaptador de anclaje no configurado/);

  const claimset = buildClaimset(
    alice,
    primary,
    PRIMARY_TEXT,
    [{ text: PRIMARY_TEXT.slice(0, 14), start: 0, end: 14 }],
    { kind: "baseline", id: "test-extractor", version: "1" },
  );
  assert.equal(verifyClaimsetSpans(claimset, PRIMARY_TEXT), true);
  assert.equal(verifyClaimsetSpans(claimset, "texto distinto"), false);
  const claimsetReceipt = await service.submit(claimset);
  assert.equal(claimsetReceipt.seq, 3);

  const derivedContent = Buffer.from(DERIVED_TEXT, "utf8");
  const evaluation = await service.evaluate(DERIVED_ID, String(claimset.payload.record_id), alice, new BaselineEvaluator());
  assert.equal(evaluation.payload.certifies_truth, false);
  assert.equal((await service.integrity()).entries, 4);
  assert.ok(derivedContent.length > 0);
});
