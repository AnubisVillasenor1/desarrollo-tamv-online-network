import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  EvidenceEngine,
  analyzeBytePatching,
  computeShannonEntropyBits,
} from '../server/evidenceEngine.ts';

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'tamv-evidence-test-'));
}

test('computeShannonEntropyBits distinguishes repetitive vs diverse byte streams', () => {
  const flat = Buffer.from('aaaaaaaaaaaa', 'utf8');
  const varied = Buffer.from('TAMV-OS_2026!@#', 'utf8');
  assert.equal(computeShannonEntropyBits(flat), 0);
  assert.ok(computeShannonEntropyBits(varied) > 3.2);
});

test('analyzeBytePatching performs lossless UTF-8 round-trip patching without BPE vocab', () => {
  const text = 'Gobernanza soberana en Real del Monte: ¡evidencia verificable UTF-8 🇲🇽!';
  const out = analyzeBytePatching(text, { entropyThresholdBits: 2.5, maxPatchBytes: 10 });
  assert.equal(out.losslessRoundTrip, true);
  assert.equal(out.inputBytes, Buffer.byteLength(text, 'utf8'));
  assert.ok(out.patchCount >= 1);
  assert.ok(out.avgPatchBytes <= 10.01);
  assert.equal(out.rawBytesSha256.length, 64);
  assert.equal(out.patchPlanSha256.length, 64);
});

test('EvidenceEngine maintains tamper-evident AIREP/Tracekit hash chain', () => {
  const dir = makeTempDir();
  const persistPath = path.join(dir, 'evidence.json');
  const engine = new EvidenceEngine({ persistPath, projectRoot: dir });

  const t1 = engine.recordDecisionTrace({
    proposer: 'isabella-model',
    authorizer: 'hypercore-gov',
    executor: 'hitl-queue',
    intent: 'Emitir borrador de alerta',
    reasoningSummary: 'Separación modelo proponente vs autorización externa.',
    action: 'isabella:propose_alerta',
    outcome: 'PENDING_HUMAN',
    tupleId: 'TUP-TEST-1',
    quarantineVerdict: 'QUARANTINE',
  });
  assert.equal(t1.bytePatchDigest.length, 64);
  assert.equal(engine.verifyAirepChain().valid, true);

  // Tamper persisted trace directly and ensure verifier catches it
  const raw = engine.exportRawState();
  raw.airepTraces[raw.airepTraces.length - 1].intent = 'ALTERADO';
  engine.restoreRawState(raw);
  const check = engine.verifyAirepChain();
  assert.equal(check.valid, false);
  assert.equal(check.brokenAt, raw.airepTraces.length - 1);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('AIBoM detects file drift after baseline pinning and preserves honest evidence ladder', () => {
  const dir = makeTempDir();
  fs.writeFileSync(path.join(dir, 'server.ts'), 'console.log("v1");\n', 'utf8');
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'test', dependencies: { express: '^5.0.0', '@google/genai': '^1.0.0' } }),
    'utf8'
  );
  const persistPath = path.join(dir, 'evidence.json');
  const engine = new EvidenceEngine({ persistPath, projectRoot: dir });

  const initial = engine.verifyAibomDrift();
  assert.equal(initial.status, 'MATCH');

  // Modify tracked file to simulate runtime drift ("what you sign != what you run")
  fs.writeFileSync(path.join(dir, 'server.ts'), 'console.log("v2-modified");\n', 'utf8');
  const drifted = engine.verifyAibomDrift();
  assert.equal(drifted.status, 'DRIFT_DETECTED');
  assert.ok(drifted.changedFiles.some((f) => f.relativePath === 'server.ts' && f.change === 'modified'));

  // Re-pinning restores MATCH
  engine.pinBaselineAibom();
  assert.equal(engine.verifyAibomDrift().status, 'MATCH');

  const snap = engine.getSnapshot();
  assert.equal(snap.evidenceLadder.length, 8);
  assert.ok(snap.evidenceLadder.every((r) => r.levels.verificada === 'missing'));
  assert.ok(snap.interdependenceMatrix.length >= 5);

  fs.rmSync(dir, { recursive: true, force: true });
});
