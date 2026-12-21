import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  COPYLEFT_LICENSES,
  FORBIDDEN_CLAIMS,
  buildCommunityModules,
  deriveVerifiedState,
  validateCommunityModules,
} from "../lib/community/modules.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const readJson = (path) => JSON.parse(read(path));

const registry = readJson("data/community/modules.json");
const groups = readJson("data/community/groups.json");
const federations = readJson("services/latido-g/config/federations.json");

const canonicalCodes = groups.groups
  .slice()
  .sort((a, b) => a.sortOrder - b.sortOrder)
  .map((group) => group.federationCode);

function observedFor(predicate) {
  const observed = {};
  for (const module of registry.modules) {
    for (const path of [...module.evidence, ...module.tests]) {
      observed[path] = predicate(module, path);
    }
  }
  return observed;
}

test("el registro usa sólo las siete federaciones canónicas existentes", () => {
  assert.deepEqual(canonicalCodes, ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
  assert.deepEqual(
    groups.groups.map((group) => group.id).sort(),
    [...federations.defined].sort(),
  );
  assert.equal(federations.pending_definition_count, 0);
});

test("el registro cumple sus reglas de evidencia y no se contradice", () => {
  assert.deepEqual(validateCommunityModules(registry, { federationCodes: canonicalCodes }), []);
  assert.equal(registry.schema, "tamv-community-modules/v1");
  assert.equal(registry.status, "proposed");
  assert.equal(registry.ratification, "none");
  assert.equal(registry.legalEntity, null);
  assert.equal(registry.upstream.length, 20);
  assert.equal(registry.modules.length, 6);
});

test("cada módulo declara federación canónica, límites y upstream existente", () => {
  const upstream = new Set(registry.upstream.map((entry) => entry.repo));
  for (const module of registry.modules) {
    assert.ok(module.federationCodes.length > 0, module.id);
    for (const code of module.federationCodes) assert.ok(canonicalCodes.includes(code), `${module.id}: ${code}`);
    assert.ok(module.notIncludedEs.length > 0, `${module.id}: notIncludedEs`);
    assert.ok(module.notIncludedEn.length > 0, `${module.id}: notIncludedEn`);
    for (const repo of module.upstream) assert.ok(upstream.has(repo), `${module.id}: ${repo}`);
  }
});

test("ningún repositorio upstream se declara incorporado y el copyleft queda como referencia", () => {
  assert.equal(registry.upstream.filter((entry) => entry.integration !== "none").length, 0);
  for (const entry of registry.upstream) {
    assert.ok(typeof entry.license === "string" && entry.license.length > 0, entry.repo);
    if (COPYLEFT_LICENSES.includes(entry.license)) assert.equal(entry.integration, "none", entry.repo);
  }
});

test("el registro no contiene afirmaciones que este repositorio no puede probar", () => {
  const serialized = JSON.stringify(registry);
  for (const claim of FORBIDDEN_CLAIMS) {
    assert.equal(serialized.includes(claim), false, `afirmación prohibida: ${claim}`);
  }
});

test("toda evidencia y prueba citada existe en el árbol", () => {
  const missing = [];
  for (const module of registry.modules) {
    for (const path of [...module.evidence, ...module.tests]) {
      if (!existsSync(join(root, path))) missing.push(`${module.id}: ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("con toda la evidencia presente, el estado verificado iguala al declarado", () => {
  const report = buildCommunityModules({
    registry,
    generatedAt: "2026-12-09T00:00:00.000Z",
    observed: observedFor(() => true),
  });

  for (const module of report.modules) assert.equal(module.verifiedState, module.declaredState, module.id);
  assert.equal(report.summary.modules, 6);
  assert.equal(report.summary.implementedLocal, 1);
  assert.equal(report.summary.partialLocal, 3);
  assert.equal(report.summary.declared, 2);
  assert.equal(report.summary.blocked, 0);
  assert.equal(report.summary.incorporatedRepos, 0);
  assert.equal(report.summary.evidenceMissing, 0);
  assert.equal(report.governance.legalEntity, null);
});

test("si falta la evidencia, el estado baja y nunca sube", () => {
  const report = buildCommunityModules({
    registry,
    generatedAt: "2026-12-09T00:00:00.000Z",
    observed: observedFor(() => false),
  });

  const byId = new Map(report.modules.map((module) => [module.id, module]));
  for (const module of report.modules) {
    if (module.declaredState === "declared") {
      assert.equal(module.verifiedState, "declared", module.id);
    } else {
      assert.equal(module.verifiedState, "blocked", module.id);
    }
  }
  assert.equal(byId.get("governance-docs").verifiedState, "blocked");
  assert.equal(report.summary.blocked, 4);
  assert.equal(report.summary.declared, 2);
  assert.ok(report.summary.evidenceMissing > 0);

  assert.equal(deriveVerifiedState("declared", [{ path: "x", observed: true }], [{ path: "y", observed: true }]), "declared");
  assert.equal(deriveVerifiedState("blocked", [{ path: "x", observed: true }], [{ path: "y", observed: true }]), "blocked");
});

test("una sola ruta ausente degrada sin marcar el módulo como inexistente", () => {
  const governance = registry.modules.find((module) => module.id === "governance-docs");
  const missingPath = governance.evidence[0];
  const observed = observedFor((module, path) => !(module.id === "governance-docs" && path === missingPath));

  const report = buildCommunityModules({ registry, generatedAt: "2026-12-09T00:00:00.000Z", observed });
  const entry = report.modules.find((module) => module.id === "governance-docs");
  assert.equal(entry.verifiedState, "partial-local");
  assert.equal(entry.evidence.find((item) => item.path === missingPath).observed, false);
});

test("el registro se publica en API, página, OpenAPI, sitemap y documentación", () => {
  for (const path of [
    "data/community/modules.json",
    "lib/community/modules.ts",
    "lib/community/modules-probe.ts",
    "app/api/v1/community/modules/route.ts",
    "app/comunidad/modulos/page.tsx",
    "docs/community/modules.md",
    "lib/community/zero-unanswered.ts",
    "lib/licensing/settlement-record.ts",
  ]) {
    assert.ok(existsSync(join(root, path)), "missing artifact: " + path);
  }

  const route = read("app/api/v1/community/modules/route.ts");
  assert.match(route, /export const runtime = "nodejs"/);
  assert.match(route, /enforcePublicRateLimit/);
  assert.match(route, /scope: "community-modules"/);
  assert.match(route, /apiError\("El registro de módulos comunitarios no está disponible\."\, 503\)/);

  const page = read("app/comunidad/modulos/page.tsx");
  assert.match(page, /\/api\/v1\/community\/modules/);
  assert.match(page, /verifiedState/);
  assert.match(page, /declaredState/);

  const openapi = read("public/openapi.yaml");
  assert.match(openapi, /^ {2}\/api\/v1\/community\/modules:$/m);
  assert.match(openapi, /^ {4}CommunityModules:$/m);
  assert.match(openapi, /not a royalty on Apache-2\.0/);
  assert.match(openapi, /declared state and a verified state that can only/);

  const sitemap = read("app/sitemap.ts");
  assert.match(sitemap, /"\/comunidad\/modulos"/);

  assert.match(read("docs/community/README.md"), /\[Mapa de módulos comunitarios\]\(modules\.md\)/);
  assert.match(read("docs/README.md"), /\[Community module map\]\(community\/modules\.md\)/);
  assert.match(read("GOVERNANCE.md"), /data\/community\/modules\.json/);
});

test("el planificador de cero respuestas no promete notificaciones ni asignación", () => {
  const source = read("lib/community/zero-unanswered.ts");
  assert.match(source, /"unassigned"/);
  assert.match(source, /NO asigna personas/);
  assert.doesNotMatch(source, /\bfetch\(/);
  assert.doesNotMatch(source, /smtp|nodemailer|sendgrid/i);
});

test("el expediente de liquidación distingue cálculo de transferencia confirmada", () => {
  const source = read("lib/licensing/settlement-record.ts");
  assert.match(source, /CALCULATED/);
  assert.match(source, /INSTRUCTED/);
  assert.match(source, /SETTLED/);
  assert.match(source, /No existe un estado "SETTLED_DIRECTLY"/);
  assert.match(source, /No se ha movido dinero/);
});
