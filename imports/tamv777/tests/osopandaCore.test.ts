import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OsoPandaCoreEngine,
  calculateComposite,
  classifyOsoPandaRepo,
  createRateLimiter,
  evaluateClaimLocal,
  getQualityTier,
  isValidRepoName,
  sanitizePath,
  sanitizeString,
} from '../server/osopandaCore.ts';

test('sanitizeString redacts secrets, bearer tokens, and control chars', () => {
  const dirty = 'hello\nAuthorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc password=supersecret ghp_1234567890abcdefghij';
  const clean = sanitizeString(dirty);
  assert.ok(!clean.includes('supersecret'));
  assert.ok(!clean.includes('eyJhbGciOiJIUzI1NiJ9'));
  assert.ok(!clean.includes('ghp_1234567890'));
  assert.ok(!clean.includes('\n'));
  assert.ok(clean.includes('[REDACTED]'));
});

test('sanitizePath strips traversal and validates repo names strictly', () => {
  assert.equal(sanitizePath('/../../etc/passwd'), '/etc/passwd');
  assert.equal(isValidRepoName('litle-trust-fabric'), true);
  assert.equal(isValidRepoName('../secret'), false);
  assert.equal(isValidRepoName('repo/slash'), false);
  assert.equal(isValidRepoName(''), false);
});

test('rate limiter enforces maxRequests per window', () => {
  const rl = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  assert.equal(rl.check('client-a').allowed, true);
  assert.equal(rl.check('client-a').allowed, true);
  assert.equal(rl.check('client-a').allowed, false);
  assert.equal(rl.check('client-b').allowed, true);
});

test('LITLE 8D epistemic weights calculate composite score and tier accurately', () => {
  const score = calculateComposite({
    methodological_rigor: 5,
    reproducibility: 4,
    citation_integrity: 4,
    peer_review_status: 4,
    data_transparency: 4,
    ai_provenance: 4,
    longevity_potential: 4,
    epistemological_novelty: 4,
  });
  assert.equal(score, 4.2);
  assert.equal(getQualityTier(score), 'platinum');
  assert.equal(getQualityTier(3.6), 'gold');
  assert.equal(getQualityTier(2.8), 'silver');
  assert.equal(getQualityTier(1.7), 'bronze');
  assert.equal(getQualityTier(1.0), 'unrated');
});

test('Claim Radar enforces retrieval ≠ proof and high-risk caveats', () => {
  const noSource = evaluateClaimLocal({ assertion: 'Afirmación sin fuente', domain: 'academic', source: '' });
  assert.equal(noSource.evidenceLevel, 'unavailable');
  assert.equal(noSource.retrievalEqualsProof, false);

  const highRisk = evaluateClaimLocal({
    assertion: 'Dato territorial con DOI y ORCID',
    domain: 'territorial',
    source: 'Zenodo record',
    sourceDoi: '10.5281/zenodo.123456',
    sourceOrcid: '0000-0002-1825-0097',
    hasLocalEvidenceHash: true,
  });
  assert.equal(highRisk.isHighRisk, true);
  assert.equal(highRisk.evidenceLevel, 'insufficient');
  assert.ok(highRisk.confidence <= 0.6);
  assert.ok(highRisk.caveat.includes('alto riesgo'));

  const contra = evaluateClaimLocal({
    assertion: 'Caso con evidencia contradictoria',
    domain: 'technical',
    source: 'Auditoría interna',
    contradictingEvidenceFound: true,
  });
  assert.equal(contra.evidenceLevel, 'contradicts');
});

test('Kill-Switch enforces sequential human gates on steps 4, 7, and 9', () => {
  const engine = new OsoPandaCoreEngine([]);
  const evt = engine.triggerKillSwitch('Prueba de deriva F5', 'SEV-1');
  assert.equal(engine.getKillSwitchSnapshot().state, 'egress-frozen');

  // Steps 1..3 run automatically
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);

  // Step 4 refuses without human approver
  const blocked4 = engine.advanceKillSwitch(evt.eventId);
  assert.equal(blocked4.ok, false);
  assert.equal(blocked4.requiresHuman, true);

  // Step 4 succeeds with approver
  assert.equal(engine.advanceKillSwitch(evt.eventId, { approvedBy: 'Titular TAMV' }).ok, true);
  // Steps 5..6 auto
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);
  // Step 7 requires human
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, false);
  assert.equal(engine.advanceKillSwitch(evt.eventId, { approvedBy: 'Titular TAMV' }).ok, true);
  // Step 8 auto
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, true);
  // Step 9 requires human
  assert.equal(engine.advanceKillSwitch(evt.eventId).ok, false);
  assert.equal(engine.advanceKillSwitch(evt.eventId, { approvedBy: 'Titular TAMV' }).ok, true);
  // Step 10 resumes to normal
  const finalStep = engine.advanceKillSwitch(evt.eventId);
  assert.equal(finalStep.ok, true);
  assert.equal(engine.getKillSwitchSnapshot().state, 'normal');
});

test('Gap classifier excludes security-risk repos and recognizes implemented ones', () => {
  const base = {
    id: 1,
    owner: 'OsoPanda1',
    fullName: '',
    url: 'https://github.com/OsoPanda1/test',
    description: '',
    language: 'TypeScript',
    stars: 0,
    forks: 0,
    fork: true,
    sizeKb: 10,
    pushedAt: '2026-01-01T00:00:00Z',
    topics: [],
    license: null,
    epoch: 'TAMV',
  };
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'telegram-reverse-shell-lib' }).status, 'EXCLUIDO_SEGURIDAD');
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'DogeRat' }).status, 'EXCLUIDO_SEGURIDAD');
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'instagram-scraper' }).status, 'EXCLUIDO_SEGURIDAD');
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'litle-trust-fabric', fork: false }).status, 'IMPLEMENTADO');
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'isabella-mexa-rh', fork: false }).status, 'IMPLEMENTADO');
  assert.equal(classifyOsoPandaRepo({ ...base, name: 'ton-grpc', fork: true }).status, 'FORK_EXTERNO');
});
