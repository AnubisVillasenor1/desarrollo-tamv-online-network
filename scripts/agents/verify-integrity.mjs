#!/usr/bin/env node
// Fase IV (Validación): integridad CROWN-AGENT-002 de skills y evidencias BookPI.
// Recalcula hashes desde el contenido real; no confía en el registro comprometido.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, hashTree, isDirectory, parseCliArgs, readText, resolveRoot, walkFiles, writeJson } from "./lib/repo.mjs";
import { CANONICAL, listSkillDirectories, loadCanonical } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope, verifyEnvelopeDigest } from "./lib/evidence.mjs";
import { createFinding, resultFromFindings } from "./lib/policy-engine.mjs";
import { assertSupportedSchema, validateAgainstSchema } from "./lib/schema.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";

export const GENERATED_BY = "scripts/agents/verify-integrity.mjs";
const AUTHORITY = ["genesis/constitution/architectural-invariants.yaml", "genesis/policies/installation-policy.yaml"];

const REQUIRED_SKILL_FIELDS = ["id", "version", "provenance", "content_hash", "required_permissions", "dependencies", "validation_status"];
const EXPECTED_EVIDENCE = [
  { path: CANONICAL.evidence.inventory, kind: "inventory" },
  { path: CANONICAL.evidence.dependencyGraph, kind: "dependency_graph" },
  { path: CANONICAL.evidence.duplicates, kind: "duplicate_report" },
  { path: CANONICAL.evidence.validation, kind: "constitutional_validation" },
  { path: CANONICAL.evidence.migration, kind: "migration_report" },
];

export function verifyIntegrity(root) {
  const canonical = loadCanonical(root);
  const findings = [];
  const skillsRegistry = canonical.registries.skills.document;
  const evidenceSchema = canonical.schemas.evidence.schema;
  assertSupportedSchema(evidenceSchema);

  const registeredSkills = skillsRegistry.skills ?? [];
  const onDiskIds = listSkillDirectories(root);
  const registeredIds = new Set(registeredSkills.map((skill) => skill.id));
  let verified = 0;
  let mismatched = 0;
  let missing = 0;

  for (const skill of registeredSkills) {
    for (const field of REQUIRED_SKILL_FIELDS) {
      if (skill[field] === undefined || skill[field] === null || skill[field] === "") {
        findings.push(
          createFinding("SKILL_INTEGRITY_INCOMPLETE", "HIGH", `El skill ${skill.id} no declara ${field} (CROWN-AGENT-002).`, {
            subject: `skills.${skill.id}.${field}`,
            canonical_authority: CANONICAL.registry.skills,
            resolution: "REGENERATE_SKILL_REGISTRY",
            requires_human_review: true,
          }),
        );
      }
    }
    if (!isDirectory(root, `${CANONICAL.skillsRoot}/${skill.id}`)) {
      missing += 1;
      findings.push(
        createFinding("SKILL_MISSING", "HIGH", `El registro declara ${skill.id}, pero ${CANONICAL.skillsRoot}/${skill.id} no existe.`, {
          subject: `${CANONICAL.skillsRoot}/${skill.id}`,
          canonical_authority: CANONICAL.registry.skills,
          resolution: "REVIEW_SKILL_REGISTRY",
          requires_human_review: true,
        }),
      );
      continue;
    }
    const actual = hashTree(root, `${CANONICAL.skillsRoot}/${skill.id}`);
    if (actual.digest !== skill.content_hash || (typeof skill.file_count === "number" && actual.fileCount !== skill.file_count)) {
      mismatched += 1;
      findings.push(
        createFinding(
          "SKILL_TAMPERED",
          "CRITICAL",
          `El contenido de ${skill.id} no coincide con el hash registrado (registro ${skill.content_hash.slice(0, 12)}…, actual ${actual.digest.slice(0, 12)}…).`,
          {
            subject: `${CANONICAL.skillsRoot}/${skill.id}`,
            canonical_authority: CANONICAL.registry.skills,
            resolution: "REVIEW_SKILL_CONTENT_AND_REGENERATE_REGISTRY",
            requires_human_review: true,
          },
        ),
      );
      continue;
    }
    verified += 1;
  }

  for (const id of onDiskIds) {
    if (registeredIds.has(id)) continue;
    findings.push(
      createFinding("SKILL_UNREGISTERED", "HIGH", `El skill ${id} existe en disco y no está en el registro canónico.`, {
        subject: `${CANONICAL.skillsRoot}/${id}`,
        canonical_authority: CANONICAL.registry.skills,
        resolution: "REGENERATE_SKILL_REGISTRY",
        requires_human_review: true,
      }),
    );
  }

  const verifiedEvidence = [];
  const evidenceFiles = walkFiles(root, ".agents/evidence").filter((file) => file.endsWith(".json"));
  const expectedPaths = new Set(EXPECTED_EVIDENCE.map((entry) => entry.path));
  const allowedPaths = new Set([...expectedPaths, CANONICAL.evidence.integrity]);
  for (const expected of EXPECTED_EVIDENCE) {
    if (exists(root, expected.path)) continue;
    findings.push(
      createFinding("EVIDENCE_MISSING", "HIGH", `Falta la evidencia esperada ${expected.path} (${expected.kind}).`, {
        subject: expected.path,
        canonical_authority: CANONICAL.constitution,
        resolution: "REGENERATE_EVIDENCE",
        requires_human_review: true,
      }),
    );
  }
  for (const file of evidenceFiles) {
    if (!allowedPaths.has(file)) {
      findings.push(
        createFinding("EVIDENCE_UNEXPECTED", "MEDIUM", `Evidencia no declarada en ${file}; revisar si debe registrarse.`, {
          subject: file,
          canonical_authority: CANONICAL.constitution,
          resolution: "REVIEW_EVIDENCE_INVENTORY",
        }),
      );
      continue;
    }
    let envelope;
    try {
      envelope = JSON.parse(readText(root, file));
    } catch (error) {
      findings.push(
        createFinding("EVIDENCE_UNREADABLE", "CRITICAL", `${file} no es JSON válido: ${error.message}`, {
          subject: file,
          canonical_authority: CANONICAL.contracts.evidence,
          resolution: "REGENERATE_EVIDENCE",
          requires_human_review: true,
        }),
      );
      continue;
    }
    const schemaErrors = validateAgainstSchema(evidenceSchema, envelope, { path: "$" });
    if (schemaErrors.length > 0) {
      findings.push(
        createFinding("EVIDENCE_SCHEMA_VIOLATION", "HIGH", `${file} incumple evidence.schema.json: ${schemaErrors.slice(0, 3).join("; ")}`, {
          subject: file,
          canonical_authority: CANONICAL.contracts.evidence,
          resolution: "REGENERATE_EVIDENCE",
          requires_human_review: true,
        }),
      );
    }
    const digestErrors = verifyEnvelopeDigest(envelope);
    if (digestErrors.length > 0) {
      findings.push(
        createFinding("EVIDENCE_DIGEST_MISMATCH", "CRITICAL", `${file}: ${digestErrors.join("; ")}`, {
          subject: file,
          canonical_authority: CANONICAL.contracts.evidence,
          resolution: "REVIEW_EVIDENCE_AND_REGENERATE",
          requires_human_review: true,
        }),
      );
      continue;
    }
    // El informe de integridad se valida (esquema + digest) pero no se incluye
    // en su propia lista de evidencias verificadas para no ser circular.
    if (file === CANONICAL.evidence.integrity) continue;
    verifiedEvidence.push({ path: file, kind: envelope.kind, result: envelope.result, digest: envelope.digest });
  }

  const payload = {
    skills: {
      registry: registeredSkills.length,
      on_disk: onDiskIds.length,
      verified,
      mismatched,
      missing,
      unregistered: onDiskIds.filter((id) => !registeredIds.has(id)).length,
    },
    evidence: {
      verified: verifiedEvidence.sort((left, right) => left.path.localeCompare(right.path)),
      expected: EXPECTED_EVIDENCE.length,
      self_report: CANONICAL.evidence.integrity,
    },
    algorithms: {
      skill_tree_hash: "sha256 de líneas ordenadas '<ruta-relativa-al-skill>\\0<sha256(archivo)>\\n'",
      evidence_digest: "sha256 del JSON canónico (claves ordenadas) del sobre sin el campo digest",
    },
  };

  const evidence = buildEnvelope({
    kind: "integrity_report",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return { payload, evidence, findings, result: resultFromFindings(findings) };
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const report = verifyIntegrity(root);
  const serialized = serializeEnvelope(report.evidence);

  if (options.check) {
    const stale = !exists(root, CANONICAL.evidence.integrity) || readText(root, CANONICAL.evidence.integrity) !== serialized;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, stale, payload: report.payload, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · verify-integrity --check");
      printKeyValues([
        ["skills verificados", report.payload.skills.verified],
        ["skills alterados", report.payload.skills.mismatched],
        ["evidencias verificadas", report.payload.evidence.verified.length],
        ["informe de integridad", stale ? "DESACTUALIZADO" : "actualizado"],
      ]);
      printFindings(report.findings);
      printOutcome(report.result, { stale });
    }
    process.exitCode = report.result === "fail" || stale ? 1 : 0;
    return;
  }

  if (options.write) {
    writeJson(root, CANONICAL.evidence.integrity, report.evidence);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, written: CANONICAL.evidence.integrity, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · verify-integrity --write");
      printKeyValues([
        ["skills verificados", report.payload.skills.verified],
        ["skills alterados", report.payload.skills.mismatched],
        ["evidencias verificadas", report.payload.evidence.verified.length],
      ]);
      printFindings(report.findings);
      printOutcome(report.result, { wrote: CANONICAL.evidence.integrity });
    }
    process.exitCode = report.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: report.result, payload: report.payload, findings: report.findings }, null, 2)}\n`);
    process.exitCode = report.result === "fail" ? 1 : 0;
    return;
  }
  printHeader("TAMV Genesis v4 · verify-integrity");
  printKeyValues([
    ["skills en registro", report.payload.skills.registry],
    ["skills verificados", report.payload.skills.verified],
    ["skills alterados", report.payload.skills.mismatched],
    ["skills ausentes", report.payload.skills.missing],
    ["skills sin registrar", report.payload.skills.unregistered],
    ["evidencias verificadas", report.payload.evidence.verified.length],
  ]);
  printFindings(report.findings);
  printOutcome(report.result);
  process.exitCode = report.result === "fail" ? 1 : 0;
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
