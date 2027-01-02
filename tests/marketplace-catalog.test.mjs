import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildMarketplaceCatalog,
  catalogCounts,
  CREATOR_REVENUE_SHARE,
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_STATUSES,
} from "../lib/marketplace/catalog.ts";
import { TIERS } from "../lib/billing/catalog.ts";
import { MEMBERSHIP_PLANS } from "../lib/billing/plans.ts";
import { buildInventory } from "../scripts/generate-marketplace-inventory.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entries = buildMarketplaceCatalog();

test("catálogo sin duplicados y con categorías/estados válidos", () => {
  const ids = entries.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, "ids duplicados en el catálogo");
  for (const entry of entries) {
    assert.ok(MARKETPLACE_CATEGORIES.includes(entry.category), entry.id);
    assert.ok(MARKETPLACE_STATUSES.includes(entry.status), entry.id);
    assert.ok(entry.name.trim() && entry.descriptionEs.trim(), entry.id);
  }
  const counts = catalogCounts(entries);
  assert.equal(counts.total, entries.length);
  assert.equal(Object.values(counts.byCategory).reduce((a, b) => a + b, 0), entries.length);
  assert.equal(Object.values(counts.byStatus).reduce((a, b) => a + b, 0), entries.length);
  for (const category of MARKETPLACE_CATEGORIES) assert.ok(counts.byCategory[category] > 0, category);
});

test("cada ficha tiene evidencia existente y enlace interno existente", () => {
  for (const entry of entries) {
    assert.ok(existsSync(path.join(root, entry.evidencePath)), `${entry.id}: evidencia ${entry.evidencePath}`);
    assert.ok(entry.href.startsWith("/"), entry.id);
    const page = entry.href === "/" ? "app/page.tsx" : `app${entry.href}/page.tsx`;
    assert.ok(existsSync(path.join(root, page)), `${entry.id}: enlace ${entry.href} -> ${page}`);
  }
});

test("precios solo con fuente definida en el repo; el resto queda pendiente", () => {
  for (const entry of entries) {
    if (entry.price.kind === "defined") {
      assert.ok(existsSync(path.join(root, entry.price.source)), `${entry.id}: fuente de precio`);
      assert.match(entry.price.labelEs, /\$/, entry.id);
    } else {
      assert.equal(entry.price.kind, "pending", entry.id);
    }
  }
  // Los únicos precios definidos son membresías MXN y niveles USD de billing.
  const defined = entries.filter((entry) => entry.price.kind === "defined");
  assert.equal(defined.length, Object.keys(MEMBERSHIP_PLANS).length + TIERS.length);
  for (const plan of Object.values(MEMBERSHIP_PLANS)) {
    const entry = entries.find((item) => item.id === `program:membresia-${plan.id}`);
    assert.ok(entry?.price.labelEs.includes(String(plan.amountMxn)), plan.id);
  }
  for (const tier of TIERS) {
    const entry = entries.find((item) => item.id === `program:nivel-${tier.id}`);
    assert.ok(entry, tier.id);
    assert.equal(entry.price.source, "lib/billing/catalog.ts");
  }
});

test("checkout, liquidaciones y niveles sin headline quedan fail-closed", () => {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  assert.equal(byId.get("program:marketplace-creadores")?.status, "fail-closed");
  assert.equal(byId.get("api:billing")?.status, "fail-closed");
  assert.equal(byId.get("api:marketplace")?.status, "fail-closed");
  assert.equal(byId.get("program:membresia-business")?.status, "fail-closed");
  for (const tier of TIERS.filter((item) => item.id !== "custom" && item.id !== "plus")) {
    assert.equal(byId.get(`program:nivel-${tier.id}`)?.status, "fail-closed", tier.id);
  }
  assert.equal(CREATOR_REVENUE_SHARE.creatorBps, 7500);
  assert.equal(CREATOR_REVENUE_SHARE.tamvBps, 2500);
  assert.match(CREATOR_REVENUE_SHARE.noteEs, /revisión jurídica y fiscal/);
  assert.match(CREATOR_REVENUE_SHARE.noteEs, /fail-closed/);
});

test("inventario generado coincide con el filesystem (skills deduplicadas y rutas API)", async () => {
  const generated = JSON.parse(await readFile(path.join(root, "lib/marketplace/generated-inventory.json"), "utf8"));
  const scanned = await buildInventory(root);
  assert.deepEqual(generated, scanned, "regenera con: node scripts/generate-marketplace-inventory.mjs");
  const names = generated.creatorSkills.map((skill) => skill.name);
  assert.equal(new Set(names).size, names.length);
  for (const skill of generated.creatorSkills) {
    assert.ok(skill.mirrors.length >= 1, skill.name);
    assert.ok(existsSync(path.join(root, skill.sourcePath)), skill.name);
  }
  const catalogCreatorSkills = entries.filter((entry) => entry.id.startsWith("creator-skill:"));
  assert.equal(catalogCreatorSkills.length, generated.creatorSkills.length);
  const apiGroups = entries.filter((entry) => entry.id.startsWith("api:") && !entry.id.startsWith("api:isabella-declared:"));
  assert.equal(apiGroups.length, generated.apiGroups.length);
});

test("la UI del marketplace consume el catálogo completo con filtros accesibles", async () => {
  const page = await readFile(path.join(root, "app/marketplace/page.tsx"), "utf8");
  assert.match(page, /buildMarketplaceCatalog/);
  assert.match(page, /CREATOR_REVENUE_SHARE/);
  assert.match(page, /\/co-creacion/);
  const component = await readFile(path.join(root, "components/marketplace-catalog.tsx"), "utf8");
  assert.match(component, /aria-pressed/);
  assert.match(component, /Precio por definir por Edwin/);
  assert.match(component, /fail-closed/);
  const css = await readFile(path.join(root, "components/marketplace-catalog.module.css"), "utf8");
  for (const color of ["#0B0D11", "#38B7A6", "#D6A54A"]) assert.ok(css.includes(color), color);
});

test("el Marketplace muestra Isabella Cero una sola vez como API parcial", () => {
  const matches = entries.filter((entry) => entry.id === "api:isabella-cero");
  assert.equal(matches.length, 1);
  const [entry] = matches;
  assert.equal(entry.category, "apis");
  assert.deepEqual(entry.details, ["/api/isabella-cero"]);
  assert.equal(entry.status, "parcial");
  assert.equal(entry.evidencePath, "app/api/isabella-cero");
});
