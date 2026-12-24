import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  CANONICAL_FEDERATION_CODES,
  CANONICAL_FEDERATION_TASKS,
  FEDERATION_ADAPTERS_SCHEMA,
  FEDERATION_REGISTRY_DIGEST_DOMAIN,
  FEDERATION_REGISTRY_SCHEMA,
  FederationRegistryError,
  federationRegistryDigest,
  isFederationTaskAllowed,
  legacyTaxonomyItemCount,
  parseFederationRegistry,
  parseTaxonomyAdapters,
  resolveLegacyFederation,
} from "../lib/federation/canonical-registry.ts";
import { canonicalJson, sha256Hex } from "../lib/msr/v2/canonical.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const readJson = (path) => JSON.parse(read(path));

const registryJson = readJson("config/federations/registry.v2.json");
const adaptersJson = readJson("config/federations/taxonomy-adapters.v1.json");
const registry = parseFederationRegistry(registryJson);
const adapters = parseTaxonomyAdapters(adaptersJson, registry);

function expectRegistryError(run, code) {
  assert.throws(
    run,
    (error) => error instanceof FederationRegistryError && error.code === code,
    `Se esperaba FederationRegistryError(${code})`,
  );
}

test("el registro canónico v2 fija el perfil operativo y siete federaciones F1–F7 en orden", () => {
  assert.equal(registry.schema, FEDERATION_REGISTRY_SCHEMA);
  assert.equal(registry.schema, "tamv-federation-registry/v2");
  assert.equal(registry.profileId, "tamv-hepta-operational-v2");
  assert.equal(registry.profileVersion, "2.0.0");
  assert.equal(registry.registryRevision, 2);
  assert.equal(registry.effectiveFrom, "2026-12-22");
  assert.equal(registry.taxonomyScope, "canonical-operational-profile-only");
  assert.deepEqual(registry.federations.map(({ code }) => code), [...CANONICAL_FEDERATION_CODES]);
  assert.deepEqual(registry.sharedContracts.knownTaskTypes, [...CANONICAL_FEDERATION_TASKS]);
  assert.equal(registry.federations.length, 7);

  for (const federation of registry.federations) {
    assert.equal(isFederationTaskAllowed(registry, federation.code, "runtime.health"), true);
    assert.equal(isFederationTaskAllowed(registry, federation.code, "federation.echo"), true);
    assert.deepEqual(federation.functionalOwner.status, "UNASSIGNED");
    assert.deepEqual(federation.allowedDependencies, []);
    assert.deepEqual(federation.availability, {
      minLiveNodes: 1,
      heartbeatFreshnessSeconds: 90,
      requiredForAllFederationsLive: true,
    });
    assert.equal(federation.operationalState.status, "UNVERIFIED");
    assert.ok(federation.operationalState.gaps.length > 0);
  }

  assert.equal(isFederationTaskAllowed(registry, "F4", "knowledge.lookup"), true);
  assert.equal(isFederationTaskAllowed(registry, "F5", "knowledge.lookup"), false);
  assert.equal(isFederationTaskAllowed(registry, "F5", "isabella.inference"), true);
  assert.equal(isFederationTaskAllowed(registry, "F4", "isabella.inference"), false);
  assert.deepEqual(
    registry.federations.map(({ code, allowedTasks }) => [code, [...allowedTasks]]),
    [
      ["F1", ["runtime.health", "federation.echo"]],
      ["F2", ["runtime.health", "federation.echo"]],
      ["F3", ["runtime.health", "federation.echo"]],
      ["F4", ["runtime.health", "federation.echo", "knowledge.lookup"]],
      ["F5", ["runtime.health", "federation.echo", "isabella.inference"]],
      ["F6", ["runtime.health", "federation.echo"]],
      ["F7", ["runtime.health", "federation.echo"]],
    ],
  );
});

test("la migración 0047 coincide con el registro y las referencias declaradas existen", () => {
  const migration = read("migrations/0047_tamv_heptafederation_runtime.sql");
  const rows = new Map();
  for (const match of migration.matchAll(
    /\('tamv-hepta-operational-v2',\s*'(F\d)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)'\)/gu,
  )) {
    const unescape = (value) => value.replaceAll("''", "'");
    rows.set(match[1], { name: unescape(match[2]), responsibility: unescape(match[3]) });
  }
  assert.equal(rows.size, 7);
  for (const federation of registry.federations) {
    assert.deepEqual(rows.get(federation.code), {
      name: federation.name,
      responsibility: federation.responsibility,
    });
    for (const path of [...federation.migrations, ...federation.evidence]) {
      assert.ok(existsSync(join(root, path)), `falta la ruta declarada ${path}`);
    }
  }
});

test("el digest del registro es determinista, separado por dominio y cambia si cambia el contenido", () => {
  const expected = federationRegistryDigest(registry);
  assert.match(expected, /^sha256:[a-f0-9]{64}$/u);
  assert.equal(federationRegistryDigest(registry), expected);
  assert.equal(federationRegistryDigest(parseFederationRegistry(structuredClone(registryJson))), expected);
  assert.equal(
    sha256Hex(
      canonicalJson({
        domain: FEDERATION_REGISTRY_DIGEST_DOMAIN,
        schema: registry.schema,
        value: registry,
      }),
    ),
    expected.slice("sha256:".length),
  );

  const changedJson = structuredClone(registryJson);
  changedJson.statement += " Cambio de prueba.";
  const changed = parseFederationRegistry(changedJson);
  assert.notEqual(federationRegistryDigest(changed), expected);
});

test("el parser rechaza cobertura incompleta, campos desconocidos y políticas de tareas inválidas", () => {
  const withoutF7 = structuredClone(registryJson);
  withoutF7.federations.pop();
  expectRegistryError(() => parseFederationRegistry(withoutF7), "REGISTRY_COVERAGE_INVALID");

  const reordered = structuredClone(registryJson);
  [reordered.federations[0], reordered.federations[1]] = [reordered.federations[1], reordered.federations[0]];
  expectRegistryError(() => parseFederationRegistry(reordered), "REGISTRY_COVERAGE_INVALID");

  const unknownField = structuredClone(registryJson);
  unknownField.unexpected = true;
  expectRegistryError(() => parseFederationRegistry(unknownField), "REGISTRY_UNKNOWN_FIELD");

  const wrongProfile = structuredClone(registryJson);
  wrongProfile.profileId = "otro-perfil";
  expectRegistryError(() => parseFederationRegistry(wrongProfile), "REGISTRY_PROFILE_INVALID");

  const f1WithKnowledge = structuredClone(registryJson);
  f1WithKnowledge.federations[0].allowedTasks.push("knowledge.lookup");
  expectRegistryError(() => parseFederationRegistry(f1WithKnowledge), "REGISTRY_TASK_POLICY_INVALID");

  const f4WithoutKnowledge = structuredClone(registryJson);
  f4WithoutKnowledge.federations[3].allowedTasks = ["runtime.health", "federation.echo"];
  expectRegistryError(() => parseFederationRegistry(f4WithoutKnowledge), "REGISTRY_TASK_POLICY_INVALID");

  const f5WithoutInference = structuredClone(registryJson);
  f5WithoutInference.federations[4].allowedTasks = ["runtime.health", "federation.echo"];
  expectRegistryError(() => parseFederationRegistry(f5WithoutInference), "REGISTRY_TASK_POLICY_INVALID");

  const assignedWithoutOwner = structuredClone(registryJson);
  assignedWithoutOwner.federations[0].functionalOwner.status = "ASSIGNED";
  expectRegistryError(() => parseFederationRegistry(assignedWithoutOwner), "REGISTRY_OWNER_INVALID");

  const verifiedWithoutEvidence = structuredClone(registryJson);
  verifiedWithoutEvidence.federations[0].operationalState.status = "VERIFIED_PRODUCTION";
  expectRegistryError(() => parseFederationRegistry(verifiedWithoutEvidence), "REGISTRY_PATH_INVALID");

  const missingF5DedicatedRoute = structuredClone(registryJson);
  missingF5DedicatedRoute.federations[4].contracts.dedicatedRoutes = [];
  expectRegistryError(() => parseFederationRegistry(missingF5DedicatedRoute), "REGISTRY_CONTRACT_ROUTE_MISSING");

  const badRoute = structuredClone(registryJson);
  badRoute.sharedContracts.routes[0].path = "/api/v1/federation/../secreto";
  expectRegistryError(() => parseFederationRegistry(badRoute), "REGISTRY_ROUTE_INVALID");

  const duplicateRoute = structuredClone(registryJson);
  duplicateRoute.sharedContracts.routes.push(structuredClone(duplicateRoute.sharedContracts.routes[0]));
  expectRegistryError(() => parseFederationRegistry(duplicateRoute), "REGISTRY_ROUTE_DUPLICATE");
});

test("el catálogo de adaptadores declara seis taxonomías divergentes y por defecto no mapea ninguna", () => {
  assert.equal(adapters.schema, FEDERATION_ADAPTERS_SCHEMA);
  assert.equal(adapters.schema, "tamv-federation-taxonomy-adapters/v1");
  assert.equal(adapters.targetProfileId, registry.profileId);
  assert.equal(adapters.targetProfileVersion, registry.profileVersion);
  assert.equal(adapters.mappingPolicy.defaultOutcome, "UNMAPPED");
  assert.equal(adapters.decisions.length, 0);
  assert.equal(adapters.taxonomies.length, 6);
  assert.equal(legacyTaxonomyItemCount(adapters), 42);

  assert.deepEqual(
    adapters.taxonomies.map(({ id, items }) => [id, items.length]),
    [
      ["tamv-repository-areas", 7],
      ["isabella-functional-f1-f7", 7],
      ["isabella-yun-registry", 7],
      ["isabella-engine-labels", 7],
      ["isabella-meta-orchestrator-master", 7],
      ["latamv-policy-federations", 7],
    ],
  );

  for (const taxonomy of adapters.taxonomies) {
    for (const sourceRef of taxonomy.sourceRefs) {
      assert.ok(existsSync(join(root, sourceRef.split("#", 1)[0])), `fuente inexistente: ${sourceRef}`);
    }
    for (const item of taxonomy.items) {
      const resolution = resolveLegacyFederation(adapters, taxonomy.id, item.legacyId);
      assert.deepEqual(resolution, {
        status: "UNMAPPED",
        canonicalCode: null,
        taxonomyId: taxonomy.id,
        legacyId: item.legacyId,
        reason: "NO_RECORDED_DECISION",
      });
    }
  }
});

test("los adaptadores sólo resuelven correspondencias con decisión explícita MAPPED o NO_EQUIVALENCE", () => {
  const explicitJson = structuredClone(adaptersJson);
  explicitJson.decisions = [
    {
      id: "test-map-f1-cognitive",
      taxonomyId: "isabella-functional-f1-f7",
      legacyId: "F1",
      outcome: "MAPPED",
      canonicalCode: "F5",
      decidedBy: "prueba-automatizada",
      decidedAt: "2026-12-17",
      rationale: "Decisión sintética exclusiva de la prueba, no política del repositorio.",
      sourceRef: "docs/architecture/federation-reconciliation.md",
    },
    {
      id: "test-no-equivalence-yun-7",
      taxonomyId: "isabella-yun-registry",
      legacyId: "7",
      outcome: "NO_EQUIVALENCE",
      decidedBy: "prueba-automatizada",
      decidedAt: "2026-12-17",
      rationale: "Decisión sintética exclusiva de la prueba, no política del repositorio.",
      sourceRef: "docs/architecture/federation-reconciliation.md",
    },
  ];
  const explicit = parseTaxonomyAdapters(explicitJson, registry);
  assert.deepEqual(resolveLegacyFederation(explicit, "isabella-functional-f1-f7", "F1"), {
    status: "MAPPED",
    canonicalCode: "F5",
    taxonomyId: "isabella-functional-f1-f7",
    legacyId: "F1",
    decisionId: "test-map-f1-cognitive",
  });
  assert.deepEqual(resolveLegacyFederation(explicit, "isabella-functional-f1-f7", "F2"), {
    status: "UNMAPPED",
    canonicalCode: null,
    taxonomyId: "isabella-functional-f1-f7",
    legacyId: "F2",
    reason: "NO_RECORDED_DECISION",
  });
  assert.deepEqual(resolveLegacyFederation(explicit, "isabella-yun-registry", "7"), {
    status: "NO_EQUIVALENCE",
    canonicalCode: null,
    taxonomyId: "isabella-yun-registry",
    legacyId: "7",
    decisionId: "test-no-equivalence-yun-7",
  });

  const mappedWithoutCode = structuredClone(explicitJson);
  delete mappedWithoutCode.decisions[0].canonicalCode;
  expectRegistryError(
    () => parseTaxonomyAdapters(mappedWithoutCode, registry),
    "REGISTRY_FEDERATION_CODE_INVALID",
  );

  const noEquivalenceWithCode = structuredClone(explicitJson);
  noEquivalenceWithCode.decisions[1].canonicalCode = "F1";
  expectRegistryError(
    () => parseTaxonomyAdapters(noEquivalenceWithCode, registry),
    "REGISTRY_DECISION_INVALID",
  );

  const duplicateDecision = structuredClone(explicitJson);
  duplicateDecision.decisions.push({
    ...structuredClone(duplicateDecision.decisions[0]),
    id: "test-map-f1-cognitive-duplicada",
  });
  expectRegistryError(
    () => parseTaxonomyAdapters(duplicateDecision, registry),
    "REGISTRY_DECISION_INVALID",
  );

  const unknownTaxonomy = structuredClone(explicitJson);
  unknownTaxonomy.decisions[0].taxonomyId = "taxonomia-inexistente";
  expectRegistryError(() => parseTaxonomyAdapters(unknownTaxonomy, registry), "REGISTRY_DECISION_INVALID");

  expectRegistryError(
    () => resolveLegacyFederation(adapters, "taxonomia-inexistente", "F1"),
    "UNKNOWN_LEGACY_TAXONOMY",
  );
  expectRegistryError(
    () => resolveLegacyFederation(adapters, "isabella-yun-registry", "999"),
    "UNKNOWN_LEGACY_ITEM",
  );
});

test("cada adaptador coincide con la fuente versionada que dice catalogar", () => {
  const byId = new Map(adapters.taxonomies.map((taxonomy) => [taxonomy.id, taxonomy]));

  const hcu = readJson("data/seed/hcu-federation-model.json");
  assert.deepEqual(
    byId.get("tamv-repository-areas").items,
    hcu.domains.map((domain) => ({
      legacyId: domain.id,
      code: domain.federationCode,
      label: domain.nameEs,
    })),
  );
  const latido = readJson("services/latido-g/config/federations.json");
  assert.deepEqual(
    latido.defined,
    hcu.domains.map((domain) => domain.id),
  );

  const capabilities = readJson("data/isabella/capabilities.json");
  assert.deepEqual(
    byId.get("isabella-functional-f1-f7").items,
    capabilities.federations.map((federation) => ({
      legacyId: federation.id,
      code: federation.id,
      label: federation.name,
    })),
  );

  const yunSource = read("services/isabella/src/federation/registry.ts");
  for (const item of byId.get("isabella-yun-registry").items) {
    assert.ok(yunSource.includes(`id: ${item.legacyId},`), `id YUN ausente: ${item.legacyId}`);
    assert.ok(yunSource.includes(`yun: '${item.code}'`), `código YUN ausente: ${item.code}`);
    assert.ok(yunSource.includes(`name: '${item.label}'`), `etiqueta YUN ausente: ${item.label}`);
  }

  const engineSource = read("services/isabella/src/isabella/engine.ts");
  for (const item of byId.get("isabella-engine-labels").items) {
    assert.ok(engineSource.includes(`'${item.legacyId}'`), `etiqueta de motor ausente: ${item.legacyId}`);
  }

  const metaSource = read("services/isabella/src/cognition/heptafederated-meta-orchestrator.ts");
  for (const item of byId.get("isabella-meta-orchestrator-master").items) {
    assert.ok(metaSource.includes(`'${item.legacyId}'`), `federación maestra ausente: ${item.legacyId}`);
  }

  const policySource = read("lib/governance/heptafederated-policy-adapter.ts");
  for (const item of byId.get("latamv-policy-federations").items) {
    assert.ok(policySource.includes(`"${item.legacyId}"`), `federación LATAMV ausente: ${item.legacyId}`);
  }
});
