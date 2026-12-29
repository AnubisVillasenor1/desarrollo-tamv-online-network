import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ToipEngine, verifyMerkleProof } from '../server/toipEngine.ts';

function makeTempEngine() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamv-toip-test-'));
  return {
    dir,
    engine: new ToipEngine({
      persistPath: path.join(dir, 'toip.json'),
      keyPath: path.join(dir, 'toip.pem'),
    }),
  };
}

test('TOIP-RPR 0.4: enforces strict PNSAO rules for PRIMARY and DERIVED documents', () => {
  const { dir, engine } = makeTempEngine();
  try {
    const snap = engine.getSnapshot();
    const seedPrimary = snap.records[0];
    assert.equal(seedPrimary.classification, 'PRIMARY');

    // PRIMARY with parent must fail
    const badPrimary = engine.registerDocument({
      title: 'Inválido primario con padre',
      content: 'Contenido de prueba',
      issuer: 'tamv:test',
      classification: 'PRIMARY',
      parents: [seedPrimary.recordId],
    });
    assert.equal(badPrimary.ok, false);
    assert.equal(badPrimary.code, 'PNSAO_PRIMARY_HAS_PARENTS');

    // DERIVED without parents must fail
    const badDerivedNoParent = engine.registerDocument({
      title: 'Inválido derivado sin padre',
      content: 'Contenido de prueba',
      issuer: 'tamv:test',
      classification: 'DERIVED',
    });
    assert.equal(badDerivedNoParent.ok, false);
    assert.equal(badDerivedNoParent.code, 'PNSAO_DERIVED_NO_PARENTS');

    // DERIVED with missing parent must fail
    const badDerivedMissing = engine.registerDocument({
      title: 'Inválido derivado huérfano',
      content: 'Contenido de prueba',
      issuer: 'tamv:test',
      classification: 'DERIVED',
      parents: ['TOIP-9999-MISSING'],
    });
    assert.equal(badDerivedMissing.ok, false);
    assert.equal(badDerivedMissing.code, 'PNSAO_PARENT_NOT_FOUND');

    // Valid DERIVED referencing existing primary succeeds
    const validDerived = engine.registerDocument({
      title: 'Derivado válido',
      content: 'Síntesis basada en el documento primario PNSAO para pruebas.',
      issuer: 'tamv:anubis-villasenor',
      classification: 'DERIVED',
      parents: [seedPrimary.recordId],
    });
    assert.equal(validDerived.ok, true);
    assert.ok(validDerived.record);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TOIP-RPR 0.4: verifies SHA-256, SHA-512, Ed25519 signature, and Merkle proof', () => {
  const { dir, engine } = makeTempEngine();
  try {
    const content = 'Evidencia documental original de Real del Monte.';
    const reg = engine.registerDocument({
      title: 'Acta comunitaria',
      content,
      issuer: 'tamv:rdm-digital-hub',
      classification: 'PRIMARY',
    });
    assert.equal(reg.ok, true);
    const rec = reg.record!;

    const okVerify = engine.verifyDocument(rec.recordId, content);
    assert.equal(okVerify.overallIntegrity, 'INTACT');
    assert.equal(okVerify.contentVerifiedSha256, true);
    assert.equal(okVerify.contentVerifiedSha512, true);
    assert.equal(okVerify.signatureVerified, true);
    assert.equal(okVerify.merkleProofVerified, true);
    assert.equal(okVerify.anchorVerified, false); // honest local-only status

    const tamperedVerify = engine.verifyDocument(rec.recordId, `${content} `);
    assert.equal(tamperedVerify.overallIntegrity, 'TAMPERED');
    assert.equal(tamperedVerify.contentVerifiedSha256, false);

    const proof = engine.getMerkleProof(rec.recordId)!;
    assert.equal(verifyMerkleProof(proof.leafHash, proof.steps, proof.merkleRoot), true);
    assert.equal(verifyMerkleProof('0'.repeat(64), proof.steps, proof.merkleRoot), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TOIP-RPR 0.4: semantic diff, watermark marker, and RPR receipt registration', () => {
  const { dir, engine } = makeTempEngine();
  try {
    const [primary, derived] = engine.getSnapshot().records;
    const diffOut = engine.compareProvenance(primary.recordId, derived.recordId);
    assert.equal(diffOut.ok, true);
    assert.equal(diffOut.diff!.certifiesTruth, false);
    assert.ok(diffOut.diff!.preservedTermsCount > 0);

    const wm = engine.embedWatermarkMarker(primary.recordId, 'Extracto de prueba');
    assert.equal(wm.ok, true);
    const det = engine.detectWatermarkMarker(wm.result!.markedText);
    assert.equal(det.detected, true);
    assert.equal(det.recordId, primary.recordId);
    assert.equal(det.matchesRecord, true);

    const rpr = engine.registerRpr({
      sourceAsset: {
        assetId: 'asset-test',
        title: primary.title,
        uriOrRef: `toip://${primary.recordId}`,
        license: 'CC BY 4.0',
        sha256: primary.sha256,
        toipRecordId: primary.recordId,
      },
      session: {
        sessionId: 'rs-test',
        researcher: 'Auditor Local',
        objective: 'Validar recibo RPR 0.4',
        startedAt: new Date().toISOString(),
      },
      transformation: {
        transformId: 'tr-test',
        kind: 'heuristic_diff',
        description: 'Comparación determinista',
        inputRecordIds: [primary.recordId, derived.recordId],
        toolOrModel: 'toip-test',
      },
      claims: [
        {
          claimId: 'CLM-1',
          statement: 'El diff léxico no certifica veracidad.',
          epistemicStatus: 'verified_local',
          supportingRecordIds: [primary.recordId],
        },
      ],
    });
    assert.equal(rpr.ok, true);
    assert.equal(engine.getChainIntegrity().valid, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
