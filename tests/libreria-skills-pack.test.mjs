import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";

import {
  TAMV_PACK_LIMITS,
  TAMV_PACK_MANDATORY_LEGEND,
  TAMV_PACK_MODULE_COUNTS,
  TAMV_PACK_MODULES,
  TAMV_PACK_SCHEMA,
  TAMV_PACK_SKILLS,
  TAMV_PACK_TOTAL_SKILLS,
  checkTamvPackSkillContract,
  finalizeTamvPackArtifact,
  findTamvPackSkill,
  signTamvPackArtifact,
  tamvPackCatalogDigest,
  validateTamvPack,
  verifyTamvPackArtifactSignature,
} from "../lib/libreria/skills-pack.ts";

function ed25519() {
  return generateKeyPairSync("ed25519");
}

test("catálogo tamv-pack contiene 41 habilidades en 4 módulos con conteos exactos", () => {
  assert.equal(TAMV_PACK_SCHEMA, "TAMV-PACK-41-V1");
  assert.equal(TAMV_PACK_TOTAL_SKILLS, 41);
  assert.deepEqual([...TAMV_PACK_MODULES], [
    "tamv-creator-os",
    "tamv-audio-intelligence",
    "tamv-growth-engine",
    "tamv-sovereign-platform",
  ]);
  assert.deepEqual({ ...TAMV_PACK_MODULE_COUNTS }, {
    "tamv-creator-os": 11,
    "tamv-audio-intelligence": 10,
    "tamv-growth-engine": 10,
    "tamv-sovereign-platform": 10,
  });
  assert.equal(Object.values(TAMV_PACK_MODULE_COUNTS).reduce((sum, value) => sum + value, 0), 41);
  assert.equal(TAMV_PACK_SKILLS.length, 41);

  const ids = new Set();
  const ordinals = Object.fromEntries(TAMV_PACK_MODULES.map((name) => [name, new Set()]));
  for (const item of TAMV_PACK_SKILLS) {
    assert.match(item.id, /^tamv-pack\/[a-z-]+\/\d{2}-[a-z0-9-]+$/u);
    assert.equal(ids.has(item.id), false, item.id);
    ids.add(item.id);
    assert.equal(ordinals[item.module].has(item.ordinal), false, `${item.module}:${item.ordinal}`);
    ordinals[item.module].add(item.ordinal);
    assert.equal(item.operationalVerification, "UNVERIFIED");
    assert.ok(item.name.length >= 4);
    assert.ok(item.capability.length >= 4);
    assert.ok(item.requiredInputs.length > 0);
    assert.ok(item.evidenceRequired.length > 0);
  }
  assert.equal(ids.size, 41);
  assert.equal(TAMV_PACK_MANDATORY_LEGEND, "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses");
  assert.equal(TAMV_PACK_LIMITS.operationalVerification, "UNVERIFIED");
  assert.equal(TAMV_PACK_LIMITS.grantsAuthority, false);
  assert.equal(TAMV_PACK_LIMITS.actualMediaRenderExecution, false);
});

test("validación del catálogo acepta el original y detecta manipulación de conteos o estado", () => {
  const valid = validateTamvPack();
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.total, 41);
  assert.deepEqual(valid.counts, { ...TAMV_PACK_MODULE_COUNTS });
  assert.match(valid.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(validateTamvPack(TAMV_PACK_SKILLS).digest, valid.digest);
  assert.equal(validateTamvPack().digest, valid.digest);

  const notArray = validateTamvPack(null);
  assert.equal(notArray.valid, false);
  assert.equal(notArray.total, 0);
  assert.ok(notArray.errors.length > 0);

  const modifiedCertification = structuredClone(TAMV_PACK_SKILLS);
  modifiedCertification[0].operationalVerification = "VERIFIED";
  const verifiedClaim = validateTamvPack(modifiedCertification);
  assert.equal(verifiedClaim.valid, false);
  assert.match(verifiedClaim.errors.join(" "), /UNVERIFIED/u);

  const duplicate = structuredClone(TAMV_PACK_SKILLS);
  duplicate[1].id = duplicate[0].id;
  const duplicateResult = validateTamvPack(duplicate);
  assert.equal(duplicateResult.valid, false);
  assert.match(duplicateResult.errors.join(" "), /duplicado/u);

  const badModule = structuredClone(TAMV_PACK_SKILLS);
  badModule[0].module = "modulo-inventado";
  const badModuleResult = validateTamvPack(badModule);
  assert.equal(badModuleResult.valid, false);
  assert.match(badModuleResult.errors.join(" "), /module inválido/u);

  const truncated = structuredClone(TAMV_PACK_SKILLS).slice(0, 40);
  const truncatedResult = validateTamvPack(truncated);
  assert.equal(truncatedResult.valid, false);
  assert.equal(truncatedResult.total, 40);
  assert.match(truncatedResult.errors.join(" "), /40/u);

  const missingInputs = structuredClone(TAMV_PACK_SKILLS);
  missingInputs[0].requiredInputs = [];
  assert.equal(validateTamvPack(missingInputs).valid, false);

  const nonObject = validateTamvPack([null]);
  assert.equal(nonObject.valid, false);
  assert.ok(nonObject.errors.length > 0);
});

test("búsqueda y contrato de habilidad exigen entradas y evidencia mínimas", () => {
  const first = findTamvPackSkill("tamv-pack/creator-os/01-workflow");
  assert.equal(first.module, "tamv-creator-os");
  assert.equal(first.ordinal, 1);
  assert.deepEqual(first.requiredInputs, ["workflowId", "steps"]);
  assert.ok(first.evidenceRequired.includes("sourceRef"));
  assert.ok(first.evidenceRequired.includes("artifactDigest"));
  assert.throws(() => findTamvPackSkill("tamv-pack/no/existe"), /no registrada/u);

  const validInput = {
    skillId: first.id,
    inputs: { workflowId: "flujo-prueba-001", steps: [{ id: 1 }] },
    evidence: { sourceRef: "fuente-prueba-001", artifactDigest: `sha256:${"a".repeat(64)}` },
  };
  const allowed = checkTamvPackSkillContract(validInput);
  assert.equal(allowed.allowed, true);
  assert.deepEqual(allowed.reasons, []);
  assert.equal(allowed.skillId, first.id);
  assert.equal(allowed.module, "tamv-creator-os");
  assert.match(allowed.contractDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(allowed.operationalVerification, "UNVERIFIED");
  assert.equal(allowed.grantsAuthority, false);
  assert.equal(checkTamvPackSkillContract(structuredClone(validInput)).contractDigest, allowed.contractDigest);

  const missing = checkTamvPackSkillContract({
    skillId: first.id,
    inputs: { workflowId: "", steps: [] },
    evidence: { sourceRef: "", artifactDigest: "abc" },
  });
  assert.equal(missing.allowed, false);
  const reasons = missing.reasons.join(" ");
  for (const expected of ["workflowId", "steps", "sourceRef", "artifactDigest"]) {
    assert.match(reasons, new RegExp(expected, "u"));
  }
  assert.notEqual(missing.contractDigest, allowed.contractDigest);

  assert.throws(() => checkTamvPackSkillContract({ ...validInput, skillId: "tamv-pack/no/existe" }), /no registrada/u);
  assert.throws(() => checkTamvPackSkillContract({ ...validInput, inputs: null }), /inputs/u);
  assert.throws(() => checkTamvPackSkillContract({ ...validInput, evidence: [] }), /evidence/u);
});

test("artefacto final impone la leyenda exacta al pie y permite firma Ed25519 verificable", () => {
  const input = {
    skillId: "tamv-pack/creator-os/01-workflow",
    title: "Guion de prueba",
    body: "Contenido declarativo de prueba.\nSegunda línea.",
    generatedAt: "2026-01-03T00:00:00.000Z",
  };
  const artifact = finalizeTamvPackArtifact(input);
  assert.equal(artifact.skillId, input.skillId);
  assert.equal(artifact.legend, TAMV_PACK_MANDATORY_LEGEND);
  assert.equal(artifact.legendAtFoot, true);
  assert.equal(artifact.operationalVerification, "UNVERIFIED");
  assert.equal(
    artifact.content,
    `${input.title}\n\n${input.body}\n\n${TAMV_PACK_MANDATORY_LEGEND}`,
  );
  assert.ok(artifact.content.endsWith(TAMV_PACK_MANDATORY_LEGEND));
  assert.equal(artifact.content.split(TAMV_PACK_MANDATORY_LEGEND).length - 1, 1);
  assert.match(artifact.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(finalizeTamvPackArtifact({ ...input, footerOverride: TAMV_PACK_MANDATORY_LEGEND }).digest, artifact.digest);
  assert.throws(() => finalizeTamvPackArtifact({ ...input, footerOverride: "Otra leyenda" }), /footerOverride/u);
  assert.throws(() => finalizeTamvPackArtifact({ ...input, skillId: "tamv-pack/no/existe" }), /no registrada/u);
  assert.throws(() => finalizeTamvPackArtifact({ ...input, generatedAt: "no-es-fecha" }), /ISO/u);
  assert.throws(() => finalizeTamvPackArtifact({ ...input, body: "" }), /body/u);

  const { publicKey, privateKey } = ed25519();
  const signature = signTamvPackArtifact(privateKey, artifact);
  assert.equal(Buffer.from(signature, "base64").length, 64);
  assert.equal(verifyTamvPackArtifactSignature(publicKey, artifact, signature), true);
  assert.equal(verifyTamvPackArtifactSignature({}, artifact, signature), false);
  const other = ed25519();
  assert.equal(verifyTamvPackArtifactSignature(other.publicKey, artifact, signature), false);
  const tampered = { ...artifact, digest: `sha256:${"f".repeat(64)}` };
  assert.equal(verifyTamvPackArtifactSignature(publicKey, tampered, signature), false);
  assert.equal(verifyTamvPackArtifactSignature(publicKey, artifact, "firma-invalida"), false);

  assert.throws(() => signTamvPackArtifact({}, artifact), /private|clave/u);
  assert.match(tamvPackCatalogDigest(), /^sha256:[0-9a-f]{64}$/u);
  assert.equal(tamvPackCatalogDigest(), tamvPackCatalogDigest());
});
