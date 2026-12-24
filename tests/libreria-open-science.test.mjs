import assert from "node:assert/strict";
import test from "node:test";

import {
  EVIDENCE_SCALE_E0_E7,
  FAIR_PRINCIPLES,
  OPEN_SCIENCE_LIMITS,
  OPEN_SCIENCE_SOURCE_STANDARD,
  POSI_DIMENSIONS,
  STRICT_EVIDENCE_RULE,
  THLF_UNREVIEWED_STATE,
  reconcileEvidenceClaims,
  validateOpenScienceRecord,
} from "../lib/libreria/open-science.ts";
import { PID_SCHEMES, getLicenseInfo } from "../lib/standard/taxonomy.ts";

function validRecord(overrides = {}) {
  return {
    id: "registro-demo-001",
    title: "Registro sintético de metadatos para prueba",
    version: "1.0.0",
    pid: { scheme: "doi", value: "10.0000/demo.123" },
    license: "MIT",
    fair: [...FAIR_PRINCIPLES],
    posi: [...POSI_DIMENSIONS],
    reviewStatus: "REVIEWED",
    evidenceRefs: ["evidencia-demo-001", `sha256:${"a".repeat(64)}`],
    ...overrides,
  };
}

test("ciencia abierta se ancla al estándar existente y no certifica indexaciones", () => {
  assert.equal(OPEN_SCIENCE_SOURCE_STANDARD, "lib/standard/taxonomy.ts");
  assert.deepEqual([...FAIR_PRINCIPLES], ["Findable", "Accessible", "Interoperable", "Reusable"]);
  assert.deepEqual([...POSI_DIMENSIONS], ["Governance", "Sustainability", "Trust"]);
  assert.deepEqual([...EVIDENCE_SCALE_E0_E7], ["E0", "E1", "E2", "E3", "E4", "E5", "E6", "E7"]);
  assert.equal(STRICT_EVIDENCE_RULE, "strictly-wins");
  assert.equal(THLF_UNREVIEWED_STATE, "UNREVIEWED_DO_NOT_DISTRIBUTE");
  assert.equal(OPEN_SCIENCE_LIMITS.operationalVerification, "UNVERIFIED");
  assert.equal(OPEN_SCIENCE_LIMITS.legalCompliance, "UNVERIFIED");
  assert.equal(OPEN_SCIENCE_LIMITS.fetchesExternalServices, false);
  assert.equal(OPEN_SCIENCE_LIMITS.resolvesIdentifiers, false);
  assert.equal(OPEN_SCIENCE_LIMITS.issuesPersistentIdentifiers, false);
  assert.equal(OPEN_SCIENCE_LIMITS.certifiesIndexing, false);
  assert.equal(OPEN_SCIENCE_LIMITS.verifiesTruthOfClaims, false);
  assert.deepEqual([...PID_SCHEMES], ["doi", "handle", "ark", "other"]);
  assert.equal(getLicenseInfo("MIT").osiApproved, true);
});

test("metadatos completos y revisados son válidos; revisión pendiente o licencia desconocida bloquean distribución", () => {
  const complete = validateOpenScienceRecord(validRecord());
  assert.equal(complete.valid, true);
  assert.equal(complete.distributable, true);
  assert.equal(complete.status, "REVIEWED_METADATA_COMPLETE");
  assert.deepEqual(complete.reasons, []);
  assert.equal(complete.summary.id, "registro-demo-001");
  assert.equal(complete.summary.version, "1.0.0");
  assert.equal(complete.summary.pidScheme, "doi");
  assert.match(complete.summary.pidDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(complete.summary.license, "MIT");
  assert.equal(complete.summary.licenseKnown, true);
  assert.equal(complete.summary.fairComplete, true);
  assert.equal(complete.summary.posiComplete, true);
  assert.equal(complete.summary.reviewStatus, "REVIEWED");
  assert.equal(complete.summary.evidenceRefCount, 2);
  assert.equal(complete.summary.hasLicensingAmbiguity, false);
  assert.equal(complete.summary.pidValueValid, true);
  assert.equal(complete.summary.titlePresent, true);
  assert.equal(complete.limits, OPEN_SCIENCE_LIMITS);
  assert.match(complete.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(validateOpenScienceRecord(validRecord()).digest, complete.digest);
  assert.equal(JSON.stringify(complete).includes("10.0000/demo.123"), false);

  const pending = validateOpenScienceRecord(validRecord({ reviewStatus: "UNREVIEWED" }));
  assert.equal(pending.valid, true);
  assert.equal(pending.distributable, false);
  assert.equal(pending.status, THLF_UNREVIEWED_STATE);
  assert.equal(pending.summary.reviewStatus, "UNREVIEWED");
  assert.equal(pending.limits.certifiesIndexing, false);

  const unknownLicense = validateOpenScienceRecord(validRecord({ license: "NO-EXISTE-1.0" }));
  assert.equal(unknownLicense.valid, false);
  assert.equal(unknownLicense.distributable, false);
  assert.equal(unknownLicense.status, THLF_UNREVIEWED_STATE);
  assert.equal(unknownLicense.summary.licenseKnown, false);
  assert.equal(unknownLicense.summary.hasLicensingAmbiguity, true);
  assert.match(unknownLicense.reasons.join(" "), /licencia no reconocida/u);

  // Las licencias de contenido no son licencias OSI de software; el catálogo
  // común las acepta como conocidas, sin convertirlas en aprobación OSI.
  const contentLicense = validateOpenScienceRecord(validRecord({ license: "CC-BY-4.0" }));
  assert.equal(contentLicense.valid, true);
  assert.equal(contentLicense.summary.licenseKnown, true);
  assert.equal(getLicenseInfo("CC-BY-4.0").kind, "content");
  assert.equal(getLicenseInfo("CC-BY-4.0").osiApproved, false);

  const missingFair = validateOpenScienceRecord(validRecord({ fair: FAIR_PRINCIPLES.slice(0, 2) }));
  assert.equal(missingFair.valid, false);
  assert.equal(missingFair.distributable, false);
  assert.equal(missingFair.summary.fairComplete, false);
  assert.match(missingFair.reasons.join(" "), /fair/u);

  const missingPosi = validateOpenScienceRecord(validRecord({ posi: [] }));
  assert.equal(missingPosi.valid, false);
  assert.equal(missingPosi.summary.posiComplete, false);
  assert.match(missingPosi.reasons.join(" "), /posi/u);

  const badPid = validateOpenScienceRecord(validRecord({ pid: { scheme: "isbn", value: "10.0000/demo.123" } }));
  assert.equal(badPid.valid, false);
  assert.equal(badPid.distributable, false);
  assert.equal(badPid.summary.pidScheme, null);
  assert.match(badPid.reasons.join(" "), /pid\.scheme/u);

  const badPidValue = validateOpenScienceRecord(validRecord({ pid: { scheme: "doi", value: "no permitido con espacios" } }));
  assert.equal(badPidValue.valid, false);
  assert.equal(badPidValue.summary.pidValueValid, false);
  assert.match(badPidValue.reasons.join(" "), /pid\.value/u);

  const emptyEvidence = validateOpenScienceRecord(validRecord({ evidenceRefs: [] }));
  assert.equal(emptyEvidence.valid, false);
  assert.equal(emptyEvidence.summary.evidenceRefCount, 0);
  assert.equal(emptyEvidence.distributable, false);
  assert.match(emptyEvidence.reasons.join(" "), /evidenceRefs/u);

  const missingFields = validateOpenScienceRecord({});
  assert.equal(missingFields.valid, false);
  assert.equal(missingFields.distributable, false);
  assert.equal(missingFields.status, THLF_UNREVIEWED_STATE);
  assert.ok(missingFields.reasons.length >= 5);

  assert.throws(() => validateOpenScienceRecord(null), /objeto/u);
  assert.throws(() => validateOpenScienceRecord([]), /objeto/u);
});

test("reconciliación strictly-wins resuelve sólo con evidencia única estrictamente superior E3+", () => {
  const consistent = reconcileEvidenceClaims({
    claims: [
      { id: "claim-uno", statement: "La misma afirmación.", evidenceLevel: "E2" },
      {
        id: "claim-uno",
        statement: "La misma afirmación.",
        evidenceLevel: "E4",
        artifactRef: "artefacto-demo-001",
      },
    ],
  });
  assert.equal(consistent.noElevation, true);
  assert.equal(consistent.unresolvedCount, 0);
  assert.equal(consistent.claims.length, 1);
  assert.equal(consistent.claims[0].status, "CONSISTENT");
  assert.equal(consistent.claims[0].claimCount, 2);
  assert.equal(consistent.claims[0].selectedEvidenceLevel, "E4");
  assert.match(consistent.claims[0].selectedArtifactDigest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(consistent.claims[0].distributable, true);
  assert.equal(consistent.limits.operationalVerification, "UNVERIFIED");
  assert.match(consistent.digest, /^sha256:[0-9a-f]{64}$/u);

  const strictWins = reconcileEvidenceClaims({
    claims: [
      {
        id: "claim-dos",
        statement: "Afirmación A con evidencia E4.",
        evidenceLevel: "E4",
        artifactRef: "artefacto-demo-002",
      },
      { id: "claim-dos", statement: "Afirmación B en conflicto.", evidenceLevel: "E2" },
    ],
  });
  assert.equal(strictWins.unresolvedCount, 0);
  assert.equal(strictWins.claims[0].status, "RESOLVED_STRICTLY_WINS");
  assert.equal(strictWins.claims[0].selectedEvidenceLevel, "E4");
  assert.equal(strictWins.claims[0].claimCount, 2);
  assert.equal(strictWins.claims[0].distributable, true);
  assert.match(strictWins.claims[0].selectedStatementDigest, /^sha256:[0-9a-f]{64}$/u);

  const tied = reconcileEvidenceClaims({
    claims: [
      {
        id: "claim-tres",
        statement: "Afirmación A con evidencia E4.",
        evidenceLevel: "E4",
        artifactRef: "artefacto-demo-003",
      },
      {
        id: "claim-tres",
        statement: "Afirmación B en conflicto.",
        evidenceLevel: "E4",
        artifactRef: "artefacto-demo-004",
      },
    ],
  });
  assert.equal(tied.unresolvedCount, 1);
  assert.equal(tied.claims[0].status, "UNREVIEWED_CONFLICT");
  assert.equal(tied.claims[0].selectedEvidenceLevel, null);
  assert.equal(tied.claims[0].selectedStatementDigest, null);
  assert.equal(tied.claims[0].selectedArtifactDigest, null);
  assert.equal(tied.claims[0].distributable, false);
  assert.match(tied.claims[0].reasons.join(" "), /estrictamente superior/u);

  const lowLevel = reconcileEvidenceClaims({
    claims: [
      { id: "claim-cuatro", statement: "Afirmación A de nivel medio.", evidenceLevel: "E2" },
      { id: "claim-cuatro", statement: "Afirmación B en conflicto.", evidenceLevel: "E1" },
    ],
  });
  assert.equal(lowLevel.claims[0].status, "UNREVIEWED_CONFLICT");
  assert.equal(lowLevel.claims[0].distributable, false);

  const noArtifact = reconcileEvidenceClaims({
    claims: [{ id: "claim-cinco", statement: "Afirmación E3 sin artefacto.", evidenceLevel: "E3" }],
  });
  assert.equal(noArtifact.unresolvedCount, 1);
  assert.equal(noArtifact.claims[0].status, "UNREVIEWED_CONFLICT");
  assert.equal(noArtifact.claims[0].distributable, false);
  assert.match(noArtifact.claims[0].reasons.join(" "), /artifactRef/u);

  const multiIds = reconcileEvidenceClaims({
    claims: [
      { id: "claim-seis", statement: "Consistente A.", evidenceLevel: "E1" },
      { id: "claim-seis", statement: "Consistente A.", evidenceLevel: "E1" },
      { id: "claim-siete", statement: "Conflicto A.", evidenceLevel: "E0" },
      { id: "claim-siete", statement: "Conflicto B.", evidenceLevel: "E0" },
    ],
  });
  assert.deepEqual(multiIds.claims.map((claim) => claim.id), ["claim-seis", "claim-siete"]);
  assert.equal(multiIds.claims[0].status, "CONSISTENT");
  assert.equal(multiIds.claims[1].status, "UNREVIEWED_CONFLICT");
  assert.equal(multiIds.unresolvedCount, 1);

  assert.throws(() => reconcileEvidenceClaims(null), /objeto/u);
  assert.throws(() => reconcileEvidenceClaims({ claims: [] }), /al menos una/u);
  assert.throws(() => reconcileEvidenceClaims({ claims: "no-array" }), /arreglo/u);
  assert.throws(() => reconcileEvidenceClaims({
    claims: [{ id: "ID-MAYUSCULA", statement: "x", evidenceLevel: "E1" }],
  }), /slug/u);
  assert.throws(() => reconcileEvidenceClaims({
    claims: [{ id: "claim-ocho", statement: "x", evidenceLevel: "E8" }],
  }), /E0-E7/u);
  assert.throws(() => reconcileEvidenceClaims({
    claims: [{ id: "claim-nueve", statement: "", evidenceLevel: "E1" }],
  }), /statement/u);
});
