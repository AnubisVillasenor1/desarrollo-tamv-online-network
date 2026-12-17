import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { summarizeGateSnapshot, validateGateSnapshot } from "../scripts/release-gate-status.mjs";

const root = new URL("../", import.meta.url);
const status = JSON.parse(readFileSync(new URL("docs/production/release-gate-status-2026-12-15.json", root), "utf8"));

test("the recorded production gate snapshot is valid and source-anchored", () => {
  assert.deepEqual(validateGateSnapshot(status), []);
  assert.match(status.assessedCommit, /^[0-9a-f]{40}$/u);
  assert.equal(status.criticalGates.length, 4);
  assert.ok(status.supplementalChecks.every((check) => typeof check.label === "string" && check.label.length > 0));
});

test("the latest candidate records three verified critical gates and one blocked deployment", () => {
  assert.deepEqual(summarizeGateSnapshot(status), {
    total: 4, passed: 3, failed: 0, blocked: 1, notRun: 0, unknown: 0, percent: 75, ready: false,
  });
});

test("blocked, failed, not-run and unknown gates are never counted as passed", () => {
  const mixed = {
    ...status,
    criticalGates: [
      { ...status.criticalGates[0], id: "passed", state: "passed" },
      { ...status.criticalGates[1], id: "failed", state: "failed" },
      { ...status.criticalGates[2], id: "blocked", state: "blocked" },
      { ...status.criticalGates[3], id: "not-run", state: "not_run" },
      { ...status.criticalGates[3], id: "unknown", state: "unknown" },
    ],
  };
  assert.deepEqual(summarizeGateSnapshot(mixed), {
    total: 5, passed: 1, failed: 1, blocked: 1, notRun: 1, unknown: 1, percent: 20, ready: false,
  });
});

test("the gate validator rejects duplicate IDs and fabricated states", () => {
  const broken = {
    ...status,
    criticalGates: [
      { ...status.criticalGates[0], id: "duplicate" },
      { ...status.criticalGates[1], id: "duplicate", state: "green" },
    ],
  };
  const problems = validateGateSnapshot(broken);
  assert.ok(problems.some((problem) => problem.includes("duplicate id")));
  assert.ok(problems.some((problem) => problem.includes("state is invalid")));
});

test("release readiness becomes true only when every critical gate passes", () => {
  const green = {
    ...status,
    criticalGates: status.criticalGates.map((gate) => ({ ...gate, state: "passed" })),
  };
  assert.deepEqual(summarizeGateSnapshot(green), {
    total: 4, passed: 4, failed: 0, blocked: 0, notRun: 0, unknown: 0, percent: 100, ready: true,
  });
});
