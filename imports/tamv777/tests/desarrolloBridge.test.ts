import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DesarrolloBridge } from '../server/desarrolloBridge';
import { GovernanceEngine } from '../server/governanceEngine';

function makeTempBridge() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamv-des-test-'));
  const bridge = new DesarrolloBridge({
    persistPath: path.join(dir, 'desarrollo.json'),
  });
  return {
    bridge,
    dir,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('PAT linear algebra verifier passes Ridge, Procrustes and Cosine Retrieval checks', () => {
  const { bridge, cleanup } = makeTempBridge();
  try {
    const pat = bridge.verifyPatVectors();
    assert.equal(pat.allPassed, true);
    assert.equal(pat.ridge.pass, true);
    assert.equal(pat.procrustes.pass, true);
    assert.equal(pat.retrieval.pass, true);
    assert.equal(pat.retrieval.orderMatch, true);
  } finally {
    cleanup();
  }
});

test('Claim Ledger v1 enforces schema ID regex, rejects duplicates and hashes entries', () => {
  const { bridge, cleanup } = makeTempBridge();
  try {
    const bad = bridge.addClaim({
      claimId: 'BAD ID',
      claim: 'Inválida',
      status: 'proposed',
      sourceLocator: 'https://example.org',
      sourcePassage: 'texto',
    });
    assert.equal(bad.ok, false);

    const good = bridge.addClaim({
      claimId: 'claim:test-pat-verified-01',
      claim: 'Los vectores PAT pasan verificación local.',
      status: 'tested',
      sourceLocator: 'tests/desarrolloBridge.test.ts',
      sourcePassage: 'pat.allPassed === true',
      contraryNote: 'Solo cubre tensores sintéticos de referencia.',
    });
    assert.equal(good.ok, true);
    assert.equal(good.entry?.integritySha256.length, 64);

    const dup = bridge.addClaim({
      claimId: 'claim:test-pat-verified-01',
      claim: 'Duplicada',
      status: 'proposed',
      sourceLocator: 'x',
      sourcePassage: 'y',
    });
    assert.equal(dup.ok, false);
  } finally {
    cleanup();
  }
});

test('Quarantine gate fails closed for agents/unknown authors and risky snippets', () => {
  const { bridge, cleanup } = makeTempBridge();
  try {
    const snap = bridge.getSnapshot();
    const owner = snap.quarantinePolicySummary.allowedAuthors[0];
    const ownerAllow = bridge.evaluateQuarantine({
      author: owner,
      filePath: 'docs/nota.md',
      snippet: 'Documentación segura.',
    });
    assert.equal(ownerAllow.verdict, 'ALLOW');

    const unknown = bridge.evaluateQuarantine({
      author: 'isabella-ai-agent',
      filePath: 'docs/nota.md',
      snippet: 'Propuesta normal.',
    });
    assert.equal(unknown.verdict, 'QUARANTINE');

    const risky = bridge.evaluateQuarantine({
      author: owner,
      filePath: 'src/app.ts',
      snippet: 'const token = process.env.SECRET; execSync("rm -rf /");',
    });
    assert.ok(risky.verdict === 'QUARANTINE' || risky.verdict === 'REVIEW_REQUIRED');
  } finally {
    cleanup();
  }
});

test('MSR 0.3.0 rejects unbalanced entries and unifies FairSplit 75/25 double-entry postings', () => {
  const { bridge, dir, cleanup } = makeTempBridge();
  try {
    const unbalanced = bridge.recordMsrEntry({
      currency: 'MXN',
      description: 'Desbalanceado',
      reference: 'BAD-1',
      postings: [
        { account: 'caja:mxn', debit: 1000, credit: 0 },
        { account: 'creador:mxn', debit: 0, credit: 750 },
      ],
    });
    assert.equal(unbalanced.ok, false);

    const gov = new GovernanceEngine({
      persistPath: path.join(dir, 'gov.json'),
      keyPath: path.join(dir, 'gov.pem'),
    });
    const fsOut = gov.recordFairSplit({
      projectTitle: 'Integración FairSplit→MSR',
      totalMxn: 12000,
      creatorPct: 75,
      creatorDid: 'did:tamv:rdm-abc123',
      note: 'Prueba unificada',
    });
    const msrOut = bridge.recordFairSplitMsr({
      fairSplitId: fsOut.entry.id,
      projectTitle: fsOut.entry.projectTitle,
      creatorDid: fsOut.entry.creatorDid,
      totalMxn: fsOut.entry.totalMxn,
      creatorAmountMxn: fsOut.entry.creatorAmountMxn,
      infraAmountMxn: fsOut.entry.infraAmountMxn,
      creatorPct: fsOut.entry.creatorPct,
      infraPct: fsOut.entry.infraPct,
    });
    assert.equal(msrOut.ok, true);
    assert.equal(msrOut.entry?.balanced, true);
    assert.equal(msrOut.entry?.totalDebit, 12000);
    assert.equal(msrOut.entry?.totalCredit, 12000);
    assert.equal(msrOut.entry?.reference, fsOut.entry.id);

    // Idempotent posting on duplicate fairSplitId
    const msrDup = bridge.recordFairSplitMsr({
      fairSplitId: fsOut.entry.id,
      projectTitle: fsOut.entry.projectTitle,
      creatorDid: fsOut.entry.creatorDid,
      totalMxn: fsOut.entry.totalMxn,
      creatorAmountMxn: fsOut.entry.creatorAmountMxn,
      infraAmountMxn: fsOut.entry.infraAmountMxn,
      creatorPct: fsOut.entry.creatorPct,
      infraPct: fsOut.entry.infraPct,
    });
    assert.equal(msrDup.entry?.entryId, msrOut.entry?.entryId);

    assert.equal(bridge.verifyMsrChain().valid, true);
  } finally {
    cleanup();
  }
});
