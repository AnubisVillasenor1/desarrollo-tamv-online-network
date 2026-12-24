import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  NEXUS_FEDERATIONS,
  NEXUS_MODULES,
  NEXUS_PROVENANCE,
  NEXUS_SPACES,
  filterNexusModules,
  nexusSummary,
  validateNexusFusion,
} from "../lib/community/nexus-fusion.ts";

const read = (path) => readFileSync(path, "utf8");

test("nexus fusion registry satisfies honesty invariants", () => {
  assert.deepEqual(validateNexusFusion(), []);
  assert.equal(NEXUS_MODULES.length, 11);
  assert.equal(NEXUS_FEDERATIONS.length, 7);
  assert.equal(NEXUS_SPACES.length, 4);
  assert.equal(NEXUS_PROVENANCE.sourceRepo, "OsoPanda1/metaversotamv4");
  const summary = nexusSummary();
  assert.equal(summary.parcial + summary.declarado, summary.modules);
  for (const module of NEXUS_MODULES) {
    assert.ok(module.href.startsWith("/"), module.id);
    assert.ok(module.pending.length > 10, module.id);
  }
});

test("nexus module filtering is accent-insensitive and category aware", () => {
  assert.equal(filterNexusModules(NEXUS_MODULES, { category: "Comunidad" }).length, 1);
  assert.equal(filterNexusModules(NEXUS_MODULES, { query: "musica" })[0]?.id, "music");
  assert.equal(filterNexusModules(NEXUS_MODULES, { query: "real del monte" })[0]?.id, "territory");
  assert.equal(filterNexusModules(NEXUS_MODULES, { category: "Mundos", query: "papercraft" }).length, 0);
});

test("nexus page and API are wired without simulated presence or payments", () => {
  const page = read("app/comunidad/nexus/page.tsx");
  const route = read("app/api/v1/community/nexus/route.ts");
  const community = read("app/comunidad/page.tsx");
  const sitemap = read("app/sitemap.ts");
  assert.match(page, /filterNexusModules/);
  assert.match(page, /Sin participantes inventados/);
  assert.doesNotMatch(page, /participants:\s*\d+/);
  assert.match(route, /enforcePublicRateLimit/);
  assert.match(route, /validateNexusFusion/);
  assert.match(community, /\/comunidad\/nexus/);
  assert.match(sitemap, /"\/comunidad\/nexus"/);
});
