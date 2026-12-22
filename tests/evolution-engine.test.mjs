import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { isStrongSecret, verifyBearer, verifyGitHubSignature } from "../lib/evolution-engine/auth.ts";
import { validatePushScan } from "../lib/evolution-engine/webhook.ts";
import { runCycle } from "../lib/evolution-engine/cycle.ts";
import { extractSignals, gatesOf, scoreSignals } from "../lib/evolution-engine/signals.ts";
import { MIN_ABSOLUTE_SCORE, candidatesForSlot, planSelection, slotScore } from "../lib/evolution-engine/select.ts";

const SECRET = "x".repeat(40);
const NOW = Date.parse("2026-12-01T00:00:00Z");

const threeSignals = extractSignals(
  ["src/scene/three-scene.tsx", "src/shaders/a.frag", "package-lock.json", ".github/workflows/ci.yml", "tsconfig.json", "src/a.test.ts"],
  { dependencies: { three: "0.1", "@react-three/fiber": "8", vite: "5" }, devDependencies: {} },
);

test("signals detect slot files and dependency-based scores", () => {
  assert.ok(threeSignals.slotPaths["render.3d"].includes("src/scene/three-scene.tsx"));
  assert.equal(threeSignals.hasLockfile, true);
  assert.equal(threeSignals.hasTests, true);
  const scores = scoreSignals(threeSignals);
  assert.ok(scores.render3d > 0);
  assert.ok(scores.performance >= 45);
});

test("repos without three.js score zero on render3d", () => {
  const s = extractSignals(["README.md"], { dependencies: {} });
  assert.equal(scoreSignals(s).render3d, 0);
});

test("committed .env fails the hard gate and is excluded from candidates", () => {
  const s = extractSignals([".env", "src/a.ts"], {});
  const gates = gatesOf(s, scoreSignals(s));
  assert.equal(gates.no_committed_env, false);
  assert.equal(gates.ok, false);
});

test("slot score applies stale and missing-lockfile penalties", () => {
  const scores = { render3d: 80, visual: 0, security: 0, performance: 0, maintainability: 0, overall: 0 };
  const noLock = { ...threeSignals, hasLockfile: false };
  const fresh = slotScore({ render3d: 1 }, scores, threeSignals, null, NOW);
  const penalised = slotScore({ render3d: 1 }, scores, noLock, "2020-01-01T00:00:00Z", NOW);
  assert.equal(fresh, 80);
  assert.equal(penalised, 80 - 5 - 3);
});

const slot = (overrides = {}) => ({
  slot: "render.3d",
  weights: { render3d: 1 },
  min_delta: 5,
  requires_review: false,
  ...overrides,
});
const scan = (repo, render3d) => ({
  repo,
  pushed_at: null,
  signals: { ...threeSignals, hasLockfile: true, envCommitted: false },
  scores: { render3d, visual: 0, security: 50, performance: 0, maintainability: 0, overall: 0 },
});

test("a candidate must beat the incumbent by min_delta and the absolute minimum", () => {
  const scans = [scan("desarrollo-tamv-online-network", 70), scan("other", 74)];
  const cand = candidatesForSlot(slot(), scans, "desarrollo-tamv-online-network", NOW);
  const [d] = planSelection([slot()], new Map([["render.3d", cand]]), 3);
  assert.equal(d.action, "skip");
  assert.match(d.reason, /no alcanza/);

  const scans2 = [scan("desarrollo-tamv-online-network", 70), scan("other", 80)];
  const cand2 = candidatesForSlot(slot(), scans2, "desarrollo-tamv-online-network", NOW);
  const [d2] = planSelection([slot()], new Map([["render.3d", cand2]]), 3);
  assert.equal(d2.action, "absorb");
  assert.equal(d2.candidate_repo, "other");
});

test("no incumbent still requires the absolute minimum score", () => {
  const cand = candidatesForSlot(slot(), [scan("other", MIN_ABSOLUTE_SCORE - 1)], "master", NOW);
  const [d] = planSelection([slot()], new Map([["render.3d", cand]]), 3);
  assert.equal(d.action, "skip");
});

test("slots that require review produce review, never absorb", () => {
  const sec = slot({ slot: "security.auth", requires_review: true, min_delta: 3 });
  const withAuthPaths = (repo, render3d) => ({
    ...scan(repo, render3d),
    signals: { ...threeSignals, hasLockfile: true, envCommitted: false,
      slotPaths: { "security.auth": ["src/auth/session.ts"] } },
  });
  const cand = candidatesForSlot(sec, [withAuthPaths("master", 10), withAuthPaths("other", 90)], "master", NOW);
  const [d] = planSelection([sec], new Map([["security.auth", cand]]), 3);
  assert.equal(d.action, "review");
});

test("per-cycle cap keeps the highest gains and skips the rest", () => {
  const slots = [slot({ slot: "render.3d" }), slot({ slot: "ui.visual", weights: { render3d: 1 } })];
  const capScan = {
    ...scan("other", 85),
    signals: { ...threeSignals, hasLockfile: true, envCommitted: false,
      slotPaths: { "render.3d": ["src/scene/three-scene.tsx"], "ui.visual": ["src/styles/theme.css"] } },
  };
  const map = new Map(slots.map((s) => [s.slot, candidatesForSlot(s, [capScan], "master", NOW)]));
  const decisions = planSelection(slots, map, 1);
  assert.equal(decisions.filter((d) => d.action === "absorb").length, 1);
  assert.ok(decisions.some((d) => d.reason === "Límite de absorciones por ciclo"));
});

test("strong secrets require at least 32 characters", () => {
  assert.equal(isStrongSecret(undefined), false);
  assert.equal(isStrongSecret("x".repeat(31)), false);
  assert.equal(isStrongSecret("x".repeat(32)), true);
});

test("webhook scans reject non-object and malformed payloads", () => {
  assert.deepEqual(validatePushScan(null, "OsoPanda1", "master"), { kind: "invalid" });
  assert.deepEqual(validatePushScan([], "OsoPanda1", "master"), { kind: "invalid" });
  assert.deepEqual(validatePushScan({ repository: null }, "OsoPanda1", "master"), { kind: "invalid" });
});

test("webhook scans require a consistent repository identity and default-branch SHA", () => {
  const payload = {
    ref: "refs/heads/main",
    after: "a".repeat(40),
    repository: {
      name: "library",
      full_name: "OsoPanda1/library",
      default_branch: "main",
      owner: { login: "OsoPanda1" },
    },
  };
  assert.deepEqual(validatePushScan(payload, "OsoPanda1", "master"), {
    kind: "scan", repo: "library", sha: "a".repeat(40),
  });
  assert.deepEqual(validatePushScan({ ...payload, repository: { ...payload.repository, owner: { login: "elsewhere" } } }, "OsoPanda1", "master"), {
    kind: "ignored", reason: "foreign owner",
  });
  assert.deepEqual(validatePushScan({ ...payload, ref: "refs/heads/feature" }, "OsoPanda1", "master"), {
    kind: "ignored", reason: "non-default branch",
  });
  assert.deepEqual(validatePushScan({ ...payload, repository: { ...payload.repository, name: "../admin" } }, "OsoPanda1", "master"), {
    kind: "invalid",
  });
  assert.deepEqual(validatePushScan({ ...payload, after: "0".repeat(40) }, "OsoPanda1", "master"), {
    kind: "ignored", reason: "branch deleted",
  });
});

test("GitHub signature verification uses HMAC and rejects tampering", () => {
  const body = '{"ref":"refs/heads/main"}';
  const sig = `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}`;
  assert.equal(verifyGitHubSignature(body, sig, SECRET), true);
  assert.equal(verifyGitHubSignature(body + " ", sig, SECRET), false);
  assert.equal(verifyGitHubSignature(body, sig, "y".repeat(40)), false);
  assert.equal(verifyGitHubSignature(body, null, SECRET), false);
  assert.equal(verifyGitHubSignature(body, sig, "short"), false, "secret too short must fail closed");
});

test("bearer verification fails closed without a strong configured secret", () => {
  assert.equal(verifyBearer(`Bearer ${SECRET}`, SECRET), true);
  assert.equal(verifyBearer(`Bearer ${SECRET}x`, SECRET), false);
  assert.equal(verifyBearer(`Bearer ${SECRET}`, undefined), false);
  assert.equal(verifyBearer(`Bearer short`, "short"), false);
  assert.equal(verifyBearer(null, SECRET), false);
});

function fakeStore(overrides = {}) {
  const calls = { decisions: null, audits: [], scans: [] };
  const store = {
    flags: async () => ({ engine_enabled: true, dry_run: true, max_absorb_per_cycle: 3 }),
    enqueueScan: async () => {},
    enqueueDiscover: async () => {},
    claimJobs: async () => [],
    finishJob: async () => {},
    lastScanSha: async () => null,
    saveScan: async (input) => { calls.scans.push(input.repo.name); },
    latestScans: async () => [scan("desarrollo-tamv-online-network", 70), scan("other", 90)],
    slots: async () => [slot()],
    saveDecisions: async (_c, decisions, dryRun) => { calls.decisions = { decisions, dryRun }; },
    audit: async (actor, event) => { calls.audits.push(`${actor}:${event}`); },
    ...overrides,
  };
  return { store, calls };
}

const fakeGitHub = {
  listOwnRepos: async () => [],
  getRepo: async (name) => ({ id: name.length, name, default_branch: "main", pushed_at: null, language: "TypeScript", archived: false, fork: false }),
  getBranchSha: async () => "a".repeat(40),
  getTreePaths: async () => ({ paths: ["src/scene/three-scene.tsx"], truncated: false }),
  getPackageJson: async () => ({ dependencies: { three: "0.1" } }),
};

test("cycle does nothing when the engine is disabled", async () => {
  const { store, calls } = fakeStore({ flags: async () => ({ engine_enabled: false, dry_run: true, max_absorb_per_cycle: 3 }) });
  const out = await runCycle({ store, github: fakeGitHub, masterRepo: "desarrollo-tamv-online-network", actor: "test", cycleId: "c1", discover: true, scanLimit: 5, now: NOW });
  assert.equal(out.skipped, "engine disabled");
  assert.equal(calls.decisions, null);
});

test("dry-run cycle records decisions with dryRun=true and never reports absorption", async () => {
  const { store, calls } = fakeStore();
  const out = await runCycle({ store, github: fakeGitHub, masterRepo: "desarrollo-tamv-online-network", actor: "test", cycleId: "c2", discover: false, scanLimit: 5, now: NOW });
  assert.equal(calls.decisions.dryRun, true);
  assert.ok(calls.decisions.decisions.length >= 1);
  assert.equal(out.dryRun, true);
  assert.ok(!calls.audits.includes("test:absorb_not_implemented"));
});

test("live mode with absorb decisions is audited as not implemented, not executed", async () => {
  const { store, calls } = fakeStore({ flags: async () => ({ engine_enabled: true, dry_run: false, max_absorb_per_cycle: 3 }) });
  await runCycle({ store, github: fakeGitHub, masterRepo: "desarrollo-tamv-online-network", actor: "test", cycleId: "c3", discover: false, scanLimit: 5, now: NOW });
  assert.equal(calls.decisions.dryRun, false);
  assert.ok(calls.audits.includes("test:absorb_not_implemented"));
});

test("a failing job is recorded and does not abort the cycle", async () => {
  const failures = [];
  const { store } = fakeStore({
    claimJobs: async () => [{ id: "j1", kind: "scan", payload: { repo: "broken" }, attempts: 1 }],
    finishJob: async (job, error) => { failures.push([job.id, error]); },
  });
  const github = { ...fakeGitHub, getRepo: async (name) => { if (name === "broken") throw new Error("GitHub 404"); return fakeGitHub.getRepo(name); } };
  const out = await runCycle({ store, github, masterRepo: "desarrollo-tamv-online-network", actor: "test", cycleId: "c4", discover: false, scanLimit: 5, now: NOW });
  assert.equal(failures.length, 1);
  assert.match(failures[0][1], /GitHub 404/);
  assert.ok(out.decisions);
});

test("cycle returns an auditable absorbPlan and never auto-opens PRs", async () => {
  const { store, calls } = fakeStore({ flags: async () => ({ engine_enabled: true, dry_run: false, max_absorb_per_cycle: 3 }) });
  const out = await runCycle({ store, github: fakeGitHub, masterRepo: "desarrollo-tamv-online-network", actor: "test", cycleId: "c5", discover: false, scanLimit: 5, now: NOW });
  assert.ok(Array.isArray(out.absorbPlan));
  for (const item of out.absorbPlan) {
    assert.equal(item.requiresHumanReview, true);
    assert.equal(item.autoOpenPr, false);
    assert.equal(typeof item.slot, "string");
  }
  // Live mode with pending writes still emits the legacy audit event.
  if (out.absorbPlan.length > 0) {
    assert.ok(calls.audits.includes("test:absorb_plan_generated"));
    assert.ok(calls.audits.includes("test:absorb_not_implemented"));
  }
});
