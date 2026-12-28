import assert from "node:assert/strict";
import test from "node:test";

import {
  absorbCandidate,
  canWriteGitHub,
  createGitHubWriter,
  evaluateChecksForMerge,
  rollbackAbsorb,
  scoreV2,
} from "../lib/evolution-engine/absorb.ts";

const env = { EVOLUTION_WRITE_ENABLED: "true", EVOLUTION_GITHUB_WRITE_TOKEN: "tok", EVOLUTION_WRITE_OWNER: "AnubisVillasenor1" };

function memoryWriter() {
  const calls = [];
  const contents = new Map([
    ["candidate:src/ui/hero.tsx", { content: "export const Hero = () => null;\n", sha: "cand-sha" }],
    ["master:src/ui/hero.tsx", { content: "export const Hero = () => 'old';\n", sha: "base-sha" }],
  ]);
  return {
    calls,
    contents,
    async getRefSha(repo, ref) { calls.push(["ref", repo, ref]); return ref === "heads/main" ? "main-sha" : "x"; },
    async getBlob() { return null; },
    async getContent(repo, path) { return contents.get(`${repo}:${path}`) ?? null; },
    async createBranch(repo, branch, sha) { calls.push(["branch", repo, branch, sha]); },
    async deleteBranch(repo, branch) { calls.push(["delete-branch", repo, branch]); },
    async commitFiles(repo, input) { calls.push(["commit", repo, input]); return { commitSha: "c0ffee", treeSha: "tree" }; },
    async openDraftPullRequest(repo, input) { calls.push(["pr", repo, input]); return { number: 12, htmlUrl: "https://github.com/x/y/pull/12" }; },
    async closePullRequest(repo, n) { calls.push(["close", repo, n]); },
    async getPullRequestChecks() { return []; },
  };
}

const base = {
  env, masterRepo: "master", candidateRepo: "candidate", candidateSha: "abc1234", candidateBranch: "main",
  slot: "ui.visual", paths: ["src/ui/hero.tsx"], cycleId: "cycle-12345678", readyForHumanReview: true,
  scoreBefore: 60, scoreAfter: 78,
};

test("la escritura en GitHub exige bandera, token y owner", () => {
  assert.deepEqual(canWriteGitHub({}), ["EVOLUTION_WRITE_ENABLED no es true", "falta EVOLUTION_GITHUB_WRITE_TOKEN", "falta EVOLUTION_WRITE_OWNER"]);
  assert.deepEqual(canWriteGitHub(env), []);
});

test("absorbe abriendo rama, commit y PR en borrador sin tocar main", async () => {
  const writer = memoryWriter();
  const result = await absorbCandidate({ ...base, writer });
  assert.equal(result.ok, true);
  assert.equal(result.code, "ABSORB_PR_OPENED");
  assert.equal(result.pullRequest.number, 12);
  assert.equal(result.commitSha, "c0ffee");
  const pr = writer.calls.find((c) => c[0] === "pr")[2];
  assert.match(pr.head, /^evolution\/absorb-ui-visual-cycle-1/);
  assert.equal(pr.base, "main");
  assert.ok(pr.body.includes("revisión humana"));
  assert.ok(pr.body.includes("tamv-absorb-baseline"));
  assert.equal(result.files[0].previousContent, "export const Hero = () => 'old';\n");
  assert.ok(!writer.calls.some((c) => c[0] === "commit" && c[2].baseSha === "main-sha" && c[2].branch === "main"));
});

test("no absorbe sin compuerta lista, sin mejora o sin bandera de escritura", async () => {
  const writer = memoryWriter();
  assert.equal((await absorbCandidate({ ...base, writer, readyForHumanReview: false })).code, "ABSORB_GATE_NOT_READY");
  assert.equal((await absorbCandidate({ ...base, writer, scoreAfter: 50 })).code, "ABSORB_WITHOUT_IMPROVEMENT");
  assert.equal((await absorbCandidate({ ...base, writer, env: {} })).code, "ABSORB_WRITE_DISABLED");
  assert.equal((await absorbCandidate({ ...base, writer, paths: ["../etc/passwd"] })).code, "ABSORB_UNSAFE_PATH");
  assert.equal(writer.calls.length, 0);
});

test("rollback cierra PR no fusionado o abre PR de reversión si ya se fusionó", async () => {
  const writer = memoryWriter();
  const baseline = [{ path: "src/ui/hero.tsx", previousSha: "base-sha", previousContent: "old", candidateSha: "abc" }];
  const closed = await rollbackAbsorb({ writer, masterRepo: "master", branch: "evolution/absorb-x", pullRequestNumber: 12, baseline, merged: false, cycleId: "cycle-12345678" });
  assert.equal(closed.code, "ROLLBACK_CLOSED_UNMERGED");
  assert.ok(writer.calls.some((c) => c[0] === "close"));
  assert.ok(writer.calls.some((c) => c[0] === "delete-branch"));

  const writer2 = memoryWriter();
  const reverted = await rollbackAbsorb({ writer: writer2, masterRepo: "master", branch: "evolution/absorb-x", pullRequestNumber: 12, baseline, merged: true, cycleId: "cycle-12345678" });
  assert.equal(reverted.code, "ROLLBACK_PR_OPENED");
  const commit = writer2.calls.find((c) => c[0] === "commit")[2];
  assert.deepEqual(commit.files, [{ path: "src/ui/hero.tsx", content: "old" }]);
});

test("CI solo permite fusionar con checks completos y en verde", () => {
  assert.equal(evaluateChecksForMerge([]).mergeable, false);
  assert.equal(evaluateChecksForMerge([{ name: "test", status: "in_progress", conclusion: null }]).mergeable, false);
  assert.equal(evaluateChecksForMerge([{ name: "test", status: "completed", conclusion: "failure" }]).failed[0], "test");
  assert.equal(evaluateChecksForMerge([
    { name: "test", status: "completed", conclusion: "success" },
    { name: "lint", status: "completed", conclusion: "skipped" },
  ]).mergeable, true);
});

test("puntaje v2 pondera contenido, pruebas, Lighthouse y revisión de modelo", () => {
  const signals = { hasTests: true, hasTypeScript: true, fileCount: 30 };
  const sinExtras = scoreV2(signals);
  const conExtras = scoreV2(signals, { hasDocs: true, lighthouse: { performance: 90, accessibility: 100 }, modelReview: 80 });
  assert.ok(conExtras.total > sinExtras.total);
  assert.equal(conExtras.components.lighthouse, 95);
  assert.equal(conExtras.total, 85.3);
});

test("el escritor real usa la API de GitHub con token Bearer y nunca fuerza la rama", async () => {
  const requests = [];
  const writer = createGitHubWriter({
    token: "t", owner: "o",
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      if (url.endsWith("/git/ref/heads/main")) return { ok: true, status: 200, json: async () => ({ object: { sha: "mainsha" } }) };
      if (url.endsWith("/git/commits/mainsha")) return { ok: true, status: 200, json: async () => ({ tree: { sha: "treesha" } }) };
      if (url.endsWith("/git/blobs")) return { ok: true, status: 200, json: async () => ({ sha: "blobsha" }) };
      if (url.endsWith("/git/trees")) return { ok: true, status: 200, json: async () => ({ sha: "newtree" }) };
      if (url.endsWith("/git/commits")) return { ok: true, status: 200, json: async () => ({ sha: "newcommit" }) };
      return { ok: true, status: 200, json: async () => ({}) };
    },
  });
  await writer.commitFiles("repo", { branch: "b", baseSha: "mainsha", message: "m", files: [{ path: "a.txt", content: "x" }] });
  const patch = requests.find((r) => r.init?.method === "PATCH");
  assert.equal(requests.every((r) => r.init?.headers?.authorization === "Bearer t"), true);
  assert.equal(JSON.parse(patch.init.body).force, false);
});
