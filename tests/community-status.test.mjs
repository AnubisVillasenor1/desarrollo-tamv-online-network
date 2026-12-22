import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  COMMUNITY_STATUS_API_VERSION,
  COMMUNITY_STATUS_LIMITATIONS,
  buildCommunityStatus,
} from "../lib/community/status.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const readJson = (path) => JSON.parse(read(path));

const groupsConfig = readJson("data/community/groups.json");
const federationsConfig = readJson("services/latido-g/config/federations.json");

const TRUE = { value: true, reference: "test" };
const FALSE = { value: false, reference: "test" };

function allTrueSignals(groups) {
  return groups.map((group) => ({
    id: group.id,
    artifactPresent: TRUE,
    configurationValid: TRUE,
    runtimeReachable: TRUE,
    humanRatified: TRUE,
  }));
}

test("los siete grupos coinciden uno a uno con las siete federaciones canónicas", () => {
  const groupIds = groupsConfig.groups
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((group) => group.id);
  assert.deepEqual(groupIds, federationsConfig.defined);
  assert.equal(groupsConfig.groups.length, 7);
  assert.equal(federationsConfig.pending_definition_count, 0);
});

test("el registro de comunidad declara autoridad de propuesta y ninguna entidad legal", () => {
  assert.equal(groupsConfig.schema, "tamv-community-groups/v1");
  assert.equal(groupsConfig.status, "proposed");
  assert.equal(groupsConfig.ratification, "none");
  assert.equal(groupsConfig.legalEntity, null);
  for (const group of groupsConfig.groups) {
    assert.equal(group.decisionAuthority, "proposal-only");
    assert.equal(group.convener, null);
    assert.equal(group.convenerStatus, "unassigned");
    assert.equal(group.ratification, "proposed");
    assert.ok(Array.isArray(group.evidenceRefs) && group.evidenceRefs.length > 0);
  }
});

test("sin señales, todo se reporta Unknown y nunca como saludable", () => {
  const status = buildCommunityStatus({
    groups: groupsConfig.groups,
    signals: [],
    generatedAt: "2026-12-09T00:00:00.000Z",
    groupsSchema: groupsConfig.schema,
  });

  assert.equal(status.apiVersion, COMMUNITY_STATUS_API_VERSION);
  assert.equal(status.kind, "CommunityStatus");
  assert.equal(status.overall, "unverified");
  assert.deepEqual(status.summary, {
    components: 7,
    operational: 0,
    degraded: 0,
    unverified: 7,
  });
  for (const component of status.components) {
    assert.equal(component.assessedState, "unverified");
    for (const condition of component.conditions) {
      assert.equal(condition.status, "Unknown");
      assert.match(condition.reason, /NotObserved$/);
    }
  }
});

test("una señal ausente no convierte HumanRatified en True", () => {
  const status = buildCommunityStatus({
    groups: groupsConfig.groups,
    signals: groupsConfig.groups.map((group) => ({
      id: group.id,
      artifactPresent: TRUE,
      configurationValid: TRUE,
      runtimeReachable: TRUE,
      humanRatified: { value: null, reference: "docs/community/decision-record-template.json" },
    })),
    generatedAt: "2026-12-09T00:00:00.000Z",
    groupsSchema: groupsConfig.schema,
  });

  for (const component of status.components) {
    const ratification = component.conditions.find((condition) => condition.type === "HumanRatified");
    assert.equal(ratification.status, "Unknown");
    assert.equal(component.assessedState, "operational");
  }
});

test("assessedState deriva de las condiciones y una condición False degrada el componente", () => {
  const signals = allTrueSignals(groupsConfig.groups);
  signals[0] = { ...signals[0], artifactPresent: FALSE };

  const status = buildCommunityStatus({
    groups: groupsConfig.groups,
    signals,
    generatedAt: "2026-12-09T00:00:00.000Z",
    groupsSchema: groupsConfig.schema,
  });

  assert.equal(status.components[0].assessedState, "degraded");
  assert.equal(status.components[1].assessedState, "operational");
  assert.equal(status.summary.degraded, 1);
  assert.equal(status.summary.operational, 6);
  assert.equal(status.overall, "degraded");
  assert.equal(status.governance.legalEntity, null);
});

test("las limitaciones declaran que no hay certificación ni ComponentStatus vigente", () => {
  const text = COMMUNITY_STATUS_LIMITATIONS.join(" ");
  assert.match(text, /certificación/);
  assert.match(text, /HumanRatified/);
  assert.match(text, /ComponentStatus/);
  assert.match(text, /Unknown/);
});

test("la superficie implementada no presenta ComponentStatus como API vigente", () => {
  for (const path of [
    "GOVERNANCE.md",
    ".github/CODEOWNERS",
    "docs/community/status.md",
    "lib/community/status.ts",
    "lib/community/probe.ts",
    "app/api/v1/community/status/route.ts",
    "app/comunidad/estado/page.tsx",
  ]) {
    assert.ok(existsSync(join(root, path)), "missing artifact: " + path);
  }

  const openapi = read("public/openapi.yaml");
  assert.match(openapi, /^ {2}\/api\/v1\/community\/status:$/m);
  assert.doesNotMatch(openapi, /kind: ComponentStatusList/);
  assert.match(openapi, /deprecated `ComponentStatus` API/);

  const route = read("app/api/v1/community/status/route.ts");
  assert.match(route, /export const runtime = "nodejs"/);
  assert.match(route, /enforcePublicRateLimit/);
  assert.match(route, /apiError\("El estado de la comunidad no está disponible\.", 503\)/);

  const sitemap = read("app/sitemap.ts");
  assert.match(sitemap, /"\/comunidad\/estado"/);
});
