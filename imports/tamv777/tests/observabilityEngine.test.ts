import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_GENESIS_AGENTS,
  ObservabilityEngine,
  detectGenesisPolicyConflicts,
} from '../server/observabilityEngine.ts';

function makeTempObs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamv-obs-test-'));
  return {
    dir,
    obs: new ObservabilityEngine({
      persistPath: path.join(dir, 'obs.json'),
      keyPath: path.join(dir, 'obs.pem'),
    }),
  };
}

test('OBS Core v2: enforces NOT_EVALUATED by default, redacts secrets, signs and detects tampering', () => {
  const { dir, obs } = makeTempObs();
  try {
    const ev = obs.ingestEvent({
      service: 'api-test',
      operation: '/api/demo',
      latencyMs: 42,
      payload: {
        apiKey: 'AIzaSyFakeSecretValue1234567890',
        authorization: 'Bearer secret-token',
        note: 'CURP ABCD123456HDFXYZ01',
      },
      // Trying to spoof ALLOW without authorizationVerified=true MUST become NOT_EVALUATED
      governance: { decision: 'ALLOW', authorizationVerified: false },
    });

    assert.equal(ev.governance.decision, 'NOT_EVALUATED');
    assert.equal(ev.governance.authorizationVerified, false);
    assert.equal(ev.payloadRedacted.apiKey, '[REDACTED]');
    assert.equal(ev.payloadRedacted.authorization, '[REDACTED]');
    assert.equal(String(ev.payloadRedacted.note).includes('ABCD123456'), false);

    assert.equal(obs.verifyObsEvent(ev).valid, true);

    const tampered = { ...ev, latencyMs: 9999 };
    assert.equal(obs.verifyObsEvent(tampered).valid, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('OBS Core v2: retention pruning, SLO calculation, and Genesis v4 conflict detector', () => {
  const { dir, obs } = makeTempObs();
  try {
    obs.ingestEvent({
      service: 'old-svc',
      operation: 'old',
      latencyMs: 20,
      timestamp: new Date(Date.now() - 10 * 60_000).toISOString(),
    });
    obs.ingestEvent({
      service: 'new-svc',
      operation: 'new',
      latencyMs: 20,
      timestamp: new Date().toISOString(),
    });
    const pruned = obs.pruneOlderThan(5 * 60_000);
    assert.equal(pruned.removed, 1);
    assert.equal(pruned.remaining, 1);

    const snap = obs.getSnapshot();
    assert.equal(snap.slos.length, 4);
    assert.equal(snap.pqcReadiness.some((p) => p.standard === 'NIST FIPS 205' && p.operationalStatus === 'specified_planned'), true);

    // Clean Genesis agents have zero conflicts
    assert.equal(detectGenesisPolicyConflicts(DEFAULT_GENESIS_AGENTS).hasConflicts, false);

    // Permissive override conflicts fail closed
    const badAgents = DEFAULT_GENESIS_AGENTS.map((a, idx) =>
      idx === 0
        ? {
            ...a,
            overrides: [
              {
                capability: 'external_network' as const,
                effect: 'allow' as const,
                source: 'rogue.yaml',
                justification: 'intento permisivo',
              },
            ],
          }
        : a
    );
    const conflict = detectGenesisPolicyConflicts(badAgents);
    assert.equal(conflict.hasConflicts, true);
    assert.equal(conflict.conflicts[0].resolution, 'DENY_FAIL_CLOSED');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
