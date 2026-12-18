#!/usr/bin/env node
/**
 * Valida el registro canónico F1–F7, los adaptadores de taxonomías divergentes
 * y su alineación con el runtime, la migración 0047, las rutas y las fuentes
 * heredadas. Falla cerrado ante cualquier deriva.
 *
 * Uso:
 *   node --experimental-strip-types scripts/check-federation-registry.mjs
 *   node --experimental-strip-types scripts/check-federation-registry.mjs --json
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import {
  federationRegistryDigest,
  legacyTaxonomyItemCount,
  parseFederationRegistry,
  parseTaxonomyAdapters,
  resolveLegacyFederation,
} from "../lib/federation/canonical-registry.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const readJson = (path) => JSON.parse(read(path));
const toPosix = (value) => value.split(sep).join("/");

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function assertFileExists(path, label) {
  const filePath = path.split("#")[0];
  assert(existsSync(join(ROOT, filePath)), `${label}: no existe ${filePath}`);
}

function federationRouteFiles(directory) {
  const output = [];
  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) output.push(...federationRouteFiles(fullPath));
    else if (entry === "route.ts") output.push(fullPath);
  }
  return output;
}

function routePathFromFile(file) {
  const relativePath = toPosix(relative(join(ROOT, "app"), file));
  const withoutFile = relativePath.replace(/\/route\.ts$/u, "");
  return "/" + withoutFile.replace(/\[([^\]]+)\]/gu, "{$1}");
}

function methodsFromRouteSource(source) {
  const methods = [];
  for (const match of source.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/gu)) {
    methods.push(match[1]);
  }
  return methods;
}

function sqlUnescape(value) {
  return value.replaceAll("''", "'");
}

function verifyRoutes(registry) {
  const routeDir = join(ROOT, "app", "api", "v1", "federation");
  assert(existsSync(routeDir), "no existe app/api/v1/federation");
  const actual = new Set();
  for (const file of federationRouteFiles(routeDir)) {
    const routePath = routePathFromFile(file);
    const source = readFileSync(file, "utf8");
    for (const method of methodsFromRouteSource(source)) {
      actual.add(`${method} ${routePath}`);
    }
  }
  const declared = new Set(
    registry.sharedContracts.routes.map((route) => `${route.method} ${route.path}`),
  );
  const missing = [...actual].filter((key) => !declared.has(key));
  const extra = [...declared].filter((key) => !actual.has(key));
  assert(
    missing.length === 0 && extra.length === 0,
    `rutas desalineadas: faltan en el registro [${missing.join(", ")}]; sobran [${extra.join(", ")}]`,
  );
  return { verified: actual.size };
}

function verifyMigration0047(registry) {
  const source = read("migrations/0047_tamv_heptafederation_runtime.sql");
  const rows = new Map();
  for (const match of source.matchAll(
    /\('tamv-hepta-operational-v2',\s*'(F\d)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)'\)/gu,
  )) {
    rows.set(match[1], {
      name: sqlUnescape(match[2]),
      responsibility: sqlUnescape(match[3]),
    });
  }
  assert(rows.size === registry.federations.length, "migración 0047: no se encontraron las siete filas del perfil v2");
  for (const federation of registry.federations) {
    const row = rows.get(federation.code);
    assert(row, `migración 0047: falta la fila de ${federation.code}`);
    assert(
      row.name === federation.name,
      `migración 0047: nombre de ${federation.code} desalineado ("${row.name}" ≠ "${federation.name}")`,
    );
    assert(
      row.responsibility === federation.responsibility,
      `migración 0047: responsabilidad de ${federation.code} desalineada`,
    );
  }
  const capabilities = read("migrations/0049_tamv_federation_node_capabilities.sql");
  assert(
    capabilities.includes("tamv_federation_nodes_knowledge_f4") &&
      capabilities.includes("tamv_federation_nodes_isabella_f5") &&
      capabilities.includes("tamv_federation_jobs_knowledge_f4") &&
      capabilities.includes("tamv_federation_jobs_isabella_f5"),
    "migración 0049: faltan restricciones de tareas F4/F5",
  );
}

function verifyRuntimeIntegration(registry) {
  const runtime = read("lib/federation/heptafederation-runtime.ts");
  assert(
    runtime.includes("config/federations/registry.v2.json") &&
      runtime.includes("parseFederationRegistry(registryJson)") &&
      runtime.includes("CANONICAL_FEDERATION_REGISTRY.federations.map") &&
      runtime.includes("isFederationTaskAllowed(CANONICAL_FEDERATION_REGISTRY"),
    "runtime: no deriva la taxonomía y las tareas permitidas del registro canónico",
  );
  assert(
    !runtime.includes("export const FEDERATION_DOMAINS = ["),
    "runtime: FEDERATION_DOMAINS volvió a duplicar la taxonomía en lugar de derivarla",
  );
  for (const federation of registry.federations) {
    assert(
      !runtime.includes(`name: "${federation.name}"`),
      `runtime: el nombre canónico de ${federation.code} está duplicado en el código`,
    );
    for (const path of federation.evidence) assertFileExists(path, `evidencia de ${federation.code}`);
    for (const path of federation.migrations) assertFileExists(path, `migración de ${federation.code}`);
  }
  const bootstrap = read("scripts/bootstrap-heptafederation.mjs");
  assert(
    bootstrap.includes("parseFederationRegistry") &&
      bootstrap.includes("config/federations/registry.v2.json") &&
      bootstrap.includes("registry.federations.map"),
    "bootstrap: no lee las siete federaciones del registro canónico",
  );
  for (const federation of registry.federations) {
    assert(
      !bootstrap.includes(`'${federation.name}'`),
      `bootstrap: el nombre de ${federation.code} sigue duplicado en el script`,
    );
  }
}

function verifyTaxonomySources(catalog) {
  const readSources = (taxonomy) =>
    taxonomy.sourceRefs.map((ref) => read(ref.split("#")[0])).join("\n");
  const byId = new Map(catalog.taxonomies.map((taxonomy) => [taxonomy.id, taxonomy]));

  const repositoryAreas = byId.get("tamv-repository-areas");
  assert(repositoryAreas, "adaptadores: falta la taxonomía tamv-repository-areas");
  const hcu = readJson("data/seed/hcu-federation-model.json");
  const expectedHcu = hcu.domains.map((domain) => ({
    legacyId: domain.id,
    code: domain.federationCode,
    label: domain.nameEs,
  }));
  assert(
    JSON.stringify(repositoryAreas.items) === JSON.stringify(expectedHcu),
    "adaptadores: los elementos de tamv-repository-areas no coinciden con data/seed/hcu-federation-model.json",
  );
  const latido = readJson("services/latido-g/config/federations.json");
  assert(
    JSON.stringify(latido.defined) === JSON.stringify(expectedHcu.map((item) => item.legacyId)),
    "adaptadores: el roster de LATIDO-G difiere del perfil HCU",
  );

  const functional = byId.get("isabella-functional-f1-f7");
  assert(functional, "adaptadores: falta la taxonomía isabella-functional-f1-f7");
  const capabilities = readJson("data/isabella/capabilities.json");
  const expectedFunctional = capabilities.federations.map((federation) => ({
    legacyId: federation.id,
    code: federation.id,
    label: federation.name,
  }));
  assert(
    JSON.stringify(functional.items) === JSON.stringify(expectedFunctional),
    "adaptadores: los elementos de isabella-functional-f1-f7 no coinciden con data/isabella/capabilities.json",
  );

  const yunRegistry = byId.get("isabella-yun-registry");
  assert(yunRegistry, "adaptadores: falta la taxonomía isabella-yun-registry");
  const yunSource = read("services/isabella/src/federation/registry.ts");
  for (const item of yunRegistry.items) {
    assert(
      new RegExp(`id:\\s*${item.legacyId}\\b`, "u").test(yunSource) &&
        yunSource.includes(`yun: '${item.code}'`),
      `adaptadores: ${item.code}/${item.legacyId} no aparece en el registro YUN`,
    );
  }

  const engineLabels = byId.get("isabella-engine-labels");
  assert(engineLabels, "adaptadores: falta la taxonomía isabella-engine-labels");
  const engineSource = read("services/isabella/src/isabella/engine.ts");
  for (const item of engineLabels.items) {
    assert(
      engineSource.includes(`'${item.legacyId}'`),
      `adaptadores: etiqueta ${item.legacyId} ausente en engine.ts`,
    );
  }

  const meta = byId.get("isabella-meta-orchestrator-master");
  assert(meta, "adaptadores: falta la taxonomía isabella-meta-orchestrator-master");
  const metaSource = readSources(meta);
  for (const item of meta.items) {
    assert(
      metaSource.includes(`'${item.legacyId}'`),
      `adaptadores: federación maestra ${item.legacyId} ausente en el meta-orquestador`,
    );
  }

  const policy = byId.get("latamv-policy-federations");
  assert(policy, "adaptadores: falta la taxonomía latamv-policy-federations");
  const policySource = readSources(policy);
  for (const item of policy.items) {
    assert(
      policySource.includes(`"${item.legacyId}"`),
      `adaptadores: federación ${item.legacyId} ausente en el adaptador de políticas LATAMV`,
    );
  }

  for (const taxonomy of catalog.taxonomies) {
    for (const ref of taxonomy.sourceRefs) assertFileExists(ref, `fuente de ${taxonomy.id}`);
  }
  for (const decision of catalog.decisions) {
    assertFileExists(decision.sourceRef, `decisión ${decision.id}`);
  }
}

function main() {
  const registry = parseFederationRegistry(readJson("config/federations/registry.v2.json"));
  const adapters = parseTaxonomyAdapters(readJson("config/federations/taxonomy-adapters.v1.json"), registry);

  const routes = verifyRoutes(registry);
  verifyMigration0047(registry);
  verifyRuntimeIntegration(registry);
  verifyTaxonomySources(adapters);

  const assignedOwners = registry.federations.filter(
    (federation) => federation.functionalOwner.status === "ASSIGNED",
  ).length;
  const operationalStates = registry.federations.reduce((counts, federation) => {
    counts[federation.operationalState.status] = (counts[federation.operationalState.status] ?? 0) + 1;
    return counts;
  }, {});
  const resolutionCounts = { MAPPED: 0, NO_EQUIVALENCE: 0, UNMAPPED: 0 };
  for (const taxonomy of adapters.taxonomies) {
    for (const item of taxonomy.items) {
      const resolution = resolveLegacyFederation(adapters, taxonomy.id, item.legacyId);
      resolutionCounts[resolution.status] += 1;
    }
  }
  assert(
    resolutionCounts.UNMAPPED === legacyTaxonomyItemCount(adapters) ||
      resolutionCounts.MAPPED + resolutionCounts.NO_EQUIVALENCE > 0,
    "adaptadores: estado de resolución inconsistente",
  );

  const summary = {
    ok: true,
    profileId: registry.profileId,
    profileVersion: registry.profileVersion,
    registryRevision: registry.registryRevision,
    effectiveFrom: registry.effectiveFrom,
    digest: federationRegistryDigest(registry),
    federationCount: registry.federations.length,
    assignedFunctionalOwners: assignedOwners,
    unassignedFunctionalOwners: registry.federations.length - assignedOwners,
    routeCount: routes.verified,
    operationalStates,
    divergentTaxonomies: adapters.taxonomies.length,
    legacyItems: legacyTaxonomyItemCount(adapters),
    decisions: adapters.decisions.length,
    resolutionCounts,
  };

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  console.log("Registro federativo canónico: OK");
  console.log(`  perfil: ${summary.profileId}@${summary.profileVersion} (revisión ${summary.registryRevision}, vigente desde ${summary.effectiveFrom})`);
  console.log(`  digest: ${summary.digest}`);
  console.log(`  federaciones: ${summary.federationCount}/7; propietarios funcionales asignados: ${summary.assignedFunctionalOwners}/7`);
  console.log(`  rutas del perfil verificadas contra Route Handlers: ${summary.routeCount}/${summary.routeCount}`);
  console.log(`  estado operativo declarado: ${JSON.stringify(summary.operationalStates)}`);
  console.log(`  taxonomías divergentes: ${summary.divergentTaxonomies} (${summary.legacyItems} elementos); decisiones registradas: ${summary.decisions}; resolución: ${JSON.stringify(summary.resolutionCounts)}`);
}

try {
  main();
} catch (error) {
  console.error(`Registro federativo canónico: FAIL — ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
