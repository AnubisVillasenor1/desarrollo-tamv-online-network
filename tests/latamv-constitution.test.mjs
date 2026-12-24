import assert from "node:assert/strict";
import test from "node:test";

import {
  createLatamvTpg,
  evaluateLatamvLegitimacy,
  evaluateLatamvPack,
  formatLatamvLcmHeader,
  LATAMV_CANON_CODE,
  LATAMV_CONTROL_IDS,
  LATAMV_JURISDICTIONAL_PACKS,
  LATAMV_JURISDICTIONS,
  LATAMV_LEGITIMACY_FACTORS,
  LATAMV_LIMITS,
  LATAMV_UNIVERSAL_CONTROLS,
  sanitizeTjgPayload,
} from "../lib/governance/latamv-constitution.ts";

const EVALUATED_AT = "2026-12-24T12:00:00.000Z";
const EXPIRES_AT = "2026-12-24T12:05:00.000Z";

function completeFactors() {
  return Object.fromEntries(
    LATAMV_LEGITIMACY_FACTORS.map((factor) => [
      factor,
      { present: true, evidenceRef: `bookpi:evt:${factor}` },
    ]),
  );
}

function legitimacyInput(overrides = {}) {
  return {
    operationId: "op-latamv-001",
    operationType: "publicar_evidencia",
    factors: completeFactors(),
    evaluatedAt: EVALUATED_AT,
    expiresAt: EXPIRES_AT,
    ...overrides,
  };
}

function completeControls() {
  return Object.fromEntries(
    LATAMV_CONTROL_IDS.map((id) => [id, { passed: true, evidenceRef: `evidence:${id}` }]),
  );
}

function packInput(pack, overrides = {}) {
  return {
    pack,
    controls: completeControls(),
    artifacts: [...LATAMV_JURISDICTIONAL_PACKS[pack].declaredArtifacts],
    ...overrides,
  };
}

test("catálogo constitucional: 8 factores, 8 controles y 5 packs declarados", () => {
  assert.equal(LATAMV_CANON_CODE, "CANON-EOC-TAMV-GOVERNANCE-2026-V1.0");
  assert.equal(LATAMV_LEGITIMACY_FACTORS.length, 8);
  assert.equal(new Set(LATAMV_LEGITIMACY_FACTORS).size, 8);
  assert.deepEqual([...LATAMV_CONTROL_IDS], ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]);
  assert.equal(LATAMV_UNIVERSAL_CONTROLS.length, 8);
  assert.deepEqual([...LATAMV_JURISDICTIONS], ["EU", "US", "CN", "LATAM", "SV"]);
  for (const jurisdiction of LATAMV_JURISDICTIONS) {
    const pack = LATAMV_JURISDICTIONAL_PACKS[jurisdiction];
    assert.equal(pack.id, jurisdiction);
    assert.deepEqual([...pack.requiredControls], [...LATAMV_CONTROL_IDS]);
    assert.ok(pack.declaredArtifacts.length >= 1);
    assert.ok(pack.declaredBasis.length >= 1);
  }
  assert.equal(LATAMV_LIMITS.grantsAuthority, false);
  assert.equal(LATAMV_LIMITS.legalCompliance, "UNVERIFIED");
});

test("legitimidad: ALLOW solo con los 8 factores evidenciados y ventana abierta", () => {
  const verdict = evaluateLatamvLegitimacy(legitimacyInput());
  assert.equal(verdict.verdict, "ALLOW");
  assert.equal(verdict.legitimacy, 1);
  assert.deepEqual(verdict.missingFactors, []);
  assert.equal(verdict.validityWindowOpen, true);
  assert.match(verdict.verdictDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(verdict.limits.grantsAuthority, false);
  assert.equal(verdict.limits.operationalVerification, "UNVERIFIED");

  const again = evaluateLatamvLegitimacy(legitimacyInput());
  assert.equal(again.verdictDigest, verdict.verdictDigest);
});

test("legitimidad: cualquier factor ausente o sin evidencia colapsa el producto a DENY", () => {
  for (const missing of LATAMV_LEGITIMACY_FACTORS) {
    const factors = completeFactors();
    delete factors[missing];
    const verdict = evaluateLatamvLegitimacy(legitimacyInput({ factors }));
    assert.equal(verdict.verdict, "DENY", missing);
    assert.equal(verdict.legitimacy, 0, missing);
    assert.deepEqual(verdict.missingFactors, [missing]);
    assert.match(verdict.reason, /DEFAULT=DENY/u);

    const noRef = completeFactors();
    noRef[missing] = { present: true, evidenceRef: "   " };
    assert.equal(evaluateLatamvLegitimacy(legitimacyInput({ factors: noRef })).verdict, "DENY", missing);
  }
});

test("legitimidad: booleano auto-concedido o propiedad heredada no cuentan como prueba", () => {
  const factors = completeFactors();
  factors.identity = { present: "true", evidenceRef: "bookpi:evt:identity" };
  assert.equal(evaluateLatamvLegitimacy(legitimacyInput({ factors })).verdict, "DENY");

  const withInherited = completeFactors();
  const inherited = Object.create({ governance: withInherited.governance });
  for (const factor of LATAMV_LEGITIMACY_FACTORS) {
    if (factor === "governance") continue;
    inherited[factor] = withInherited[factor];
  }
  const verdict = evaluateLatamvLegitimacy(legitimacyInput({ factors: inherited }));
  assert.equal(verdict.verdict, "DENY");
  assert.deepEqual(verdict.missingFactors, ["governance"]);
});

test("legitimidad: ventana cerrada, fechas inválidas y claves desconocidas", () => {
  const closed = evaluateLatamvLegitimacy(
    legitimacyInput({ expiresAt: "2026-12-24T11:59:59.000Z" }),
  );
  assert.equal(closed.verdict, "DENY");
  assert.equal(closed.validityWindowOpen, false);
  assert.deepEqual(closed.missingFactors, []);

  assert.throws(
    () => evaluateLatamvLegitimacy(legitimacyInput({ evaluatedAt: "no-es-fecha" })),
    /marca ISO inválida/u,
  );
  assert.throws(
    () => evaluateLatamvLegitimacy(legitimacyInput({ expiresAt: undefined })),
    /marca ISO obligatoria/u,
  );
  const extra = completeFactors();
  extra.selfApproval = { present: true, evidenceRef: "trust-me" };
  assert.throws(
    () => evaluateLatamvLegitimacy(legitimacyInput({ factors: extra })),
    /clave desconocida/u,
  );
  assert.throws(() => evaluateLatamvLegitimacy(null), /objeto obligatorio/u);
  assert.throws(
    () => evaluateLatamvLegitimacy(legitimacyInput({ operationId: "" })),
    /cadena no vacía obligatoria/u,
  );
});

test("legitimidad: el digest cambia si cambia la evidencia o el tipo de operación", () => {
  const base = evaluateLatamvLegitimacy(legitimacyInput());
  const changedEvidence = completeFactors();
  changedEvidence.traceability.evidenceRef = "bookpi:evt:traceability:v2";
  const second = evaluateLatamvLegitimacy(legitimacyInput({ factors: changedEvidence }));
  assert.notEqual(base.verdictDigest, second.verdictDigest);

  const changedType = evaluateLatamvLegitimacy(legitimacyInput({ operationType: "otro_tipo" }));
  assert.notEqual(base.verdictDigest, changedType.verdictDigest);
});

test("packs: ALLOW con 8 controles aprobados y artefactos declarados; no certifica cumplimiento", () => {
  for (const pack of LATAMV_JURISDICTIONS) {
    const result = evaluateLatamvPack(packInput(pack));
    assert.equal(result.verdict, "ALLOW", pack);
    assert.deepEqual(result.missingControls, []);
    assert.deepEqual(result.failedControls, []);
    assert.deepEqual(result.missingArtifacts, []);
    assert.equal(result.certifiesCompliance, false);
    assert.equal(result.requiresIndependentAudit, true);
    assert.match(result.evaluationDigest, /^sha256:[0-9a-f]{64}$/u);
    const replay = evaluateLatamvPack(packInput(pack));
    assert.equal(replay.evaluationDigest, result.evaluationDigest);
  }
});

test("packs: control ausente, fallido o evidencia vacía deniegan (fail-closed)", () => {
  const missing = completeControls();
  delete missing.C5;
  const missingResult = evaluateLatamvPack(packInput("LATAM", { controls: missing }));
  assert.equal(missingResult.verdict, "DENY");
  assert.deepEqual(missingResult.missingControls, ["C5"]);

  const failed = completeControls();
  failed.C8 = { passed: false, evidenceRef: "evidence:C8" };
  const failedResult = evaluateLatamvPack(packInput("LATAM", { controls: failed }));
  assert.equal(failedResult.verdict, "DENY");
  assert.deepEqual(failedResult.failedControls, ["C8"]);

  const empty = completeControls();
  empty.C2 = { passed: true, evidenceRef: "  " };
  assert.equal(evaluateLatamvPack(packInput("LATAM", { controls: empty })).verdict, "DENY");

  const wrongType = completeControls();
  wrongType.C1 = { passed: "yes", evidenceRef: "evidence:C1" };
  assert.equal(evaluateLatamvPack(packInput("LATAM", { controls: wrongType })).verdict, "DENY");
});

test("packs: artefactos específicos por jurisdicción y entradas inválidas", () => {
  for (const pack of LATAMV_JURISDICTIONS) {
    const result = evaluateLatamvPack(packInput(pack, { artifacts: [] }));
    assert.equal(result.verdict, "DENY", pack);
    assert.deepEqual(result.missingArtifacts, [...LATAMV_JURISDICTIONAL_PACKS[pack].declaredArtifacts]);
  }

  const cn = evaluateLatamvPack(
    packInput("CN", { artifacts: ["cac-algorithm-registration"] }),
  );
  assert.equal(cn.verdict, "DENY");
  assert.deepEqual(cn.missingArtifacts, ["synthetic-content-watermark"]);

  const controls = completeControls();
  controls.C9 = { passed: true, evidenceRef: "evidence:C9" };
  assert.throws(() => evaluateLatamvPack(packInput("EU", { controls })), /control desconocido/u);
  assert.throws(() => evaluateLatamvPack(packInput("EU", { pack: "UNKNOWN" })), /jurisdicción desconocida/u);
  assert.throws(() => evaluateLatamvPack(packInput("EU", { artifacts: [1] })), /arreglo de cadenas/u);
});

test("TJG: redacta email, CURP, tarjeta y teléfono con tokens sin eco de originales", () => {
  const email = "persona.real@example.org";
  const curp = "CATE830101HDFRRN09";
  const card = "4111 1111 1111 1111";
  const phone = "+52 55 1234 5678";
  const payload = {
    prompt: `Contacta a ${email} o llama al ${phone}; CURP ${curp}; cobrar a ${card}.`,
    nested: [email, { safe: "nota sin datos", count: 3, flag: true, none: null }],
  };
  const frozen = JSON.stringify(payload);

  const result = sanitizeTjgPayload(payload);
  const serialized = JSON.stringify(result);
  assert.equal(result.fullAstRedaction, false);
  assert.equal(result.mode, "pattern-redaction");
  assert.equal(result.legalCompliance, "UNVERIFIED");
  assert.deepEqual(result.counts, { email: 2, curp: 1, card: 1, phone: 1 });
  assert.equal(result.redactions.length, 5);
  for (const original of [email, curp, card, phone]) {
    assert.equal(serialized.includes(original), false, original);
  }
  assert.ok(result.payload.prompt.includes("email_1"));
  assert.ok(result.payload.prompt.includes("phone_1"));
  assert.ok(result.payload.prompt.includes("curp_1"));
  assert.ok(result.payload.prompt.includes("card_1"));
  assert.equal(result.payload.nested[0], "email_2");
  assert.equal(result.payload.nested[1].safe, "nota sin datos");
  assert.equal(result.payload.nested[1].count, 3);
  assert.equal(JSON.stringify(payload), frozen, "no debe mutar la entrada");

  assert.deepEqual(
    sanitizeTjgPayload(payload),
    result,
    "la sanitización debe ser determinista",
  );
});

test("TJG: falla cerrado ante clave con PII, claves peligrosas, tipos no JSON y límites", () => {
  assert.throws(
    () => sanitizeTjgPayload({ "persona.real@example.org": "secreto" }),
    /la clave contiene PII/u,
  );
  assert.throws(() => sanitizeTjgPayload(JSON.parse('{"__proto__":{"x":1}}')), /clave prohibida/u);
  assert.throws(() => sanitizeTjgPayload({ fn: () => 1 }), /tipo no soportado|solo objetos JSON planos/u);
  assert.throws(() => sanitizeTjgPayload({ when: new Date() }), /solo objetos JSON planos/u);
  assert.throws(() => sanitizeTjgPayload({ bad: Number.NaN }), /número no finito/u);
  assert.throws(() => sanitizeTjgPayload({ big: 1n }), /tipo no soportado/u);

  let deep = "fin";
  for (let i = 0; i < 20; i += 1) deep = { level: deep };
  assert.throws(() => sanitizeTjgPayload(deep), /profundidad excedida/u);

  assert.throws(
    () => sanitizeTjgPayload({ largo: "a".repeat(10_001) }),
    /cadena excede el máximo/u,
  );
  try {
    sanitizeTjgPayload({ "persona.real@example.org": "secreto" });
    assert.fail("debió lanzar");
  } catch (error) {
    assert.equal(String(error.message).includes("persona.real@example.org"), false);
  }
});

test("TPG: SHA3-512 determinista con vector fijo y sensible a cualquier campo", () => {
  const baseInput = {
    intent: "emitir recibo de investigacion",
    context: { proyecto: "Nodo Cero", fase: 1 },
    modelId: "isabella-v6",
    authorDid: "did:tamv:node0:isabella",
    timestamp: "2026-12-24T12:00:00.000Z",
  };
  const record = createLatamvTpg(baseInput);
  assert.equal(record.algorithm, "SHA3-512");
  assert.equal(
    record.tpg,
    "sha3-512:e2f4a421456139d501da4c6eb3b27f3d9abe9b8d53c1240e1c1cb06af7c7c8c436f12bb5b4c17ec3daddb71f2bc05a8f8169dfaa5de9dd8796b135b7085e9084",
  );
  assert.equal(record.limits.grantsAuthority, false);

  // El orden de claves del contexto no altera el genoma canónico.
  const reordered = createLatamvTpg({
    ...baseInput,
    context: { fase: 1, proyecto: "Nodo Cero" },
  });
  assert.equal(reordered.tpg, record.tpg);

  const variants = [
    { ...baseInput, intent: "otro intento" },
    { ...baseInput, context: { proyecto: "Nodo Cero", fase: 2 } },
    { ...baseInput, modelId: "isabella-v7" },
    { ...baseInput, authorDid: "did:tamv:node0:otro" },
    { ...baseInput, timestamp: "2026-12-24T12:00:00.001Z" },
  ];
  for (const variant of variants) {
    assert.notEqual(createLatamvTpg(variant).tpg, record.tpg);
  }
});

test("TPG: rechaza DID inválido, timestamp inválido, contexto no canónico o ausente", () => {
  const baseInput = {
    intent: "emitir recibo",
    context: { ok: true },
    modelId: "isabella-v6",
    authorDid: "did:tamv:node0:isabella",
    timestamp: "2026-12-24T12:00:00.000Z",
  };
  assert.throws(() => createLatamvTpg({ ...baseInput, authorDid: "https://example.org/did" }), /did:tamv/u);
  assert.throws(() => createLatamvTpg({ ...baseInput, timestamp: "ayer" }), /marca ISO inválida/u);
  assert.throws(() => createLatamvTpg({ ...baseInput, context: { n: Number.NaN } }), /canónico/u);
  const noContext = { ...baseInput };
  delete noContext.context;
  assert.throws(() => createLatamvTpg(noContext), /context: obligatorio/u);
  assert.throws(() => createLatamvTpg({ ...baseInput, intent: "" }), /cadena no vacía/u);
});

test("LCM: encabezado canónico exacto, límites [0,1] y rechazo de valores inválidos", () => {
  assert.equal(
    formatLatamvLcmHeader({ logic: 0.85, empathy: 0.6, resonance: 0.95 }),
    "[TAMV LCM L=0.85 E=0.60 R=0.95]",
  );
  assert.equal(
    formatLatamvLcmHeader({ logic: 0, empathy: 1, resonance: 0.5 }),
    "[TAMV LCM L=0.00 E=1.00 R=0.50]",
  );
  assert.equal(
    formatLatamvLcmHeader({ logic: 0.855, empathy: 0.994, resonance: 0.001 }),
    "[TAMV LCM L=0.86 E=0.99 R=0.00]",
  );

  assert.throws(() => formatLatamvLcmHeader({ logic: 1.01, empathy: 0.5, resonance: 0.5 }), /\[0,1\]/u);
  assert.throws(() => formatLatamvLcmHeader({ logic: -0.01, empathy: 0.5, resonance: 0.5 }), /\[0,1\]/u);
  assert.throws(() => formatLatamvLcmHeader({ logic: Number.NaN, empathy: 0.5, resonance: 0.5 }), /número finito/u);
  assert.throws(() => formatLatamvLcmHeader({ logic: Number.POSITIVE_INFINITY, empathy: 0.5, resonance: 0.5 }), /número finito/u);
  assert.throws(() => formatLatamvLcmHeader({ logic: 0.5, empathy: 0.5 }), /número finito/u);
  assert.throws(() => formatLatamvLcmHeader(null), /objeto obligatorio/u);
});
