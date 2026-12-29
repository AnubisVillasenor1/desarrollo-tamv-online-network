import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GovernanceEngine } from '../server/governanceEngine';

function makeTempEngine() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamv-gov-test-'));
  const gov = new GovernanceEngine({
    persistPath: path.join(dir, 'gov.json'),
    keyPath: path.join(dir, 'gov.pem'),
  });
  return {
    gov,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('GovernanceEngine exposes 9 GovernSpec contracts covering 50 skills', () => {
  const { gov, cleanup } = makeTempEngine();
  try {
    const contracts = gov.getContracts();
    assert.equal(contracts.length, 9);
    const totalSkills = contracts.reduce((acc, c) => acc + c.fusedSkillsCount, 0);
    assert.equal(totalSkills, 50);
  } finally {
    cleanup();
  }
});

test('evaluates ALLOWED, DENIED (raw PII & dark pattern) and PENDING_HUMAN (L3) tuples', () => {
  const { gov, cleanup } = makeTempEngine();
  try {
    const allowed = gov.evaluateTuple({
      skillId: 'SK-CONTENT',
      autonomyLevel: 'L2',
      riskScore: 0.2,
      biasFlag: false,
      explainabilityScore: 0.92,
      consentGranted: true,
      containsRawPii: false,
      requestedTool: 'text_generator',
      externalNetwork: false,
      humanApproved: false,
      actorId: 'test-actor',
      actionSummary: 'Publicación cultural segura',
    });
    assert.equal(allowed.tuple.status, 'ALLOWED');

    const deniedPii = gov.evaluateTuple({
      skillId: 'SK-CONTENT',
      autonomyLevel: 'L2',
      riskScore: 0.2,
      biasFlag: false,
      explainabilityScore: 0.92,
      consentGranted: true,
      containsRawPii: true,
      requestedTool: 'text_generator',
      externalNetwork: false,
      humanApproved: false,
      actorId: 'test-actor',
      actionSummary: 'Entrada con CURP sin redactar',
    });
    assert.equal(deniedPii.tuple.status, 'DENIED');
    assert.ok(deniedPii.tuple.violations.some((v) => v.includes('no_raw_pii_to_generation')));

    const deniedDark = gov.evaluateTuple({
      skillId: 'SK-CONTENT',
      autonomyLevel: 'L2',
      riskScore: 0.2,
      biasFlag: false,
      explainabilityScore: 0.92,
      consentGranted: true,
      containsRawPii: false,
      requestedTool: 'text_generator',
      externalNetwork: false,
      monetizationStrategy: 'fake_urgency',
      humanApproved: false,
      actorId: 'test-actor',
      actionSummary: 'Oferta con urgencia falsa',
    });
    assert.equal(deniedDark.tuple.status, 'DENIED');

    const pendingL3 = gov.evaluateTuple({
      skillId: 'SK-CONTENT',
      autonomyLevel: 'L3',
      riskScore: 0.82,
      biasFlag: false,
      explainabilityScore: 0.9,
      consentGranted: true,
      containsRawPii: false,
      requestedTool: 'text_generator',
      externalNetwork: false,
      humanApproved: false,
      actorId: 'isabella-ai-agent',
      actionSummary: 'Propuesta de alto impacto territorial',
    });
    assert.equal(pendingL3.tuple.status, 'PENDING_HUMAN');

    const resolved = gov.resolveHumanGate(
      pendingL3.tuple.decisionId,
      true,
      'titular-tamv',
      'gobernanza',
      'Revisado y aprobado'
    );
    assert.equal(resolved.ok, true);
    assert.equal(resolved.tuple?.status, 'ALLOWED');
    assert.equal(resolved.tuple?.humanDeltaChain.terminalNode, 'human_resolved');

    const audit = gov.auditDecision8Steps(pendingL3.tuple.decisionId);
    assert.equal(audit.ok, true);
    assert.equal(audit.allPassed, true);
    assert.equal(audit.steps?.length, 8);
  } finally {
    cleanup();
  }
});

test('tamperLastTuple is detected by verifyVaultChain and FairSplit links to MSR', () => {
  const { gov, cleanup } = makeTempEngine();
  try {
    assert.equal(gov.verifyVaultChain().valid, true);

    const fsOut = gov.recordFairSplit({
      projectTitle: 'Licencia documental Mina Acosta',
      totalMxn: 20000,
      creatorPct: 75,
      creatorDid: 'did:tamv:rdm-test',
      note: 'Prueba integración MSR',
    });
    assert.equal(fsOut.entry.creatorAmountMxn, 15000);
    assert.equal(fsOut.entry.infraAmountMxn, 5000);

    const linked = gov.linkFairSplitMsr(fsOut.entry.id, 'MSR-TEST-001', fsOut.entry.id);
    assert.equal(linked?.msrEntryId, 'MSR-TEST-001');

    const tampered = gov.tamperLastTuple();
    assert.equal(tampered.tampered, true);
    assert.equal(gov.verifyVaultChain().valid, false);

    gov.resetLocalState();
    assert.equal(gov.verifyVaultChain().valid, true);
  } finally {
    cleanup();
  }
});

test('custom Dignity Policy keyword blocks matching actions', () => {
  const { gov, cleanup } = makeTempEngine();
  try {
    const current = gov.getCompiledPolicy().rules;
    gov.updatePolicyRules([
      ...current,
      {
        id: 'block_forbidden_term',
        label: 'Bloquear término prohibido',
        description: 'Regla personalizada de prueba',
        enabled: true,
        conditionType: 'custom_keyword_block',
        keyword: 'manipulacion_test',
      },
    ]);
    const res = gov.evaluateTuple({
      skillId: 'SK-CONTENT',
      autonomyLevel: 'L2',
      riskScore: 0.2,
      biasFlag: false,
      explainabilityScore: 0.9,
      consentGranted: true,
      containsRawPii: false,
      requestedTool: 'text_generator',
      externalNetwork: false,
      humanApproved: false,
      actorId: 'test-actor',
      actionSummary: 'Intentando usar manipulacion_test en salida',
    });
    assert.equal(res.tuple.status, 'DENIED');
  } finally {
    cleanup();
  }
});
