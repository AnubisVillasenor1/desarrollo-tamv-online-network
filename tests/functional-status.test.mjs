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
