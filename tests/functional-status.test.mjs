import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { apply } from "../scripts/functional-status.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const registry = JSON.parse(read("data/production/functional-status.json"));

test("README function table matches the registry", () => {
  const readme = read("README.md");
  assert.equal(apply(readme, registry), readme, "ejecuta pnpm status:functions");
});

test("every registered function has a known level and evidence", () => {
  for (const item of registry.functions) {
    assert.ok(item.level in registry.levels, item.name);
    assert.ok(item.evidence, item.name);
  }
});

test("Atlas Cognitivo queda registrado como probado con simulación en servidor", () => {
  const atlas = registry.functions.find((item) => item.name === "Atlas Cognitivo: hipergrafo interactivo y simulación de escenarios 2026–2050");
  assert.ok(atlas, "Atlas Cognitivo debe existir en el registro canónico");
  assert.equal(atlas.level, "tested");
  assert.match(atlas.evidence, /lib\/atlas\/simulation\.ts/);
  assert.match(atlas.evidence, /tests\/atlas-cognitivo-simulation\.test\.mjs/);
});

test("el inventario funcional no conserva funciones parciales ni ausentes", () => {
  const open = registry.functions.filter((item) => item.level === "partial" || item.level === "missing");
  assert.deepEqual(open, []);
});
