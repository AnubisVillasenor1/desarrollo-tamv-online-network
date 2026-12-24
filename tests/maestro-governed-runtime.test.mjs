import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  MAESTRO_ENFORCEMENTS,
  MAESTRO_RUNTIME_VERSION,
  MAESTRO_SCHEMA,
  MAESTRO_SKILL_RESULT_SCHEMA,
  MaestroCatalogError,
  canonicalJson,
  compileMaestroContract,
  getMaestroItem,
  isSha256Digest,
  parseMaestroCatalog,
  safeCanonicalize,
  secretFinding,
  sha256Digest,
} from "../lib/maestro/catalog.ts";
import {
  MAESTRO_THREAT_CONTROLS,
  buildMaestroCase,
  createMaestroBookPi,
  createMaestroRuntimeState,
  evaluateMaestroControl,
  maestroRequestHash,
  runMaestroVerification,
} from "../lib/maestro/runtime.ts";

const NOW = "2026-12-23T12:00:00.000Z";
const catalogPath = "config/maestro/controls.v1.json";
const evidencePath = "data/maestro/control-evidence.v1.json";
const rawCatalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const catalog = parseMaestroCatalog(rawCatalog);

function firstItem(enforcement) {
  const control = catalog.controls.find((candidate) => candidate.enforcement === enforcement);
  assert.ok(control, `missing enforcement ${enforcement}`);
  return { control, item: control.items[0] };
}

function runItem(itemId, mode, options = {}) {
  const fixture = buildMaestroCase(catalog, itemId, mode, { now: NOW, ...options.fixtureOptions });
  const state = createMaestroRuntimeState();
  fixture.seedState?.(state);
  options.mutate?.(fixture.input, fixture);
  const result = evaluateMaestroControl(catalog, options.rawInput ?? fixture.input, {
    now: options.now ?? NOW,
    state,
    trust: options.trust ?? fixture.trust,
    budget: options.budget,
    signal: options.signal ?? fixture.signal,
    circuitBreaker: options.circuitBreaker ?? fixture.circuitBreaker,
  });
  return { fixture, state, result };
}

function assertDenied(result, code) {
  assert.equal(result.status, "denied");
  assert.equal(result.errorCode, code);
  assert.equal(result.grantsAuthority, false);
  assert.equal(result.operationalVerification, "UNVERIFIED");
  assert.equal(result.localVerification, "AUTOMATED_TESTED");
  assert.ok(isSha256Digest(result.resultHash));
}

test("el catálogo reproduce íntegras las 540 mejoras del Manual Maestro sin inventar equivalencias", () => {
  assert.equal(catalog.schema, MAESTRO_SCHEMA);
  assert.equal(catalog.controls.length, 180);
  assert.equal(catalog.domains.length, 18);
  assert.deepEqual(catalog.counts, { domains: 18, controls: 180, improvements: 540 });
  assert.equal(catalog.evidenceContract.grantsAuthority, false);
  assert.equal(catalog.evidenceContract.operationalVerification, "UNVERIFIED");

  const ids = [];
  const themes = new Set();
  const usedEnforcements = new Set();
  const priorities = new Set();
  for (const control of catalog.controls) {
    themes.add(control.theme);
    usedEnforcements.add(control.enforcement);
    for (const item of control.items) {
      ids.push(item.id);
      priorities.add(item.priority);
      assert.equal(item.priority, item.priority.toUpperCase());
      assert.ok(item.statement.length > 10 && item.criterion.length > 10);
    }
  }
  assert.equal(new Set(ids).size, 540);
  assert.equal(themes.size, 180);
  assert.deepEqual([...usedEnforcements].sort(), [...MAESTRO_ENFORCEMENTS].sort());
  assert.deepEqual([...priorities].sort(), ["P0", "P1", "P2"]);
  assert.equal(ids[0], "IT-SK-001");
  assert.equal(ids[539], "IT-SK-540");
  for (const code of ["D01", "D18"]) {
    const domain = catalog.domains.find((candidate) => candidate.code === code);
    assert.equal(domain.controls, 10);
    assert.match(domain.federation, /^F[1-7]$/u);
  }

  const first = getMaestroItem(catalog, "IT-SK-001");
  assert.equal(
    first.item.statement,
    "Especificar entradas, salidas, responsable, permisos y condición de rechazo para política de mínimo privilegio",
  );
  assert.equal(first.item.criterion, "Contrato revisado y política de rechazo documentada.");
  const last = getMaestroItem(catalog, "IT-SK-540");
  assert.equal(last.item.criterion, "Evento consultable con correlación y sin secretos.");
  assert.equal(last.control.theme, "postmortems sin culpabilización");
  // La prioridad del manual no se confunde con la capa del control.
  const layerMix = catalog.controls.flatMap((control) =>
    control.items.filter((item) => item.priority !== item.layer).map((item) => item.id),
  );
  assert.ok(layerMix.length > 0);
});

test("el parser del catálogo falla cerrado ante alteraciones de esquema, conteos, capas y duplicados", () => {
  const clone = () => JSON.parse(JSON.stringify(rawCatalog));
  const broken = [
    (c) => { c.schema = "otro"; },
    (c) => { c.counts.improvements = 539; },
    (c) => { c.controls.pop(); },
    (c) => { c.controls[1].controlId = c.controls[0].controlId; },
    (c) => { c.controls[0].enforcement = "wildcard"; },
    (c) => { c.controls[0].items[0].layer = "P2"; },
    (c) => { c.controls[0].items[1].id = c.controls[0].items[0].id; },
    (c) => { c.controls[0].capability = "maestro:d99:ajeno"; },
    (c) => { c.evidenceContract.grantsAuthority = true; },
    (c) => { c.domains[0].federation = "F9"; },
  ];
  for (const mutate of broken) {
    const candidate = clone();
    mutate(candidate);
    assert.throws(() => parseMaestroCatalog(candidate), MaestroCatalogError);
  }
  assert.throws(() => getMaestroItem(catalog, "IT-SK-999"), /no registrada/u);
  assert.throws(() => getMaestroItem(catalog, "IT-SK-1"), MaestroCatalogError);
  assert.throws(() => compileMaestroContract(catalog, "NO-PERTENECE"), MaestroCatalogError);
});

test("cada perfil de cumplimiento ejerce su propia prueba positiva, negativa y de fallo inducido", () => {
  const expectedNegative = {
    capability: "MAESTRO_LEAST_PRIVILEGE_VIOLATION",
    manifest: "MAESTRO_MANIFEST_INVALID",
    integrity: "MAESTRO_DIGEST_MISMATCH",
    signature: "MAESTRO_SIGNATURE_INVALID",
    secret_boundary: "MAESTRO_SECRET_DETECTED",
    budget: "MAESTRO_BUDGET_EXCEEDED",
    isolation: "MAESTRO_BOUNDARY_VIOLATION",
    determinism: "MAESTRO_PLAN_DIGEST_MISMATCH",
    resilience: "MAESTRO_CIRCUIT_OPEN",
    evidence: "MAESTRO_EVIDENCE_DIGEST_MISMATCH",
  };
  const expectedInjection = {
    capability: "MAESTRO_CROWN_REJECT",
    manifest: "MAESTRO_HOSTILE_JSON",
    integrity: "MAESTRO_FORGED_VERIFIED",
    signature: "MAESTRO_SIGNATURE_MALFORMED",
    secret_boundary: "MAESTRO_SECRET_DETECTED",
    budget: "MAESTRO_BUDGET_EXCEEDED",
    isolation: "MAESTRO_ISOLATION_INVALID",
    determinism: "MAESTRO_SEQUENCE_OUT_OF_ORDER",
    resilience: "MAESTRO_CIRCUIT_OPEN",
    evidence: "MAESTRO_BOOKPI_TAMPERED",
  };
  for (const enforcement of MAESTRO_ENFORCEMENTS) {
    const { item } = firstItem(enforcement);
    const positive = runItem(item.id, "positive");
    assert.ok(["evaluated", "escalated"].includes(positive.result.status), enforcement);
    assert.equal(positive.result.errorCode, null);
    assert.equal(positive.result.grantsAuthority, false);

    const negative = runItem(item.id, "negative");
    assertDenied(negative.result, expectedNegative[enforcement]);

    const injected = runItem(item.id, "failureInjection");
    assertDenied(injected.result, expectedInjection[enforcement]);
  }
});

test("Annex A TamvSkill: manifiesto tipado rechaza versión inválida, campos desconocidos y ausencia", () => {
  const { item } = firstItem("manifest");
  const good = runItem(item.id, "positive");
  assert.equal(good.result.status, "evaluated");

  const badVersion = runItem(item.id, "positive", {
    mutate: (input) => { input.payload.manifest.version = "v1"; },
  });
  assertDenied(badVersion.result, "MAESTRO_MANIFEST_INVALID");

  const unknownField = runItem(item.id, "positive", {
    mutate: (input) => { input.payload.manifest.extra = true; },
  });
  assertDenied(unknownField.result, "MAESTRO_MANIFEST_UNKNOWN_FIELD");

  const missing = runItem(item.id, "positive", {
    mutate: (input) => { delete input.payload.manifest; },
  });
  assertDenied(missing.result, "MAESTRO_MANIFEST_INVALID");
});

test("Annex A SkillResult: unión cerrada, evidencia tipada, auditoría correlacionada y hash vinculante", () => {
  const { result, state } = runItem("IT-SK-001", "positive");
  assert.equal(result.schema, MAESTRO_SKILL_RESULT_SCHEMA);
  assert.equal(result.skillId, "IT-SK-001");
  assert.ok(["evaluated", "denied", "escalated", "unavailable"].includes(result.status));
  assert.equal(typeof result.summary, "string");
  assert.ok(result.summary.length > 0 && result.summary.length < 300);
  assert.ok(Array.isArray(result.evidence) && result.evidence.length >= 1);
  for (const evidence of result.evidence) {
    assert.ok(isSha256Digest(evidence.id));
    assert.equal(typeof evidence.provenance, "string");
    assert.equal(typeof evidence.locator, "string");
    assert.equal(typeof evidence.verifier, "string");
    assert.equal(evidence.date, NOW);
  }
  assert.ok(Array.isArray(result.warnings));
  assert.equal(result.auditEvents.length, 1);
  const audit = result.auditEvents[0];
  assert.equal(audit.correlationId, state.bookPi.list()[0].correlationId);
  assert.ok(isSha256Digest(audit.eventId));
  assert.equal(audit.timestamp, NOW);
  assert.ok(audit.type.startsWith("maestro.p0."));
  assert.equal(audit.decision, "ALLOW");
  assert.equal(result.requiresHumanReview, false);
  assert.equal(result.requiresHumanReview, result.status === "escalated");
  assert.ok(isSha256Digest(result.resultHash));
  assert.equal(result.grantsAuthority, false);
  assert.equal(result.operationalVerification, "UNVERIFIED");
  assert.equal(result.localVerification, "AUTOMATED_TESTED");
  assert.equal(result.errorCode, null);
  assert.equal(result.contractDigest, compileMaestroContract(catalog, "IT-SK-001").contractDigest);
  assert.equal(state.bookPi.verify().ok, true);
  assert.equal(state.bookPi.readAfterWrite(audit.eventId), true);
});

test("Annex A CROWN: mínimo privilegio por defecto, revocación, vigencia y aprobación ligada al hash exacto", () => {
  const noIdentity = runItem("IT-SK-001", "positive", { trust: {} });
  assertDenied(noIdentity.result, "MAESTRO_CROWN_REJECT");

  const actorMismatch = runItem("IT-SK-001", "positive", { trust: { signedActor: "otro-actor" } });
  assertDenied(actorMismatch.result, "MAESTRO_CROWN_REJECT");

  const revoked = runItem("IT-SK-001", "negative");
  assertDenied(revoked.result, "MAESTRO_LEAST_PRIVILEGE_VIOLATION");

  const expired = runItem("IT-SK-001", "positive", {
    mutate: (input) => { input.expiresAt = "2026-12-23T11:59:59.000Z"; },
  });
  assertDenied(expired.result, "MAESTRO_VALIDITY_EXPIRED");

  const staleClock = runItem("IT-SK-001", "positive", { now: "2026-12-23T12:06:00.000Z" });
  assertDenied(staleClock.result, "MAESTRO_VALIDITY_EXPIRED");

  assert.throws(() => runItem("IT-SK-001", "positive", { now: "2026-12-23 12:00" }), MaestroCatalogError);

  // MC-081 es alto riesgo: sin aprobación humana no pasa; con aprobación exacta escala sin conceder autoridad.
  const highRisk = firstItem("isolation").item.id;
  const withoutApproval = runItem(highRisk, "positive", {
    mutate: (input) => { delete input.humanApproval; },
  });
  assertDenied(withoutApproval.result, "MAESTRO_HUMAN_APPROVAL_REQUIRED");

  const futureApproval = runItem(highRisk, "positive", {
    mutate: (input) => { input.humanApproval.approvedAt = "2026-12-23T12:01:00.000Z"; },
  });
  assertDenied(futureApproval.result, "MAESTRO_HUMAN_APPROVAL_REQUIRED");

  const wrongHash = runItem(highRisk, "positive", {
    mutate: (input) => { input.payload.tenant = "tenant-b"; },
  });
  assertDenied(wrongHash.result, "MAESTRO_HUMAN_APPROVAL_REQUIRED");

  const approved = runItem(highRisk, "positive");
  assert.equal(approved.result.status, "escalated");
  assert.equal(approved.result.requiresHumanReview, true);
  assert.equal(approved.result.grantsAuthority, false);
  assert.equal(approved.result.data.approvedByHuman, true);
  assert.equal(approved.result.auditEvents[0].decision, "ESCALATE");

  // El hash de solicitud cambia si cambia la política.
  const fixture = buildMaestroCase(catalog, highRisk, "positive", { now: NOW });
  const { humanApproval: _ignored, ...unsigned } = fixture.input;
  assert.notEqual(
    maestroRequestHash(unsigned),
    maestroRequestHash({ ...unsigned, policyVersion: "1.0.1" }),
  );
});

test("separación propuesta/aprobación y control de cambios: hashes distintos y contrato inmutable por versión", () => {
  const separated = runItem("IT-SK-007", "positive", {
    mutate: (input) => {
      input.payload.approvalHash = input.payload.proposalHash;
      const { humanApproval: approval, ...hashInput } = input;
      input.humanApproval = { ...approval, requestHash: maestroRequestHash(hashInput) };
    },
  });
  assertDenied(separated.result, "MAESTRO_APPROVAL_SEPARATION");

  const contractV1 = compileMaestroContract(catalog, "IT-SK-001");
  const catalogV2 = parseMaestroCatalog({ ...JSON.parse(JSON.stringify(rawCatalog)), version: "1.0.1" });
  const contractV2 = compileMaestroContract(catalogV2, "IT-SK-001");
  assert.notEqual(contractV1.contractDigest, contractV2.contractDigest);
  assert.equal(contractV1.contractDigest, compileMaestroContract(catalog, "IT-SK-001").contractDigest);
});

test("T02 puerta de secretos: bloquea sin eco y la evidencia BookPI no filtra el valor detectado", () => {
  const { item } = firstItem("secret_boundary");
  const syntheticSecrets = [
    "hf_" + "abcdefghijklmnopqrstuvwxyz123456",
    "ghp_" + "abcdefghijklmnopqrstuvwxyz123456",
    "sk-" + "abcdefghijklmnopqrstuvwxyz1234",
    "AKIA" + "ABCDEFGHIJKLMNOP",
    "-----BEGIN " + "PRIVATE KEY-----",
    "Bearer " + "abcdefghijklmnopqrstuvwx1234",
    "password=" + "supersecreto12345",
  ];
  for (const secret of syntheticSecrets) {
    assert.equal(secretFinding({ text: `valor ${secret} final` }), "MAESTRO_SECRET_DETECTED");
    const { result, state } = runItem(item.id, "positive", {
      mutate: (input) => { input.payload.text = `salida con ${secret}`; },
    });
    assertDenied(result, "MAESTRO_SECRET_DETECTED");
    assert.equal(JSON.stringify(result).includes(secret), false);
    assert.equal(state.bookPi.exportRedacted().includes(secret), false);
    assert.equal(state.bookPi.verify().ok, true);
    assert.equal(state.bookPi.list()[0].decision, "DENY");
  }
  assert.equal(secretFinding({ text: "texto público sin credenciales" }), null);

  // Evidencia con secreto inyectado invalida la cadena.
  const secretLedger = createMaestroBookPi();
  secretLedger.append({
    correlationId: "corr-secret",
    itemId: "IT-SK-001",
    controlId: "MC-001",
    decision: "ALLOW",
    errorCode: null,
    type: "token=hf_abcdefghijklmnopqrstuvwxyz123456",
    timestamp: NOW,
    version: MAESTRO_RUNTIME_VERSION,
    resultHash: sha256Digest("x"),
    metrics: { ok: 1 },
  });
  assert.equal(secretLedger.verify().ok, false);
  assert.equal(secretLedger.verify().reason, "secret:0");

  const tampered = createMaestroBookPi();
  tampered.append({
    correlationId: "corr-1",
    itemId: "IT-SK-001",
    controlId: "MC-001",
    decision: "ALLOW",
    errorCode: null,
    type: "test",
    timestamp: NOW,
    version: MAESTRO_RUNTIME_VERSION,
    resultHash: sha256Digest("x"),
    metrics: { ok: 1 },
  });
  assert.equal(tampered.verify().ok, true);
  tampered.injectTamperForTest();
  assert.equal(tampered.verify().ok, false);
  assert.match(tampered.verify().reason, /^event_(id|hash):0$/u);
});

test("T03 JSON hostil: getters, toJSON, funciones, símbolos, ciclos y tamaños se rechazan sin invocar código", () => {
  let invoked = false;
  const hostileToJson = { safe: true, toJSON: () => { invoked = true; return "x"; } };
  assert.throws(() => safeCanonicalize(hostileToJson), (error) => error instanceof MaestroCatalogError && error.code === "MAESTRO_HOSTILE_JSON");
  assert.equal(invoked, false);

  let getterCalled = false;
  const hostileGetter = {};
  Object.defineProperty(hostileGetter, "value", { enumerable: true, get: () => { getterCalled = true; return "x"; } });
  assert.throws(() => safeCanonicalize(hostileGetter), (error) => error instanceof MaestroCatalogError && error.code === "MAESTRO_HOSTILE_JSON");
  assert.equal(getterCalled, false);

  assert.throws(() => safeCanonicalize({ fn: () => 1 }), (error) => error.code === "MAESTRO_HOSTILE_JSON");
  assert.throws(() => safeCanonicalize({ [Symbol("k")]: 1 }), (error) => error.code === "MAESTRO_CANONICAL_INVALID");
  assert.throws(() => safeCanonicalize({ big: 1n }), MaestroCatalogError);
  const circular = {};
  circular.self = circular;
  assert.throws(() => safeCanonicalize(circular), MaestroCatalogError);
  assert.throws(() => safeCanonicalize({ list: Array.from({ length: 129 }, (_, i) => i) }), MaestroCatalogError);
  let deep = {};
  let cursor = deep;
  for (let i = 0; i < 12; i += 1) { cursor.next = {}; cursor = cursor.next; }
  assert.throws(() => safeCanonicalize(deep), MaestroCatalogError);

  const hostileEvaluation = runItem("IT-SK-001", "positive", {
    mutate: (input) => { input.payload = hostileToJson; },
  });
  assertDenied(hostileEvaluation.result, "MAESTRO_HOSTILE_JSON");
  assert.equal(invoked, false);
  assert.equal(JSON.stringify(hostileEvaluation.result).includes("toJSON"), false);
});

test("T04 cancelación cooperativa y T05 verified falsificado", () => {
  const controller = new AbortController();
  controller.abort();
  const cancelled = runItem("IT-SK-001", "positive", { signal: controller.signal });
  assertDenied(cancelled.result, "MAESTRO_CANCELLED");
  assert.equal(cancelled.state.calls, 0);
  assert.equal(cancelled.state.bookPi.list().length, 1);
  assert.equal(cancelled.state.bookPi.list()[0].decision, "DENY");
  assert.equal(cancelled.state.bookPi.list()[0].errorCode, "MAESTRO_CANCELLED");
  assert.equal(cancelled.state.bookPi.verify().ok, true);

  const { item } = firstItem("integrity");
  const good = runItem(item.id, "positive");
  assert.equal(good.result.status, "evaluated");

  const forged = runItem(item.id, "positive", {
    mutate: (input) => { input.payload.sha256 = sha256Digest("contenido falso"); input.payload.verified = true; },
  });
  assertDenied(forged.result, "MAESTRO_FORGED_VERIFIED");
  assert.equal(forged.result.data, null);
});

test("HAAL y Hyper Core Turbo: presupuestos, idempotencia, secuencia monótona, deadline y circuit breaker", () => {
  const { item: budgetItem } = firstItem("budget");
  const budgetOk = runItem(budgetItem.id, "positive", {
    budget: { maxCalls: 1, maxOperations: 8, maxCostUsd: 1 },
  });
  assert.equal(budgetOk.result.status, "evaluated");
  const fixture = buildMaestroCase(catalog, budgetItem.id, "positive", { now: NOW });
  const state = createMaestroRuntimeState();
  const first = evaluateMaestroControl(catalog, fixture.input, { now: NOW, state, trust: fixture.trust });
  assert.equal(first.status, "evaluated");
  const second = evaluateMaestroControl(catalog, fixture.input, { now: NOW, state, trust: fixture.trust });
  assertDenied(second, "MAESTRO_CALL_BUDGET");

  const overBudget = runItem(budgetItem.id, "positive", {
    budget: { maxCalls: 1, maxOperations: 2, maxCostUsd: 1 },
  });
  assertDenied(overBudget.result, "MAESTRO_BUDGET_EXCEEDED");

  const { item: determinismItem } = firstItem("determinism");
  const detFixture = buildMaestroCase(catalog, determinismItem.id, "positive", { now: NOW });
  const detState = createMaestroRuntimeState();
  const replayBudget = { maxCalls: 10, maxOperations: 100, maxCostUsd: 1 };
  const detFirst = evaluateMaestroControl(catalog, detFixture.input, { now: NOW, state: detState, trust: detFixture.trust, budget: replayBudget });
  assert.equal(detFirst.status, "evaluated");
  const replay = structuredClone(detFixture.input);
  replay.payload.sequence = 2;
  const duplicate = evaluateMaestroControl(catalog, replay, { now: NOW, state: detState, trust: detFixture.trust, budget: replayBudget });
  assert.equal(duplicate.status, "evaluated");
  assert.equal(duplicate.data.applied, false);
  assert.ok(duplicate.warnings.includes("idempotent-duplicate-no-effect"));

  const conflict = structuredClone(replay);
  conflict.payload.sequence = 3;
  const conflictingPlan = [
    { id: "step-1", op: "validate" },
    { id: "step-2", op: "record" },
    { id: "step-3", op: "distinct" },
  ];
  conflict.payload.plan = conflictingPlan;
  conflict.payload.planHash = sha256Digest(canonicalJson(conflictingPlan));
  const rejectedConflict = evaluateMaestroControl(catalog, conflict, { now: NOW, state: detState, trust: detFixture.trust, budget: replayBudget });
  assertDenied(rejectedConflict, "MAESTRO_IDEMPOTENCY_CONFLICT");

  const outOfOrder = structuredClone(detFixture.input);
  outOfOrder.payload.sequence = 1;
  const rejectedOrder = evaluateMaestroControl(catalog, outOfOrder, { now: NOW, state: detState, trust: detFixture.trust, budget: replayBudget });
  assertDenied(rejectedOrder, "MAESTRO_SEQUENCE_OUT_OF_ORDER");

  const { item: resilienceItem } = firstItem("resilience");
  const openCircuit = runItem(resilienceItem.id, "positive", { circuitBreaker: { state: "open" } });
  assertDenied(openCircuit.result, "MAESTRO_CIRCUIT_OPEN");

  const tooManyRetries = runItem(resilienceItem.id, "positive", {
    mutate: (input) => { input.payload.retryBudget = 9; },
  });
  assertDenied(tooManyRetries.result, "MAESTRO_RETRY_BUDGET_EXCEEDED");

  const tooLongDeadline = runItem(resilienceItem.id, "positive", {
    mutate: (input) => { input.payload.deadlineMs = 999_999; },
  });
  assertDenied(tooLongDeadline.result, "MAESTRO_RETRY_BUDGET_EXCEEDED");
});

test("bookpi append-only, read-after-write, exportación saneada y detección de alteración", () => {
  const ledger = createMaestroBookPi();
  assert.equal(ledger.verify().ok, true);
  assert.equal(ledger.head(), null);
  const append = (correlationId, type) => ledger.append({
    correlationId,
    itemId: "IT-SK-001",
    controlId: "MC-001",
    decision: "ALLOW",
    errorCode: null,
    type,
    timestamp: NOW,
    version: MAESTRO_RUNTIME_VERSION,
    resultHash: sha256Digest(correlationId),
    metrics: { calls: 1 },
  });
  const first = append("corr-1", "maestro.init");
  const second = append("corr-2", "maestro.evaluated");
  assert.equal(second.prevEventHash, first.eventHash);
  assert.notEqual(first.eventId, first.eventHash);
  assert.equal(ledger.verify().ok, true);
  assert.equal(ledger.verify().count, 2);
  assert.equal(ledger.readAfterWrite(first.eventId), true);
  assert.equal(ledger.readAfterWrite(sha256Digest("inexistente")), false);
  const exported = ledger.exportRedacted();
  assert.equal(exported.includes("payload"), false);
  ledger.injectTamperForTest();
  assert.equal(ledger.verify().ok, false);
});

test("evidencia operativa: correlación obligatoria, huella de fuentes y cadena verificada", () => {
  const { item } = firstItem("evidence");
  const good = runItem(item.id, "positive");
  assert.equal(good.result.status, "evaluated");
  assert.equal(good.state.bookPi.list().length, 1);

  const mismatchedCorrelation = runItem(item.id, "positive", {
    mutate: (input) => { input.payload.correlationId = "corr-ajena"; },
  });
  assertDenied(mismatchedCorrelation.result, "MAESTRO_EVIDENCE_INVALID");
});

test("T01-T15: registro de amenazas completo con controles ejecutables", () => {
  assert.equal(MAESTRO_THREAT_CONTROLS.length, 15);
  assert.deepEqual(
    MAESTRO_THREAT_CONTROLS.map((entry) => entry.id),
    Array.from({ length: 15 }, (_, index) => `T${String(index + 1).padStart(2, "0")}`),
  );
  for (const entry of MAESTRO_THREAT_CONTROLS) {
    assert.ok(entry.threat.length > 3 && entry.control.length > 10);
  }
});

test("verificación exhaustiva: 540 positivas, 540 negativas, 540 fallos inducidos, 540 evidencias y cero fugas", () => {
  const report = runMaestroVerification(catalog, { now: NOW });
  assert.deepEqual(report.counts, {
    improvements: 540,
    controls: 180,
    domains: 18,
    positivePassed: 540,
    negativeRejected: 540,
    failureInjectionRejected: 540,
    evidenceVerified: 540,
    failures: 0,
    secretLeaks: 0,
  });
  assert.deepEqual(report.failuresList, []);
  assert.equal(report.domains.length, 18);
  for (const domain of report.domains) {
    assert.equal(domain.improvements, 30);
    assert.equal(domain.positivePassed, 30);
    assert.equal(domain.negativeRejected, 30);
    assert.equal(domain.failureInjectionRejected, 30);
    assert.equal(domain.evidenceVerified, 30);
  }
  const enforcementSum = Object.values(report.byEnforcement).reduce((sum, count) => sum + count, 0);
  assert.equal(enforcementSum, 180);
  assert.equal(Object.keys(report.byEnforcement).length, 10);
  assert.ok(isSha256Digest(report.catalogDigest));

  const again = runMaestroVerification(catalog, { now: NOW });
  assert.equal(again.digest, report.digest);
  assert.equal(report.digest, sha256Digest(canonicalJson({
    schema: report.schema,
    version: report.version,
    catalogSchema: report.catalogSchema,
    catalogVersion: report.catalogVersion,
    catalogDigest: report.catalogDigest,
    executedAt: report.executedAt,
    counts: report.counts,
    byEnforcement: report.byEnforcement,
    domains: report.domains,
    failuresList: report.failuresList,
  })));

  const committed = JSON.parse(readFileSync(evidencePath, "utf8"));
  assert.equal(committed.digest, report.digest);
  assert.deepEqual(committed, JSON.parse(JSON.stringify(report)));
});

test("Annex D: alta, ejecución, incidente sensible y rollback se resuelven con evidencia verificable", () => {
  // Alta: manifiesto válido + capacidad concedida + identidad firmada por el servidor.
  const manifest = firstItem("manifest").item.id;
  const onboarding = runItem(manifest, "positive");
  assert.equal(onboarding.result.status, "evaluated");
  assert.equal(onboarding.state.bookPi.list()[0].type, "maestro.p0.evaluated");

  // Ejecución: cada evaluación deja un evento encadenado con correlación y métricas.
  const execution = runItem("IT-SK-001", "positive");
  assert.equal(execution.state.bookPi.list().length, 1);
  assert.equal(execution.state.bookPi.verify().ok, true);

  // Incidente: salida sensible bloqueada sin eco y decisión DENY preservada.
  const incident = runItem(firstItem("secret_boundary").item.id, "positive", {
    mutate: (input) => { input.payload.text = "resultado sk-abcdefghijklmnopqrstuvwxyz1234"; },
  });
  assertDenied(incident.result, "MAESTRO_SECRET_DETECTED");
  assert.equal(JSON.stringify(incident.result).includes("sk-abcdefghijklmnopqrstuvwxyz1234"), false);
  assert.equal(incident.state.bookPi.list()[0].decision, "DENY");
  assert.equal(incident.state.bookPi.verify().ok, true);

  // Rollback: capacidades revocadas deniegan y el contrato de la versión no muta.
  const rollback = runItem("IT-SK-001", "positive", {
    mutate: (input) => { input.revokedCapabilities = [compileMaestroContract(catalog, "IT-SK-001").capability]; },
  });
  assertDenied(rollback.result, "MAESTRO_CROWN_REJECT");
  assert.equal(rollback.result.contractDigest, compileMaestroContract(catalog, "IT-SK-001").contractDigest);
});

test("T10 confusión de dominios: una capacidad de F2 no autoriza un control de otra federación", () => {
  const foreignCapability = compileMaestroContract(catalog, "IT-SK-001").capability;
  const other = compileMaestroContract(catalog, "IT-SK-031");
  const fixture = buildMaestroCase(catalog, "IT-SK-031", "positive", { now: NOW });
  fixture.input.capabilities = [foreignCapability];
  const state = createMaestroRuntimeState();
  const result = evaluateMaestroControl(catalog, fixture.input, { now: NOW, state, trust: fixture.trust });
  assertDenied(result, "MAESTRO_CROWN_REJECT");
  assert.notEqual(foreignCapability, other.capability);
});

test("T11/T12/T13/T15: sin equivalencia automática, sin éxito verificado externo y sin durabilidad declarada", () => {
  const signature = generateKeyPairSync("ed25519");
  assert.ok(signature.publicKey && signature.privateKey);
  for (const itemId of ["IT-SK-001", "IT-SK-540"]) {
    const result = runItem(itemId, "positive").result;
    assert.equal(result.grantsAuthority, false);
    assert.equal(result.operationalVerification, "UNVERIFIED");
    assert.equal(result.localVerification, "AUTOMATED_TESTED");
    assert.equal(result.crown.version, "TAMV-CROWN-V2-6F");
  }
  const report = runMaestroVerification(catalog, { now: NOW });
  assert.equal(report.schema, "tamv.maestro.verification/v1");
  assert.equal(report.version, MAESTRO_RUNTIME_VERSION);
});
