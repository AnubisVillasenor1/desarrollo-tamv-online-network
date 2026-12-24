import assert from "node:assert/strict";
import test from "node:test";

import {
  ECG_THRESHOLDS,
  TAMV_CRUMS_LIMITS,
  batchIntegrityDigest,
  classifyEcgPattern,
  createTamvCrumsStore,
  evaluateConsentUse,
  pseudonymizeUser,
  resolveEffectiveConsent,
  signCrumBatch,
  signCrumPayload,
  verifyCrumPayloadSignature,
} from "../lib/libreria/tamvcrums-ecg.ts";

const ALL_CONSENT = {
  sessionTelemetry: true,
  episodicContext: true,
  semanticLongTerm: true,
  biometricAffect: true,
};

const SECRET = "test-pseudonym-secret-0123456789";
const SERVICE_SECRET = "test-service-secret-0123456789";

function features(overrides = {}) {
  return {
    sessionDurationMin: 10,
    timeOnPageMin: 2,
    navJumpsPer10Min: 1,
    burstActionsPer30Sec: 2,
    revisitRate: 0.1,
    selfReport: null,
    ...overrides,
  };
}

function ingestInput(overrides = {}) {
  return {
    userId: "usuario-prueba-001",
    sessionId: "sesion-prueba-001",
    occurredAt: "2026-01-01T10:00:00.000Z",
    module: "feed",
    action: "view",
    contextId: "contexto-prueba-001",
    durationMs: 300_000,
    navJumps: 2,
    repeats: 1,
    selfReport: null,
    burstActionsPer30Sec: 1,
    timeOnPageMin: 4,
    impactCredits: 3,
    impactConnections: 2,
    consent: { ...ALL_CONSENT },
    researchOptIn: true,
    ...overrides,
  };
}

test("clasificador ECG es determinista, explica su regla y excluye automatización", () => {
  const overloaded = classifyEcgPattern(features({
    sessionDurationMin: ECG_THRESHOLDS.overloadedSessionMin + 1,
    burstActionsPer30Sec: ECG_THRESHOLDS.overloadedBurstActionsPer30Sec + 1,
  }));
  assert.equal(overloaded.pattern, "overloaded");
  assert.equal(overloaded.rule, "hard_overload");
  assert.equal(overloaded.confidence, 0.7);
  assert.equal(overloaded.excludedFromEcg, false);
  assert.match(overloaded.featuresDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(overloaded.limits.clinicalDiagnosis, false);
  assert.equal(overloaded.limits.operationalVerification, "UNVERIFIED");

  const focused = classifyEcgPattern(features({
    sessionDurationMin: 20,
    timeOnPageMin: ECG_THRESHOLDS.focusedTimeOnPageMin + 1,
    navJumpsPer10Min: ECG_THRESHOLDS.focusedMaxNavJumpsPer10Min - 1,
    burstActionsPer30Sec: 1,
  }));
  assert.equal(focused.pattern, "focused");
  assert.equal(focused.rule, "hard_focus");

  const scattered = classifyEcgPattern(features({
    sessionDurationMin: 10,
    timeOnPageMin: 1,
    navJumpsPer10Min: ECG_THRESHOLDS.scatteredNavJumpsPer10Min + 5,
    burstActionsPer30Sec: 1,
  }));
  assert.equal(scattered.pattern, "scattered");
  assert.equal(scattered.rule, "hard_scattered");

  const selfStressed = classifyEcgPattern(features({ selfReport: "estresado" }));
  assert.equal(selfStressed.pattern, "overloaded");
  assert.equal(selfStressed.rule, "self_report_stressed");
  assert.equal(selfStressed.confidence, 0.8);

  const selfFlow = classifyEcgPattern(features({ selfReport: "en_flow" }));
  assert.equal(selfFlow.pattern, "focused");
  assert.equal(selfFlow.rule, "self_report_flow");

  const stable = classifyEcgPattern(features());
  assert.equal(stable.pattern, "stable");
  assert.equal(stable.rule, "default_stable");
  assert.equal(stable.displayable, true);

  const automation = classifyEcgPattern(features({ burstActionsPer30Sec: ECG_THRESHOLDS.automationBurstActionsPer30Sec + 1 }));
  assert.equal(automation.pattern, null);
  assert.equal(automation.excludedFromEcg, true);
  assert.equal(automation.automationFlagged, true);
  assert.equal(automation.displayable, false);
  assert.equal(automation.confidence, 0);
});

test("señal baja se marca no mostrable y entradas inválidas fallan cerrado", () => {
  const low = classifyEcgPattern(features({
    sessionDurationMin: ECG_THRESHOLDS.minSignalSessionMin - 0.5,
    selfReport: null,
  }));
  assert.equal(low.pattern, "stable");
  assert.equal(low.lowSignal, true);
  assert.equal(low.displayable, false);
  assert.equal(low.rule, "low_signal_short_session");

  // Un autorreporte explícito permite clasificar aunque la sesión sea corta.
  const lowWithReport = classifyEcgPattern(features({
    sessionDurationMin: 0.5,
    selfReport: "en_flow",
  }));
  assert.equal(lowWithReport.lowSignal, false);
  assert.equal(lowWithReport.pattern, "focused");

  assert.throws(() => classifyEcgPattern(null), /objeto/u);
  assert.throws(() => classifyEcgPattern(features({ sessionDurationMin: -1 })), /negativo/u);
  assert.throws(() => classifyEcgPattern(features({ burstActionsPer30Sec: Number.NaN })), /finito/u);
  assert.throws(() => classifyEcgPattern(features({ selfReport: "otro" })), /selfReport/u);
});

test("consentimiento de cuatro capas es acumulativo y fail-closed", () => {
  const all = resolveEffectiveConsent(ALL_CONSENT);
  assert.equal(all.valid, true);
  assert.deepEqual(all.effective, ALL_CONSENT);
  for (const use of ["personal_timeline", "episodic_store", "semantic_memory", "affective_adaptation", "anonymous_research"]) {
    assert.equal(evaluateConsentUse(ALL_CONSENT, use).allowed, true, use);
  }

  const gap = {
    sessionTelemetry: true,
    episodicContext: false,
    semanticLongTerm: true,
    biometricAffect: true,
  };
  const resolved = resolveEffectiveConsent(gap);
  assert.equal(resolved.valid, true);
  assert.deepEqual(resolved.effective, {
    sessionTelemetry: true,
    episodicContext: false,
    semanticLongTerm: false,
    biometricAffect: false,
  });
  assert.equal(evaluateConsentUse(gap, "personal_timeline").allowed, true);
  assert.equal(evaluateConsentUse(gap, "episodic_store").allowed, false);
  assert.equal(evaluateConsentUse(gap, "semantic_memory").allowed, false);
  assert.equal(evaluateConsentUse(gap, "anonymous_research").allowed, false);

  const missing = { sessionTelemetry: true, episodicContext: true, semanticLongTerm: true };
  const invalid = resolveEffectiveConsent(missing);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.effective.biometricAffect, false);
  assert.match(invalid.errors.join(" "), /biometricAffect/u);
  const denied = evaluateConsentUse(missing, "personal_timeline");
  assert.equal(denied.allowed, false);
  assert.ok(denied.reasons.length > 0);

  assert.equal(resolveEffectiveConsent(null).valid, false);
  assert.equal(evaluateConsentUse(ALL_CONSENT, "uso-inexistente").allowed, false);
});

test("firma HMAC de eventos detecta alteraciones y secretos distintos", () => {
  const payload = { eventId: "evento-prueba-001", at: "2026-01-01T10:00:00.000Z", value: 3 };
  const signature = signCrumPayload(payload, SERVICE_SECRET);
  assert.equal(signCrumPayload({ value: 3, at: "2026-01-01T10:00:00.000Z", eventId: "evento-prueba-001" }, SERVICE_SECRET), signature);
  assert.equal(verifyCrumPayloadSignature(payload, signature, SERVICE_SECRET), true);
  assert.equal(verifyCrumPayloadSignature({ ...payload, value: 4 }, signature, SERVICE_SECRET), false);
  assert.equal(verifyCrumPayloadSignature(payload, signature, "otro-secreto-de-prueba-0123456789"), false);
  assert.equal(verifyCrumPayloadSignature(payload, "", SERVICE_SECRET), false);
  assert.equal(verifyCrumPayloadSignature(payload, null, SERVICE_SECRET), false);
  assert.equal(verifyCrumPayloadSignature({ bad: Number.NaN }, signature, SERVICE_SECRET), false);
});

test("almacén en memoria seudonimiza, evita duplicados y respeta consentimiento", () => {
  assert.throws(() => createTamvCrumsStore("corta"), /al menos 16/u);
  const store = createTamvCrumsStore(SECRET);
  const stored = store.ingest(ingestInput());
  assert.equal(stored.stored, true);
  assert.equal(stored.reason, "stored");
  assert.match(stored.crumId, /^c_[0-9a-f]{24}$/u);
  assert.equal(stored.record.pseudoId, pseudonymizeUser("usuario-prueba-001", SECRET));
  assert.equal(JSON.stringify(stored.record).includes("usuario-prueba-001"), false);
  assert.equal(stored.record.researchOptIn, true);
  assert.equal(stored.classification.displayable, true);

  const duplicate = store.ingest(ingestInput());
  assert.equal(duplicate.stored, false);
  assert.equal(duplicate.reason, "duplicate_crum");
  assert.equal(duplicate.crumId, stored.crumId);
  assert.equal(store.size(), 1);

  const partialConsent = store.ingest(ingestInput({
    sessionId: "sesion-prueba-002",
    consent: { sessionTelemetry: true, episodicContext: false, semanticLongTerm: true, biometricAffect: true },
  }));
  assert.equal(partialConsent.stored, false);
  assert.equal(partialConsent.reason, "consent_denied");
  assert.equal(store.size(), 1);

  const invalidConsent = store.ingest(ingestInput({
    sessionId: "sesion-prueba-003",
    consent: { sessionTelemetry: true, episodicContext: true, semanticLongTerm: true },
  }));
  assert.equal(invalidConsent.stored, false);
  assert.equal(invalidConsent.reason, "invalid_consent");
  assert.equal(store.size(), 1);

  assert.throws(() => store.ingest(ingestInput({ sessionId: "x", module: "modulo-invalido" })), /module/u);
  assert.throws(() => store.ingest(ingestInput({ sessionId: "x", action: "accion-invalida" })), /action/u);
  assert.throws(() => store.ingest(ingestInput({ sessionId: "x", durationMs: -1 })), /rango|negativo/u);
});

test("automatización se excluye del ECG y de los agregados como bucket excluded", () => {
  const store = createTamvCrumsStore(SECRET);
  const result = store.ingest(ingestInput({
    sessionId: "sesion-automatizada-001",
    durationMs: 300_000,
    navJumps: 0,
    burstActionsPer30Sec: 80,
  }));
  assert.equal(result.stored, true);
  assert.equal(result.classification.excludedFromEcg, true);
  assert.equal(result.classification.automationFlagged, true);
  assert.equal(result.record.ecgPattern, null);
  assert.deepEqual(result.record.flags, ["automation"]);
  assert.equal(result.record.researchOptIn, true);

  const aggregates = store.anonymousAggregates({ generatedAt: "2026-01-02T00:00:00.000Z" });
  assert.equal(aggregates.totalEvents, 1);
  assert.equal(aggregates.buckets.length, 1);
  assert.deepEqual(aggregates.buckets[0], {
    module: "feed",
    ecgPattern: "excluded",
    count: 1,
    averageDurationMs: 300_000,
  });
});

test("panel personal, filtros, exportación, agregados anónimos y borrado", () => {
  const store = createTamvCrumsStore(SECRET);
  const first = store.ingest(ingestInput({ occurredAt: "2026-01-01T10:00:00.000Z" }));
  const second = store.ingest(ingestInput({
    sessionId: "sesion-prueba-002",
    occurredAt: "2026-01-01T11:00:00.000Z",
    module: "utamv",
    action: "complete",
    durationMs: 600_000,
    timeOnPageMin: 9,
    navJumps: 1,
    researchOptIn: true,
  }));
  const noResearch = store.ingest(ingestInput({
    sessionId: "sesion-prueba-003",
    occurredAt: "2026-01-01T12:00:00.000Z",
    module: "xclusive",
    researchOptIn: false,
  }));
  const otherUser = store.ingest(ingestInput({
    userId: "usuario-prueba-002",
    sessionId: "sesion-prueba-004",
    occurredAt: "2026-01-01T12:30:00.000Z",
  }));

  const timeline = store.personalTimeline({
    userId: "usuario-prueba-001",
    consent: { ...ALL_CONSENT },
    from: "2026-01-01T09:30:00.000Z",
    to: "2026-01-01T11:30:00.000Z",
  });
  assert.equal(timeline.allowed, true);
  assert.deepEqual(timeline.timeline.map((item) => item.crumId), [first.crumId, second.crumId]);
  assert.match(timeline.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(timeline.timeline.some((item) => JSON.stringify(item).includes("usuario-prueba-001")), false);

  const wrongUser = store.personalTimeline({
    userId: "usuario-inexistente-999",
    consent: { ...ALL_CONSENT },
  });
  assert.deepEqual(wrongUser.timeline, []);

  const deniedTimeline = store.personalTimeline({
    userId: "usuario-prueba-001",
    consent: { sessionTelemetry: false, episodicContext: true, semanticLongTerm: true, biometricAffect: true },
  });
  assert.equal(deniedTimeline.allowed, false);
  assert.deepEqual(deniedTimeline.timeline, []);

  assert.throws(() => store.personalTimeline({
    userId: "usuario-prueba-001",
    consent: { ...ALL_CONSENT },
    from: "2026-01-02T00:00:00.000Z",
    to: "2026-01-01T00:00:00.000Z",
  }), /posterior/u);

  const exported = store.exportPersonalData({
    userId: "usuario-prueba-001",
    consent: { ...ALL_CONSENT },
    requestedAt: "2026-01-02T00:00:00.000Z",
  });
  assert.equal(exported.allowed, true);
  assert.equal(exported.export.timeline.length, 3);
  assert.equal(exported.export.limits.operationalVerification, "UNVERIFIED");
  assert.equal(exported.digest, exported.export.digest);
  const deniedExport = store.exportPersonalData({
    userId: "usuario-prueba-001",
    consent: { sessionTelemetry: false, episodicContext: false, semanticLongTerm: false, biometricAffect: false },
    requestedAt: "2026-01-02T00:00:00.000Z",
  });
  assert.equal(deniedExport.allowed, false);
  assert.equal(deniedExport.export, null);

  const aggregates = store.anonymousAggregates({
    from: "2026-01-01T09:30:00.000Z",
    to: "2026-01-01T11:30:00.000Z",
    generatedAt: "2026-01-02T00:00:00.000Z",
  });
  assert.equal(aggregates.totalEvents, 2);
  assert.equal(aggregates.containsPseudoIds, false);
  assert.equal(aggregates.containsCrumIds, false);
  assert.equal(JSON.stringify(aggregates).includes("usuario-prueba"), false);
  assert.equal(JSON.stringify(aggregates).includes(first.record.pseudoId), false);
  assert.equal(aggregates.buckets.some((bucket) => bucket.module === "xclusive"), false);
  const aggregateText = JSON.stringify(aggregates);
  assert.equal(aggregateText.includes(noResearch.record.pseudoId), false);
  assert.match(aggregates.digest, /^sha256:[0-9a-f]{64}$/u);

  const unconfirmed = store.erasePersonalData({
    userId: "usuario-prueba-001",
    requestedAt: "2026-01-02T00:00:00.000Z",
    confirmed: false,
  });
  assert.equal(unconfirmed.erased, false);
  assert.equal(unconfirmed.purgedCount, 0);
  assert.equal(store.size(), 4);

  const erased = store.erasePersonalData({
    userId: "usuario-prueba-001",
    requestedAt: "2026-01-02T00:00:00.000Z",
    confirmed: true,
  });
  assert.equal(erased.erased, true);
  assert.equal(erased.purgedCount, 3);
  assert.equal(store.size(), 1);
  assert.match(erased.receiptDigest, /^sha256:[0-9a-f]{64}$/u);

  const remaining = store.personalTimeline({
    userId: "usuario-prueba-001",
    consent: { ...ALL_CONSENT },
  });
  assert.deepEqual(remaining.timeline, []);
  const other = store.personalTimeline({
    userId: "usuario-prueba-002",
    consent: { ...ALL_CONSENT },
  });
  assert.deepEqual(other.timeline.map((item) => item.crumId), [otherUser.crumId]);
  assert.equal(TAMV_CRUMS_LIMITS.retention, "in-memory/ephemeral");
});

test("digest y firma de lote son deterministas y sensibles al contenido", () => {
  const store = createTamvCrumsStore(SECRET);
  const one = store.ingest(ingestInput());
  const timeline = store.personalTimeline({ userId: "usuario-prueba-001", consent: { ...ALL_CONSENT } }).timeline;
  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].crumId, one.crumId);

  const digest = batchIntegrityDigest(timeline);
  assert.equal(batchIntegrityDigest(structuredClone(timeline)), digest);
  assert.match(digest, /^sha256:[0-9a-f]{64}$/u);

  const signature = signCrumBatch(timeline, SERVICE_SECRET);
  assert.match(signature, /^[0-9a-f]{64}$/u);
  assert.equal(signCrumBatch(structuredClone(timeline), SERVICE_SECRET), signature);
  assert.notEqual(signCrumBatch([{ ...timeline[0], impactCredits: 99 }], SERVICE_SECRET), signature);
  assert.notEqual(signCrumBatch(timeline, "otro-secreto-de-prueba-0123456789"), signature);
});
