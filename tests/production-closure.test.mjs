import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildClosurePlan, validateClosureConfiguration, CLOSURE_GATES } from "../scripts/production-closure.mjs";

function fixture({ omitScript } = {}) {
  const root = mkdtempSync(join(tmpdir(), "tamv-production-closure-"));
  mkdirSync(join(root, ".github", "workflows"), { recursive: true });
  const scripts = Object.fromEntries(CLOSURE_GATES
    .filter((gate) => gate.script !== omitScript)
    .map((gate) => [gate.script, "node scripts/placeholder.mjs"]));
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts }, null, 2));
  writeFileSync(
    join(root, ".github", "workflows", "ci.yml"),
    CLOSURE_GATES.map((gate) => ["pnpm", gate.script, ...gate.args].join(" ")).join("\n"),
  );
  return root;
}

test("closure plan is deterministic and preserves the required gate order", () => {
  const root = fixture();
  try {
    const plan = buildClosurePlan(root);
    assert.equal(plan.length, CLOSURE_GATES.length);
    assert.deepEqual(plan.map((gate) => gate.order), CLOSURE_GATES.map((_, index) => index + 1));
    assert.equal(plan[2].command, "pnpm audit:gaps --strict");
    assert.ok(plan.every((gate) => gate.configured));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CI validation reports a missing package script without hiding other gates", () => {
  const root = fixture({ omitScript: "test" });
  try {
    const result = validateClosureConfiguration(root);
    assert.equal(result.valid, false);
    assert.deepEqual(result.missingPackageScripts, ["test"]);
    assert.deepEqual(result.missingCiCommands, []);
    assert.equal(result.gateCount, CLOSURE_GATES.length);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CI validation reports command drift when a registered gate is absent", () => {
  const root = fixture();
  try {
    writeFileSync(join(root, ".github", "workflows", "ci.yml"), "pnpm typecheck\n");
    const result = validateClosureConfiguration(root);
    assert.equal(result.valid, false);
    assert.ok(result.missingCiCommands.includes("pnpm audit:gaps --strict"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
