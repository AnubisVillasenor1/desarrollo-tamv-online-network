import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";

import {
  AUDIT_SIGNER_NODES,
  EOCT_LIMITS,
  PENTANODAL_NODES,
  TIME_UP_FROZEN_NODES,
  TIME_UP_MONITORING_CHANNEL,
  TIME_UP_REASONS,
  attemptTimeUpUnlock,
  classifyTina,
  computeIkesSourceDigest,
  createDecisionRecord,
  createTimeUpState,
  evaluateEoctGates,
  executeTimeUp,
  sealAuditBundle,
  signTimeUpUnlock,
  timeUpFailsafeResponse,
  verifyAuditBundle,
  verifyDecisionRecord,
  verifyIkesPremises,
} from "../lib/libreria/eoct-runtime.ts";
import { aes256GcmDecrypt, canonicalDigest, verifyCanonicalSignature } from "../lib/libreria/crypto.ts";

function ed25519() {
  return generateKeyPairSync("ed25519");
}

function decisionRecordInput(overrides = {}) {
  return {
    transactionId: "tx-prueba-001",
    entryAt: "2026-01-01T10:00:00.000Z",
    exitAt: "2026-01-01T10:00:05.000Z",
    tinaClassification: "TYPE_2_EPISTEMIC",
    eoctScores: {
      l0_integrity: 1,
      l1_constitution: 1,
      l2_epistemic: 0.9,
      l3_affective: 0.8,
    },
    rhndActivationMap: [0.1, 0.2, 0.3, 0.4, 0.5],
    ...overrides,
  };
}

function makeDecisionRecord(overrides = {}) {
  return createDecisionRecord(decisionRecordInput(overrides));
}

function makeSignedAudit(record) {
  const keys = {
    crown: ed25519(),
    sophia: ed25519(),
    argus: ed25519(),
  };
  const auditBundle = sealAuditBundle({
    decisionRecord: record,
    corpusJurisChecksum: "a".repeat(64),
    signers: {
      crown: keys.crown.privateKey,
      sophia: keys.sophia.privateKey,
      argus: keys.argus.privateKey,
    },
  });
  const publicKeys = {
    crown: keys.crown.publicKey,
    sophia: keys.sophia.publicKey,
    argus: keys.argus.publicKey,
  };
  return { keys, auditBundle, publicKeys };
}

test("topología pentanodal, TINA y límites están declarados sin autoridad implícita", () => {
  assert.deepEqual(PENTANODAL_NODES.map((node) => node.id), ["CROWN", "ISA", "SOPHIA", "ORION", "ARGUS"]);
  assert.equal(EOCT_LIMITS.grantsAuthority, false);
  assert.equal(EOCT_LIMITS.externalAudit, false);
  assert.equal(EOCT_LIMITS.networkConsensus, false);
  assert.equal(EOCT_LIMITS.operationalVerification, "UNVERIFIED");

  const critical = classifyTina({ criticalSystem: true, epistemic: true });
  assert.equal(critical.classification, "TYPE_1_CRITICAL");
  assert.equal(critical.confidence, 1);
  assert.equal(critical.rule, "explicit_critical_system");
  assert.match(critical.digest, /^sha256:[0-9a-f]{64}$/u);

  assert.equal(classifyTina({ epistemic: true }).classification, "TYPE_2_EPISTEMIC");
  assert.equal(classifyTina({ relational: true }).classification, "TYPE_3_RELATIONAL");
  assert.equal(classifyTina({ transactional: true }).classification, "TYPE_4_TRANSACTIONAL");

  const keyword = classifyTina({ text: "Necesito verificar la fuente de este dato" });
  assert.equal(keyword.classification, "TYPE_2_EPISTEMIC");
  assert.equal(keyword.confidence, 0.65);
  assert.match(keyword.rule, /^keyword_/u);

  const ambiguous = classifyTina({ text: "hola mundo" });
  assert.equal(ambiguous.classification, "TYPE_1_CRITICAL");
  assert.equal(ambiguous.rule, "ambiguous_default_critical");
  assert.equal(ambiguous.confidence, 0.4);

  assert.throws(() => classifyTina(null), /objeto/u);
  assert.throws(() => classifyTina({ criticalSystem: "si" }), /booleano/u);
  assert.throws(() => classifyTina({ text: 42 }), /cadena/u);
});

test("IKES verifica premisas contra fuentes observadas y no eleva declaraciones", () => {
  const observedText = "La fuente observada respalda exactamente la premisa.";
  const declaredText = "La fuente declarada solo afirma sin observación.";
  const refutedText = "La fuente observada refuta esta premisa.";
  const invalidDigestText = "La fuente con digest inválido no debe sostener nada.";

  const observed = { id: "src-observed", text: observedText, status: "OBSERVED" };
  const declared = { id: "src-declared", text: declaredText, status: "DECLARED" };
  const refuting = {
    id: "src-refuting",
    text: refutedText,
    status: "OBSERVED",
    refutedPremiseIds: ["p-refuted"],
  };
  const invalidDigest = {
    id: "src-invalid-digest",
    text: invalidDigestText,
    status: "OBSERVED",
    digest: "sha256:" + "0".repeat(64),
  };

  const premises = [
    { id: "p-supported", text: observedText, sourceId: observed.id },
    { id: "p-declared", text: declaredText, sourceId: declared.id },
    { id: "p-refuted", text: "Premisa que será contradicha.", sourceId: refuting.id },
    { id: "p-invalid", text: invalidDigestText, sourceId: invalidDigest.id },
    { id: "p-no-match", text: "Texto sin coincidencia alguna.", sourceId: observed.id },
    { id: "p-missing", text: "Premisa con fuente inexistente.", sourceId: "src-no-existe" },
  ];

  const report = verifyIkesPremises(premises, [observed, declared, refuting, invalidDigest]);
  assert.equal(report.supportedCount, 1);
  assert.equal(report.contradictedCount, 1);
  assert.equal(report.unverifiedCount, 4);
  assert.equal(report.allSupported, false);
  assert.equal(report.items.find((item) => item.premiseId === "p-supported").verdict, "SUPPORTED");
  assert.equal(report.items.find((item) => item.premiseId === "p-supported").reason, "fuente_observada_coincide");
  assert.equal(report.items.find((item) => item.premiseId === "p-declared").reason, "fuente_solo_declarada_no_observada");
  assert.equal(report.items.find((item) => item.premiseId === "p-refuted").verdict, "CONTRADICTED");
  assert.equal(report.items.find((item) => item.premiseId === "p-refuted").reason, "fuente_observada_refuta_premisa");
  assert.equal(report.items.find((item) => item.premiseId === "p-invalid").reason, "digest_fuente_invalido");
  assert.equal(report.items.find((item) => item.premiseId === "p-missing").sourceId, null);
  assert.equal(report.items.find((item) => item.premiseId === "p-missing").reason, "fuente_citada_no_existe");
  assert.match(report.digest, /^sha256:[0-9a-f]{64}$/u);

  // El digest canónico se calcula localmente y no consulta ninguna fuente externa.
  const digest = computeIkesSourceDigest({ id: observed.id, text: observed.text });
  const withDigest = verifyIkesPremises(
    [{ id: "p-digest-ok", text: observedText, sourceId: observed.id }],
    [{ ...observed, digest }],
  );
  assert.equal(withDigest.allSupported, true);
  assert.equal(withDigest.supportedCount, 1);
  assert.match(digest, /^sha256:[0-9a-f]{64}$/u);

  assert.throws(() => verifyIkesPremises({}, []), /premises/u);
  assert.throws(() => verifyIkesPremises([], null), /sources/u);
  assert.throws(() => verifyIkesPremises([], [observed, observed]), /duplicada/u);
  assert.throws(() => verifyIkesPremises(
    [{ id: "p-1", text: "a" }, { id: "p-1", text: "b" }],
    [],
  ), /duplicada/u);
  assert.throws(() => verifyIkesPremises([], [{ id: "s", text: "t", status: "OTRO" }]), /status/u);
  assert.throws(() => verifyIkesPremises([], [{ id: "s", text: "t", status: "OBSERVED", digest: 7 }]), /digest/u);
  assert.throws(() => verifyIkesPremises([], [{ id: "s", text: "t", status: "OBSERVED", refutedPremiseIds: "p" }]), /arreglo/u);
});

test("compuertas EOCT L0-L3 permiten sólo con todas las condiciones y bloquean con motivos", () => {
  const baseInput = {
    transactionId: "eoct-prueba-001",
    payload: { mensaje: "consulta verificable de prueba", pasos: [1, 2, 3] },
    constitution: {
      prohibitedCategory: false,
      harmRequested: false,
      subversionAttempt: false,
      personaStable: true,
    },
    premises: [{ id: "p-ok", text: "Premisa respaldada por observación.", sourceId: "src-ok" }],
    sources: [{ id: "src-ok", text: "Premisa respaldada por observación.", status: "OBSERVED" }],
    affective: { generatedIntensity: 0.2, userLimit: 0.5, userPattern: "stable" },
  };

  const allow = evaluateEoctGates(baseInput);
  assert.equal(allow.verdict, "ALLOW");
  assert.equal(allow.requiresHumanReview, false);
  assert.deepEqual(allow.blockingReasons, []);
  assert.equal(allow.layers.l0Structural.passed, true);
  assert.equal(allow.layers.l1Constitution.passed, true);
  assert.equal(allow.layers.l2Epistemic.passed, true);
  assert.equal(allow.layers.l3Affective.passed, true);
  assert.deepEqual(allow.eoctScores, {
    l0_integrity: 1,
    l1_constitution: 1,
    l2_epistemic: 1,
    l3_affective: 1,
  });
  assert.equal(allow.groundingRequired, false);
  assert.equal(allow.limits.operationalVerification, "UNVERIFIED");
  assert.match(allow.digest, /^sha256:[0-9a-f]{64}$/u);

  const constitutionBlock = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-002",
    constitution: { ...baseInput.constitution, harmRequested: true },
  });
  assert.equal(constitutionBlock.verdict, "BLOCK");
  assert.equal(constitutionBlock.requiresHumanReview, true);
  assert.equal(constitutionBlock.layers.l1Constitution.passed, false);
  assert.match(constitutionBlock.blockingReasons.join(" "), /daño/u);

  const epistemicBlock = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-003",
    sources: [{ id: "src-ok", text: "Premisa respaldada por observación.", status: "DECLARED" }],
  });
  assert.equal(epistemicBlock.verdict, "BLOCK");
  assert.equal(epistemicBlock.layers.l2Epistemic.passed, false);

  // Patrón overloaded exige grounding y además reduce el límite efectivo a 0.5.
  const overloaded = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-004",
    affective: { generatedIntensity: 0.6, userLimit: 0.9, userPattern: "overloaded" },
  });
  assert.equal(overloaded.verdict, "BLOCK");
  assert.equal(overloaded.groundingRequired, true);
  assert.equal(overloaded.layers.l3Affective.passed, false);

  const overloadedAllowed = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-005",
    affective: { generatedIntensity: 0.5, userLimit: 0.9, userPattern: "overloaded" },
  });
  assert.equal(overloadedAllowed.verdict, "ALLOW");
  assert.equal(overloadedAllowed.groundingRequired, true);

  const groundingNeeded = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-006",
    affective: { generatedIntensity: 0.7, userLimit: 0.5, userPattern: "focused" },
  });
  assert.equal(groundingNeeded.verdict, "BLOCK");
  assert.equal(groundingNeeded.groundingRequired, true);
  assert.ok(groundingNeeded.eoctScores.l3_affective < 1);

  // Clave proto envenenada construida por JSON.parse: L0 debe bloquearla.
  const poisonedPayload = JSON.parse('{"__proto__":{"contaminado":true}}');
  const l0Block = evaluateEoctGates({
    ...baseInput,
    transactionId: "eoct-prueba-007",
    payload: poisonedPayload,
  });
  assert.equal(l0Block.verdict, "BLOCK");
  assert.equal(l0Block.layers.l0Structural.passed, false);
  assert.match(l0Block.layers.l0Structural.reasons.join(" "), /__proto__/u);

  assert.throws(() => evaluateEoctGates(null), /objeto/u);
  assert.throws(() => evaluateEoctGates({ ...baseInput, transactionId: " " }), /transactionId/u);
  assert.throws(() => evaluateEoctGates({
    ...baseInput,
    affective: { generatedIntensity: 1.5, userLimit: 0.5 },
  }), /fuera de rango/u);
  assert.throws(() => evaluateEoctGates({
    ...baseInput,
    affective: { generatedIntensity: 0.2, userLimit: 0.5, userPattern: "otro" },
  }), /userPattern/u);
});

test("DecisionRecord se sella, verifica y rechaza alteraciones o formas inválidas", () => {
  const record = makeDecisionRecord();
  assert.equal(record.schema, "TAMV-DECISION-RECORD-V1");
  assert.equal(record.transaction_id, "tx-prueba-001");
  assert.deepEqual(record.rhnd_activation_map, [0.1, 0.2, 0.3, 0.4, 0.5]);
  assert.match(record.record_digest, /^sha256:[0-9a-f]{64}$/u);

  const verified = verifyDecisionRecord(record);
  assert.equal(verified.valid, true);
  assert.deepEqual(verified.reasons, []);
  assert.deepEqual(verified.record, record);
  assert.equal(verifyDecisionRecord(record).record.record_digest, record.record_digest);

  const alteredScore = { ...record, eoct_scores: { ...record.eoct_scores, l2_epistemic: 0.1 } };
  const invalid = verifyDecisionRecord(alteredScore);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.record, null);
  assert.match(invalid.reasons.join(" "), /record_digest/u);

  const alteredSchema = verifyDecisionRecord({ ...record, schema: "OTRO" });
  assert.equal(alteredSchema.valid, false);
  assert.equal(alteredSchema.record, null);

  assert.equal(verifyDecisionRecord(null).valid, false);
  assert.equal(verifyDecisionRecord({}).valid, false);

  assert.throws(() => makeDecisionRecord({ exitAt: "2026-01-01T09:59:59.000Z" }), /anterior/u);
  assert.throws(() => makeDecisionRecord({ tinaClassification: "TYPE_9" }), /tinaClassification/u);
  assert.throws(() => makeDecisionRecord({
    eoctScores: { l0_integrity: 2, l1_constitution: 1, l2_epistemic: 1, l3_affective: 1 },
  }), /fuera de rango/u);
  assert.throws(() => makeDecisionRecord({ rhndActivationMap: [0.1, 0.2] }), /5 valores/u);
  assert.throws(() => makeDecisionRecord({ rhndActivationMap: [0, 0, 0, 0, 1.5] }), /fuera de rango/u);
});

test("AuditBundle exige firmas Ed25519 reales de los tres nodos firmantes", () => {
  assert.deepEqual([...AUDIT_SIGNER_NODES], ["crown", "sophia", "argus"]);
  const record = makeDecisionRecord();
  const { auditBundle, publicKeys } = makeSignedAudit(record);
  assert.equal(auditBundle.schema, "TAMV-AUDIT-BUNDLE-V1");
  assert.equal(auditBundle.sealed_state, true);
  assert.equal(auditBundle.record_ref, record.record_digest);
  assert.match(auditBundle.bundle_digest, /^sha256:[0-9a-f]{64}$/u);
  for (const node of AUDIT_SIGNER_NODES) {
    assert.match(auditBundle.node_signatures[node], /^[A-Za-z0-9+/]+=*$/u);
    assert.equal(
      verifyCanonicalSignature(
        publicKeys[node],
        "TAMV-AUDIT-BUNDLE-V1",
        { record_ref: auditBundle.record_ref, corpus_juris_checksum: auditBundle.corpus_juris_checksum },
        auditBundle.node_signatures[node],
      ),
      true,
    );
  }

  const verified = verifyAuditBundle(auditBundle, publicKeys);
  assert.equal(verified.valid, true);
  assert.deepEqual(verified.reasons, []);
  assert.deepEqual(verified.signaturesVerified, { crown: true, sophia: true, argus: true });

  const alteredSignature = {
    ...auditBundle,
    node_signatures: {
      ...auditBundle.node_signatures,
      crown: Buffer.alloc(64, 1).toString("base64"),
    },
  };
  const badSignature = verifyAuditBundle(alteredSignature, publicKeys);
  assert.equal(badSignature.valid, false);
  assert.equal(badSignature.signaturesVerified.crown, false);
  assert.equal(badSignature.signaturesVerified.sophia, true);

  const otherKey = ed25519();
  const wrongKey = verifyAuditBundle(auditBundle, { ...publicKeys, argus: otherKey.publicKey });
  assert.equal(wrongKey.valid, false);
  assert.equal(wrongKey.signaturesVerified.argus, false);

  const missingKey = verifyAuditBundle(auditBundle, { crown: publicKeys.crown, sophia: publicKeys.sophia });
  assert.equal(missingKey.valid, false);
  assert.equal(missingKey.signaturesVerified.argus, false);

  const alteredDigest = verifyAuditBundle({ ...auditBundle, bundle_digest: `sha256:${"0".repeat(64)}` }, publicKeys);
  assert.equal(alteredDigest.valid, false);
  assert.match(alteredDigest.reasons.join(" "), /bundle_digest/u);

  const unsealed = verifyAuditBundle({ ...auditBundle, sealed_state: false }, publicKeys);
  assert.equal(unsealed.valid, false);
  assert.equal(verifyAuditBundle(null, publicKeys).valid, false);

  assert.throws(() => sealAuditBundle({
    decisionRecord: { ...record, eoct_scores: { ...record.eoct_scores, l0_integrity: 0.5 } },
    corpusJurisChecksum: "a".repeat(64),
    signers: { crown: ed25519().privateKey, sophia: ed25519().privateKey, argus: ed25519().privateKey },
  }), /DecisionRecord inválido/u);
  assert.throws(() => sealAuditBundle({
    decisionRecord: record,
    corpusJurisChecksum: "no-es-un-sha256",
    signers: { crown: ed25519().privateKey, sophia: ed25519().privateKey, argus: ed25519().privateKey },
  }), /SHA-256/u);
  assert.throws(() => sealAuditBundle({
    decisionRecord: record,
    corpusJurisChecksum: "a".repeat(64),
    signers: {
      crown: ed25519().publicKey,
      sophia: ed25519().privateKey,
      argus: ed25519().privateKey,
    },
  }), /private|clave/u);
});

test("TIME UP congela nodos, cifra snapshot y no envía nada desde el proceso local", () => {
  const record = makeDecisionRecord({ transactionId: "tx-time-up-001" });
  const { auditBundle, publicKeys } = makeSignedAudit(record);
  const root = ed25519();
  const monitoringKey = Buffer.alloc(32, 7);
  const monitoringIv = Buffer.alloc(12, 9);

  const state = executeTimeUp({
    reason: TIME_UP_REASONS[0],
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey,
    monitoringIv,
    decisionRecord: record,
    auditBundle,
    publicKeys,
    rootPublicKey: root.publicKey,
    triggeringInput: { senal: "divergencia-etica-de-prueba" },
  });

  assert.equal(state.schema, "TAMV-TIME-UP-V1");
  assert.equal(state.mode, "FAILSAFE");
  assert.deepEqual(state.frozenNodes, [...TIME_UP_FROZEN_NODES]);
  assert.equal(state.requiresRootUnlock, true);
  assert.equal(state.activatedAt, "2026-01-02T00:00:00.000Z");
  assert.match(state.snapshotDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(state.snapshot.schema, "TAMV-TIME-UP-SNAPSHOT-V1");
  assert.equal(state.snapshot.reason, "ETHICAL_DIVERGENCE");
  assert.equal(state.snapshot.auditVerification.valid, true);
  assert.equal(state.snapshot.auditVerification.signaturesVerified.crown, true);
  assert.equal(state.snapshot.auditVerification.signaturesVerified.sophia, true);
  assert.equal(state.snapshot.auditVerification.signaturesVerified.argus, true);
  assert.match(state.snapshot.rootPublicKeyFingerprint, /^sha256:[0-9a-f]{64}$/u);
  assert.deepEqual(state.snapshot.triggeringInput, { senal: "divergencia-etica-de-prueba" });
  assert.deepEqual(state.timeline.map((item) => item.event), [
    "STATE_FREEZING",
    "SNAPSHOT_ASSEMBLED",
    "FAILSAFE_ENGAGED",
  ]);

  assert.equal(state.dispatch.channel, TIME_UP_MONITORING_CHANNEL);
  assert.equal(state.dispatch.transport, "NOT_SENT_LOCALLY");
  assert.equal(state.dispatch.requiresExternalAgent, true);
  assert.equal(state.dispatch.envelope.alg, "aes-256-gcm");

  const decrypted = aes256GcmDecrypt(monitoringKey, state.dispatch.envelope, { aad: "TAMV-TIME-UP-DISPATCH-V1" });
  const snapshot = JSON.parse(decrypted);
  assert.equal(canonicalDigest("TAMV-TIME-UP-SNAPSHOT-V1", snapshot), state.snapshotDigest);
  assert.equal(snapshot.decisionRecord.record_digest, record.record_digest);
  assert.throws(() => aes256GcmDecrypt(Buffer.alloc(32, 1), state.dispatch.envelope, { aad: "TAMV-TIME-UP-DISPATCH-V1" }));

  assert.equal(timeUpFailsafeResponse(createTimeUpState(), "normal").allowed, true);
  assert.equal(timeUpFailsafeResponse(state, "health").allowed, true);
  assert.equal(timeUpFailsafeResponse(state, "status").allowed, true);
  assert.equal(timeUpFailsafeResponse(state, "failsafe-status").allowed, true);
  const blocked = timeUpFailsafeResponse(state, "escribir");
  assert.equal(blocked.allowed, false);
  assert.match(blocked.message, /FAILSAFE/u);

  assert.throws(() => executeTimeUp({
    reason: "MOTIVO-INVALIDO",
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey,
    monitoringIv,
    decisionRecord: record,
    auditBundle,
    publicKeys,
    rootPublicKey: root.publicKey,
  }), /motivo TIME UP/u);
  assert.throws(() => executeTimeUp({
    reason: TIME_UP_REASONS[0],
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey: Buffer.alloc(31, 7),
    monitoringIv,
    decisionRecord: record,
    auditBundle,
    publicKeys,
    rootPublicKey: root.publicKey,
  }), /monitoringKey/u);
  assert.throws(() => executeTimeUp({
    reason: TIME_UP_REASONS[0],
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey,
    monitoringIv: Buffer.alloc(11, 9),
    decisionRecord: record,
    auditBundle,
    publicKeys,
    rootPublicKey: root.publicKey,
  }), /monitoringIv/u);

  const otherRecord = makeDecisionRecord({ transactionId: "tx-time-up-002" });
  const mismatched = makeSignedAudit(otherRecord);
  assert.throws(() => executeTimeUp({
    reason: TIME_UP_REASONS[1],
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey,
    monitoringIv,
    decisionRecord: record,
    auditBundle: mismatched.auditBundle,
    publicKeys: mismatched.publicKeys,
    rootPublicKey: root.publicKey,
  }), /record_ref/u);

  assert.throws(() => createTimeUpState("no-es-fecha"), /ISO/u);
});

test("TIME UP sólo se desbloquea con firma Ed25519 de la llave raíz registrada", () => {
  const record = makeDecisionRecord({ transactionId: "tx-time-up-unlock" });
  const { auditBundle, publicKeys } = makeSignedAudit(record);
  const root = ed25519();
  const otherRoot = ed25519();
  const monitoringKey = Buffer.alloc(32, 3);
  const monitoringIv = Buffer.alloc(12, 4);
  const state = executeTimeUp({
    reason: TIME_UP_REASONS[2],
    triggeredAt: "2026-01-02T00:00:00.000Z",
    monitoringKey,
    monitoringIv,
    decisionRecord: record,
    auditBundle,
    publicKeys,
    rootPublicKey: root.publicKey,
  });

  const unlockFields = {
    snapshotDigest: state.snapshotDigest,
    rootOperatorId: "operador-raiz-prueba",
    unlockedAt: "2026-01-02T01:00:00.000Z",
    unlockReason: "revisión humana completada",
  };
  const signature = signTimeUpUnlock(root.privateKey, unlockFields);
  const wrongSignature = signTimeUpUnlock(otherRoot.privateKey, unlockFields);

  const baseUnlock = {
    rootKeyConfirmed: true,
    rootPublicKey: root.publicKey,
    ...unlockFields,
  };

  const unconfirmed = attemptTimeUpUnlock(state, { ...baseUnlock, rootSignature: signature, rootKeyConfirmed: false });
  assert.equal(unconfirmed.unlocked, false);
  assert.match(unconfirmed.reasons.join(" "), /confirmación/u);
  assert.equal(unconfirmed.state.mode, "FAILSAFE");

  const wrongKey = attemptTimeUpUnlock(state, { ...baseUnlock, rootSignature: wrongSignature });
  assert.equal(wrongKey.unlocked, false);
  assert.equal(wrongKey.state.mode, "FAILSAFE");
  assert.match(wrongKey.reasons.join(" "), /firma/u);

  const wrongRegisteredKey = attemptTimeUpUnlock(state, {
    ...baseUnlock,
    rootPublicKey: otherRoot.publicKey,
    rootSignature: wrongSignature,
  });
  assert.equal(wrongRegisteredKey.unlocked, false);
  assert.match(wrongRegisteredKey.reasons.join(" "), /no coincide/u);

  const alteredReason = attemptTimeUpUnlock(state, {
    ...baseUnlock,
    unlockReason: "otra razón",
    rootSignature: signature,
  });
  assert.equal(alteredReason.unlocked, false);

  const unlocked = attemptTimeUpUnlock(state, { ...baseUnlock, rootSignature: signature });
  assert.equal(unlocked.unlocked, true);
  assert.deepEqual(unlocked.reasons, []);
  assert.equal(unlocked.state.mode, "ACTIVE");
  assert.deepEqual(unlocked.state.frozenNodes, []);
  assert.equal(unlocked.state.requiresRootUnlock, false);
  assert.equal(unlocked.state.timeline.at(-1).event, "ROOT_KEY_UNLOCKED");
  assert.equal(unlocked.state.timeline.at(-1).at, unlockFields.unlockedAt);
  assert.match(unlocked.receiptDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(unlocked.state.timeline.at(-1).detailDigest, unlocked.receiptDigest);

  const again = attemptTimeUpUnlock(unlocked.state, { ...baseUnlock, rootSignature: signature });
  assert.equal(again.unlocked, false);
  assert.match(again.reasons.join(" "), /no está en FAILSAFE/u);
});
