import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";

import {
  DOCUMENTARY_VISUAL_ASSETS,
  DOCUMENTARY_VISUAL_SOURCE_ID,
  VISUAL_LIBRARY_LIMITS,
  findDocumentaryVisualAsset,
  listDocumentaryVisualAssets,
  reconcileVisualCatalog,
} from "../lib/libreria/visual-catalog.ts";
import { videos, plates, graphs, mindMaps } from "../lib/visuals/catalog.ts";
import {
  UTAMV_LIBRARY_LIMITS,
  UTAMV_METHODOLOGY_4L,
  buildUtamvCoursePlan,
  signUtamvMentorReview,
  summarizeUtamvCatalog,
  verifyUtamvMentorReview,
} from "../lib/libreria/utamv-contract.ts";
import {
  UTAMV_CATALOG_STATUS,
  UTAMV_COURSES,
  UTAMV_PROGRAM_STATS,
} from "../lib/utamv/catalog.ts";
import {
  PLAY_AND_GO_DSP,
  PLAY_AND_GO_LIMITS,
  defaultPlayAndGoDspProfile,
  settlePlayAndGoRevenue,
  validatePlayAndGoDsp,
} from "../lib/libreria/play-and-go.ts";
import { ASSET_POLICIES, settleSale } from "../lib/licensing/monetization.ts";
import {
  ARCO_RIGHTS,
  ARCO_SCOPES,
  XCLUSIVE_LEGEND,
  XCLUSIVE_LIMITS,
  XCLUSIVE_PALETTE,
  createArcoRequest,
  defaultXclusiveVisualSpec,
  evaluateArcoRequest,
  openArcoRecord,
  sealArcoRecord,
  signArcoRequest,
  validateXclusiveVisualSpec,
  verifyArcoRequestSignature,
} from "../lib/libreria/xclusive-contract.ts";
function ed25519() {
  return generateKeyPairSync("ed25519");
}

function sha256Hex(character) {
  return `sha256:${character.repeat(64)}`;
}

test("catálogo visual reconcilia 24 activos documentales con el catálogo existente sin fusionarlos", () => {
  assert.equal(DOCUMENTARY_VISUAL_ASSETS.length, 24);
  assert.equal(DOCUMENTARY_VISUAL_SOURCE_ID, "01_CATALOGO_MAESTRO_24_ACTIVOS_VISUALES_Y_MANIFIESTO_PROCEDENCIA.txt");
  assert.equal(new Set(DOCUMENTARY_VISUAL_ASSETS.map((item) => item.code)).size, 24);
  assert.deepEqual(
    DOCUMENTARY_VISUAL_ASSETS.map((item) => item.ord),
    Array.from({ length: 24 }, (_, index) => index + 1),
  );
  for (const item of DOCUMENTARY_VISUAL_ASSETS) {
    assert.equal(item.status, "documented_not_rendered");
    assert.equal(item.operationalVerification, "UNVERIFIED");
    assert.ok(item.name.length > 0);
  }
  assert.equal(listDocumentaryVisualAssets("A").length, 8);
  assert.equal(listDocumentaryVisualAssets("B").length, 8);
  assert.equal(listDocumentaryVisualAssets("C").length, 8);
  assert.equal(listDocumentaryVisualAssets().length, 24);
  assert.equal(findDocumentaryVisualAsset("ISA-EMB-001").name, "Emblema primario «Time To Wake Up»");
  assert.throws(() => findDocumentaryVisualAsset("NO-EXISTE"), /no registrado/u);
  assert.throws(() => listDocumentaryVisualAssets("Z"), /bloque/u);

  const existingIds = new Set([
    ...videos.map((item) => item.id),
    ...plates.map((item) => item.id),
    ...graphs.map((item) => item.id),
    ...mindMaps.map((item) => item.id),
  ]);
  assert.equal(DOCUMENTARY_VISUAL_ASSETS.some((item) => existingIds.has(item.code)), false);

  const reconciliation = reconcileVisualCatalog();
  assert.equal(reconciliation.coherent, true);
  assert.deepEqual(reconciliation.issues, []);
  assert.equal(reconciliation.documentaryAssets, 24);
  assert.deepEqual(reconciliation.documentaryByBlock, { A: 8, B: 8, C: 8 });
  assert.equal(reconciliation.overlapCount, 0);
  assert.equal(reconciliation.separateCatalogs, true);
  assert.deepEqual(reconciliation.existingCatalog, {
    videos: videos.length,
    plates: plates.length,
    graphs: graphs.length,
    mindMaps: mindMaps.length,
    total: videos.length + plates.length + graphs.length + mindMaps.length,
    sources: [
      "lib/visuals/catalog.ts#videos",
      "lib/visuals/catalog.ts#plates",
      "lib/visuals/catalog.ts#graphs",
      "lib/visuals/catalog.ts#mindMaps",
    ],
  });
  assert.equal(reconciliation.existingCatalog.total, 48);
  assert.match(reconciliation.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(reconciliation.limits, VISUAL_LIBRARY_LIMITS);
  assert.equal(reconciliation.limits.rendersAssets, false);
  assert.equal(reconciliation.limits.operationalVerification, "UNVERIFIED");
  assert.equal(reconcileVisualCatalog().digest, reconciliation.digest);
});

test("UTAMV resume el catálogo existente y valida planes declarativos contra sus módulos", () => {
  const summary = summarizeUtamvCatalog();
  assert.equal(summary.courseCount, UTAMV_COURSES.length);
  assert.equal(summary.courseCount, 7);
  assert.equal(summary.totalHours, UTAMV_PROGRAM_STATS.totalHours);
  assert.equal(summary.totalHours, 680);
  assert.deepEqual(summary.levels, [...UTAMV_PROGRAM_STATS.levels]);
  assert.deepEqual(summary.courseSlugs, UTAMV_COURSES.map((course) => course.slug));
  assert.equal(summary.catalogStatus, UTAMV_CATALOG_STATUS.label);
  assert.match(summary.catalogNote, /No implica inscripción activa/u);
  assert.match(summary.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(summary.limits, UTAMV_LIBRARY_LIMITS);
  assert.equal(summary.limits.grantsCredential, false);
  assert.equal(summary.limits.claimsRvoe, false);
  assert.equal(summary.limits.chargesTuition, false);
  assert.equal(summary.limits.operationalVerification, "UNVERIFIED");
  assert.deepEqual([...UTAMV_METHODOLOGY_4L], ["Learn", "Link", "Live", "Lead"]);

  const course = UTAMV_COURSES.find((item) => item.slug === "marketing-digital-360");
  assert.ok(course);
  assert.equal(course.moduleTitles.length, 3);
  const planInput = {
    courseSlug: course.slug,
    period: "2026-Q1",
    learnerRef: "learner:demo-001",
    mentorRef: "mentor:demo-002",
    modules: course.moduleTitles.map((moduleTitle, index) => ({
      moduleTitle,
      artifactDigest: sha256Hex(String(index + 1)),
    })),
  };
  const plan = buildUtamvCoursePlan(planInput);
  assert.equal(plan.valid, true);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.courseSlug, course.slug);
  assert.equal(plan.courseTitle, course.title);
  assert.equal(plan.level, course.level);
  assert.equal(plan.hours, course.hours);
  assert.equal(plan.modulesCount, course.moduleTitles.length);
  assert.equal(plan.status, "declared_plan");
  assert.equal(plan.requiresHumanMentorReview, true);
  assert.equal(plan.grantsCredential, false);
  assert.equal(plan.operationalVerification, "UNVERIFIED");
  assert.deepEqual(plan.methodology.phases, ["Learn", "Link", "Live", "Lead"]);
  assert.equal(plan.methodology.framework, "4L_SDMD");
  assert.equal(plan.methodology.aiDirectives.length, 4);
  assert.equal(plan.methodology.sdmd.length, 3);
  assert.match(plan.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(buildUtamvCoursePlan(planInput).digest, plan.digest);

  const missingModule = buildUtamvCoursePlan({
    ...planInput,
    modules: planInput.modules.slice(0, 2),
  });
  assert.equal(missingModule.valid, false);
  assert.equal(missingModule.grantsCredential, false);
  const missingReasons = missingModule.errors.join(" ");
  assert.match(missingReasons, /sin evidencia/u);
  assert.match(missingReasons, /se esperaban 3/u);

  const duplicate = buildUtamvCoursePlan({
    ...planInput,
    modules: [
      planInput.modules[0],
      { ...planInput.modules[0] },
      planInput.modules[2],
    ],
  });
  assert.equal(duplicate.valid, false);
  assert.match(duplicate.errors.join(" "), /duplicado/u);
  assert.match(duplicate.errors.join(" "), /repetido/u);
  assert.match(duplicate.errors.join(" "), /sin evidencia/u);

  const unknownModule = buildUtamvCoursePlan({
    ...planInput,
    modules: [
      ...planInput.modules.slice(0, 2),
      { moduleTitle: "Módulo inventado", artifactDigest: sha256Hex("9") },
    ],
  });
  assert.equal(unknownModule.valid, false);
  assert.match(unknownModule.errors.join(" "), /fuera del catálogo/u);

  const badDigest = buildUtamvCoursePlan({
    ...planInput,
    modules: planInput.modules.map((item, index) => ({
      ...item,
      artifactDigest: index === 0 ? "no-es-digest" : item.artifactDigest,
    })),
  });
  assert.equal(badDigest.valid, false);
  assert.match(badDigest.errors.join(" "), /SHA-256/u);

  assert.throws(() => buildUtamvCoursePlan({ ...planInput, courseSlug: "no-existe" }), /no registrado/u);
  assert.throws(() => buildUtamvCoursePlan({ ...planInput, period: "2026" }), /period/u);
  assert.throws(() => buildUtamvCoursePlan({ ...planInput, learnerRef: "persona@example.test" }), /seudónima/u);
  assert.throws(() => buildUtamvCoursePlan({ ...planInput, mentorRef: planInput.learnerRef }), /distinto/u);
  assert.throws(() => buildUtamvCoursePlan({ ...planInput, modules: "no-array" }), /arreglo/u);
});

test("revisión humana UTAMV se firma con Ed25519 y nunca emite credencial por sí sola", () => {
  const course = UTAMV_COURSES[0];
  const plan = buildUtamvCoursePlan({
    courseSlug: course.slug,
    period: "2026-Q1",
    learnerRef: "learner:demo-001",
    mentorRef: "mentor:demo-002",
    modules: course.moduleTitles.map((moduleTitle, index) => ({
      moduleTitle,
      artifactDigest: sha256Hex(String(index + 1)),
    })),
  });
  const review = {
    planDigest: plan.digest,
    mentorRef: "mentor:demo-002",
    decision: "approve",
    reviewedAt: "2026-02-01T00:00:00.000Z",
    humanConfirmed: true,
  };
  const { publicKey, privateKey } = ed25519();
  const signature = signUtamvMentorReview(privateKey, review);
  assert.equal(Buffer.from(signature, "base64").length, 64);

  const approved = verifyUtamvMentorReview(publicKey, review, signature);
  assert.equal(approved.approved, true);
  assert.deepEqual(approved.reasons, []);
  assert.equal(approved.issuesCredential, false);
  assert.equal(approved.requiresInstitutionalValidation, true);
  assert.equal(approved.operationalVerification, "UNVERIFIED");

  const other = ed25519();
  const wrongKey = verifyUtamvMentorReview(other.publicKey, review, signature);
  assert.equal(wrongKey.approved, false);
  assert.match(wrongKey.reasons.join(" "), /firma/u);
  assert.equal(wrongKey.issuesCredential, false);

  const tampered = verifyUtamvMentorReview(publicKey, { ...review, decision: "reject" }, signature);
  assert.equal(tampered.approved, false);
  assert.match(tampered.reasons.join(" "), /firma/u);

  const rejectReview = { ...review, decision: "reject" };
  const rejectSignature = signUtamvMentorReview(privateKey, rejectReview);
  const rejected = verifyUtamvMentorReview(publicKey, rejectReview, rejectSignature);
  assert.equal(rejected.approved, false);
  assert.match(rejected.reasons.join(" "), /no aprobatoria/u);
  assert.equal(rejected.issuesCredential, false);

  const malformed = verifyUtamvMentorReview(publicKey, null, signature);
  assert.equal(malformed.approved, false);
  assert.equal(malformed.issuesCredential, false);
  assert.equal(malformed.requiresInstitutionalValidation, true);

  assert.throws(() => signUtamvMentorReview(privateKey, { ...review, planDigest: "sha256:corto" }), /planDigest/u);
  assert.throws(() => signUtamvMentorReview(privateKey, { ...review, humanConfirmed: false }), /humanConfirmed/u);
  assert.throws(() => signUtamvMentorReview(privateKey, { ...review, decision: "dudar" }), /decision/u);
  assert.throws(() => signUtamvMentorReview(privateKey, { ...review, mentorRef: "persona@example.test" }), /seudónima/u);
});

test("Play & Go valida DSP local y delega el reparto 75/25 en la economía existente", () => {
  const profile = defaultPlayAndGoDspProfile();
  assert.deepEqual(profile, {
    runtime: "browser-web-audio",
    fftSize: 2048,
    smoothingTimeConstant: 0.85,
    clientSideOnly: true,
    serverUpload: false,
    toneStages: [...PLAY_AND_GO_DSP.toneJs.stages],
  });
  assert.equal(PLAY_AND_GO_DSP.webAudio.fftSize, 2048);
  assert.equal(PLAY_AND_GO_DSP.webAudio.smoothingTimeConstant, 0.85);
  assert.deepEqual([...PLAY_AND_GO_DSP.toneJs.stages], [
    "mixer",
    "aux-bus-routing",
    "lowpass-filter",
    "convolution-reverb",
    "multiband-compression",
  ]);

  const valid = validatePlayAndGoDsp(profile);
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);
  assert.match(valid.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(valid.limits, PLAY_AND_GO_LIMITS);
  assert.equal(valid.limits.executesAudioDsp, false);
  assert.equal(valid.limits.processesPayments, false);
  assert.equal(valid.limits.guaranteesIncome, false);
  assert.equal(valid.limits.operationalVerification, "UNVERIFIED");

  const invalid = validatePlayAndGoDsp({
    runtime: "server-node",
    fftSize: 1024,
    smoothingTimeConstant: 0.5,
    clientSideOnly: false,
    serverUpload: true,
    toneStages: ["mixer", "etapa-inventada"],
  });
  assert.equal(invalid.valid, false);
  const reasons = invalid.errors.join(" ");
  for (const expected of ["runtime", "fftSize", "smoothingTimeConstant", "clientSideOnly", "serverUpload", "etapa-inventada"]) {
    assert.match(reasons, new RegExp(expected, "u"));
  }
  assert.match(reasons, /ausente/u);
  assert.throws(() => validatePlayAndGoDsp(null), /objeto/u);
  assert.throws(() => validatePlayAndGoDsp([]), /objeto/u);

  assert.equal(ASSET_POLICIES.marketplace_listing.creatorShareBps, 7_500);
  assert.equal(ASSET_POLICIES.marketplace_listing.minimumCreatorShareBps, 7_500);

  const settlement = settlePlayAndGoRevenue({ grossCents: 10_000 });
  assert.equal(settlement.schema, "TAMV-PLAY-AND-GO-CONTRACT-V1");
  assert.equal(settlement.assetClass, "marketplace_listing");
  assert.equal(settlement.splitRule, "75/25-net");
  assert.equal(settlement.creatorShareBps, 7_500);
  assert.equal(settlement.platformShareBps, 2_500);
  assert.equal(settlement.creatorSharePct, 75);
  assert.equal(settlement.platformSharePct, 25);
  assert.equal(settlement.grossCents, 10_000);
  assert.equal(settlement.netCents, 10_000);
  assert.equal(settlement.creatorCents, 7_500);
  assert.equal(settlement.platformCents, 2_500);
  assert.equal(settlement.phoenixFundCents + settlement.infrastructureCents + settlement.daoTreasuryCents, settlement.platformCents);
  assert.match(settlement.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.match(settlement.revenueModel, /75 %/u);
  assert.equal(settlement.limits.operationalVerification, "UNVERIFIED");
  assert.equal(settlement.limits.settlesRealMoney, false);

  const delegated = settleSale({ assetClass: "marketplace_listing", grossCents: 10_000, creatorShareBps: 7_500 });
  assert.equal(settlement.creatorCents, delegated.creatorCents);
  assert.equal(settlement.platformCents, delegated.platformCents);
  assert.equal(settlement.phoenixFundCents, delegated.phoenixFundCents);
  assert.equal(settlement.infrastructureCents, delegated.infrastructureCents);
  assert.equal(settlement.daoTreasuryCents, delegated.daoTreasuryCents);

  const withFees = settlePlayAndGoRevenue({ grossCents: 10_000, processorFeeCents: 200, refundedCents: 100 });
  assert.equal(withFees.netCents, 9_700);
  assert.equal(withFees.creatorCents, 7_275);
  assert.equal(withFees.platformCents, 2_425);
  assert.equal(withFees.creatorCents + withFees.platformCents, withFees.netCents);
  assert.equal(withFees.refundedCents, 100);

  const zero = settlePlayAndGoRevenue({ grossCents: 0 });
  assert.equal(zero.creatorCents, 0);
  assert.equal(zero.platformCents, 0);
  assert.throws(() => settlePlayAndGoRevenue({ grossCents: 1_000, processorFeeCents: 1_500 }), /superan/u);
  assert.throws(() => settlePlayAndGoRevenue({ grossCents: -1 }), /grossCents|rango/u);
  assert.throws(() => settlePlayAndGoRevenue(null), /objeto/u);
});

test("Xclusive valida identidad visual y leyenda exacta sin renderizar ni certificar", () => {
  const spec = defaultXclusiveVisualSpec();
  assert.equal(spec.legend, "El paraiso prohibido.");
  assert.deepEqual(spec.palette, { cherryWine: "#581845", burgundy: "#800020", carbonBlack: "#0A0A0C" });
  assert.equal(XCLUSIVE_LEGEND, "El paraiso prohibido.");
  assert.equal(XCLUSIVE_PALETTE.cherryWine, "#581845");
  assert.equal(XCLUSIVE_LIMITS.rendersVisualIdentity, false);
  assert.equal(XCLUSIVE_LIMITS.legalCompliance, "UNVERIFIED");
  assert.equal(XCLUSIVE_LIMITS.operationalVerification, "UNVERIFIED");

  const valid = validateXclusiveVisualSpec(spec);
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);
  assert.match(valid.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(valid.legend, XCLUSIVE_LEGEND);
  assert.equal(validateXclusiveVisualSpec(defaultXclusiveVisualSpec()).digest, valid.digest);

  const wrongLegend = validateXclusiveVisualSpec({ ...spec, legend: "Otra leyenda" });
  assert.equal(wrongLegend.valid, false);
  assert.match(wrongLegend.errors.join(" "), /El paraiso prohibido\./u);

  const badStyle = validateXclusiveVisualSpec({
    ...spec,
    palette: { ...spec.palette, cherryWine: "#FFFFFF" },
    geometry: { ...spec.geometry, maxStrokePx: 2, triangles: "cuadrado" },
    florals: { ...spec.florals, saturatedGradients: true, roses2d: false, thorns: false, monochromeOrNeutral: false },
  });
  assert.equal(badStyle.valid, false);
  const reasons = badStyle.errors.join(" ");
  for (const expected of ["cherryWine", "maxStrokePx", "triangles", "saturatedGradients", "roses2d", "thorns", "monochromeOrNeutral"]) {
    assert.match(reasons, new RegExp(expected, "u"));
  }
  assert.throws(() => validateXclusiveVisualSpec(null), /objeto/u);
  assert.throws(() => validateXclusiveVisualSpec({ ...spec, palette: null }), /palette/u);
});

test("solicitud ARCO se admite sólo con firma válida y sin ejercer el derecho", () => {
  assert.deepEqual([...ARCO_RIGHTS], ["ACCESO", "RECTIFICACION", "CANCELACION", "OPOSICION"]);
  assert.deepEqual([...ARCO_SCOPES], ["membership_metadata", "consumption_records", "biometric_templates", "telemetry"]);

  const input = {
    right: "ACCESO",
    scope: "membership_metadata",
    subjectRef: "subject:demo-001",
    requestedAt: "2026-01-04T00:00:00.000Z",
    confirmed: true,
  };
  const receipt = createArcoRequest(input);
  assert.equal(receipt.schema, "TAMV-XCLUSIVE-ARCO-RECEIPT-V1");
  assert.match(receipt.requestId, /^arco_[0-9a-f]{24}$/u);
  assert.equal(receipt.right, "ACCESO");
  assert.equal(receipt.scope, "membership_metadata");
  assert.equal(receipt.status, "RECEIVED");
  assert.equal(receipt.requiresHumanReview, true);
  assert.equal(receipt.exercisesRight, false);
  assert.match(receipt.subjectCommitment, /^sha256:[0-9a-f]{64}$/u);
  assert.match(receipt.receiptDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(JSON.stringify(receipt).includes("subject:demo-001"), false);
  assert.equal(createArcoRequest(input).requestId, receipt.requestId);
  assert.equal(createArcoRequest(input).receiptDigest, receipt.receiptDigest);
  assert.equal(createArcoRequest({ ...input, scope: "telemetry" }).requestId !== receipt.requestId, true);
  assert.equal(receipt.limits.executesDataDeletion, false);
  assert.equal(receipt.limits.readsPersonalData, false);

  const { publicKey, privateKey } = ed25519();
  const signature = signArcoRequest(privateKey, receipt);
  assert.equal(Buffer.from(signature, "base64").length, 64);
  assert.equal(verifyArcoRequestSignature(publicKey, receipt, signature), true);
  assert.equal(verifyArcoRequestSignature(ed25519().publicKey, receipt, signature), false);
  assert.equal(verifyArcoRequestSignature(publicKey, { ...receipt, right: "CANCELACION" }, signature), false);
  assert.equal(verifyArcoRequestSignature(publicKey, { ...receipt, status: "COMPLETED" }, signature), false);
  assert.equal(verifyArcoRequestSignature(publicKey, receipt, "firma-invalida"), false);
  assert.equal(verifyArcoRequestSignature(publicKey, null, signature), false);

  const admitted = evaluateArcoRequest({
    receipt,
    publicKey,
    signature,
    now: "2026-01-04T00:01:00.000Z",
  });
  assert.equal(admitted.accepted, true);
  assert.deepEqual(admitted.reasons, []);
  assert.equal(admitted.requestId, receipt.requestId);
  assert.equal(admitted.nextStep, "remitir_a_revision_humana");
  assert.equal(admitted.exercisesRight, false);
  assert.equal(admitted.requiresHumanReview, true);
  assert.match(admitted.digest, /^sha256:[0-9a-f]{64}$/u);

  const futureReceipt = createArcoRequest({ ...input, requestedAt: "2026-01-05T00:00:00.000Z" });
  const futureSignature = signArcoRequest(privateKey, futureReceipt);
  const future = evaluateArcoRequest({
    receipt: futureReceipt,
    publicKey,
    signature: futureSignature,
    now: "2026-01-04T00:01:00.000Z",
  });
  assert.equal(future.accepted, false);
  assert.match(future.reasons.join(" "), /posterior/u);

  const wrongKey = evaluateArcoRequest({
    receipt,
    publicKey: ed25519().publicKey,
    signature,
    now: "2026-01-04T00:01:00.000Z",
  });
  assert.equal(wrongKey.accepted, false);
  assert.equal(wrongKey.nextStep, "rechazado");
  assert.match(wrongKey.reasons.join(" "), /firma/u);

  const tampered = evaluateArcoRequest({
    receipt: { ...receipt, scope: "telemetry" },
    publicKey,
    signature,
    now: "2026-01-04T00:01:00.000Z",
  });
  assert.equal(tampered.accepted, false);

  assert.throws(() => createArcoRequest({ ...input, right: "SUPRESION" }), /right/u);
  assert.throws(() => createArcoRequest({ ...input, scope: "todo" }), /scope/u);
  assert.throws(() => createArcoRequest({ ...input, confirmed: false }), /confirmed/u);
  assert.throws(() => createArcoRequest({ ...input, subjectRef: "persona@example.test" }), /seudónima/u);
  assert.throws(() => createArcoRequest({ ...input, requestedAt: "no-es-fecha" }), /ISO/u);
  assert.throws(() => signArcoRequest(privateKey, { ...receipt, receiptDigest: sha256Hex("0") }), /no coincide/u);
  assert.throws(() => evaluateArcoRequest(null), /objeto/u);
});

test("registro ARCO se cifra con AES-256-GCM y falla cerrado ante AAD o clave incorrectos", () => {
  const key = Buffer.alloc(32, 5);
  const otherKey = Buffer.alloc(32, 6);
  const iv = Buffer.alloc(12, 7);
  const record = { right: "ACCESO", note: "registro sintético de prueba", count: 2 };
  const envelope = sealArcoRecord(key, record, { iv });
  assert.equal(envelope.alg, "aes-256-gcm");
  assert.equal(envelope.ciphertext.includes(Buffer.from(JSON.stringify(record), "utf8").toString("base64")), false);
  assert.deepEqual(openArcoRecord(key, envelope), record);
  assert.throws(() => openArcoRecord(otherKey, envelope));
  assert.throws(() => openArcoRecord(key, envelope, { aad: "OTRO-AAD" }));
  assert.throws(() => sealArcoRecord(Buffer.alloc(31), record, { iv }));
  assert.throws(() => sealArcoRecord(key, record, { iv: Buffer.alloc(11) }));
});
