/**
 * Fase 4 del motor de evolución: absorción con revisión humana, CI y rollback.
 *
 * - Solo absorbe si la compuerta lo declara listo, `EVOLUTION_WRITE_ENABLED=true`
 *   y existe un token de escritura; nunca hace push a `main`.
 * - Copia los archivos del slot desde el repositorio candidato a una rama
 *   `evolution/absorb-*`, abre un Pull Request en borrador (sin merge) y exige
 *   checks de CI en verde para poder integrarse.
 * - El rollback abre un PR de reversión que restaura los blobs base conocidos.
 */
import type { Signals } from "./signals.ts";

const API = "https://api.github.com";

export interface GitHubWriter {
  getRefSha(repo: string, ref: string): Promise<string>;
  getBlob(repo: string, sha: string): Promise<{ path: string; content: string; sha: string } | null>;
  getContent(repo: string, path: string, ref: string): Promise<{ content: string; sha: string } | null>;
  createBranch(repo: string, branch: string, sha: string): Promise<void>;
  deleteBranch(repo: string, branch: string): Promise<void>;
  commitFiles(repo: string, input: {
    branch: string; baseSha: string; message: string;
    files: Array<{ path: string; content: string | null }>;
  }): Promise<{ commitSha: string; treeSha: string }>;
  openDraftPullRequest(repo: string, input: { head: string; base: string; title: string; body: string }): Promise<{ number: number; htmlUrl: string }>;
  closePullRequest(repo: string, number: number): Promise<void>;
  getPullRequestChecks(repo: string, number: number): Promise<Array<{ name: string; status: string; conclusion: string | null }>>;
}

type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{
  ok: boolean; status: number; json(): Promise<unknown>;
}>;

export function createGitHubWriter(opts: { token: string; owner: string; fetchImpl?: FetchLike }): GitHubWriter {
  const f = (opts.fetchImpl ?? fetch) as FetchLike;
  const headers = {
    accept: "application/vnd.github+json",
    authorization: `Bearer ${opts.token}`,
    "x-github-api-version": "2022-11-28",
    "user-agent": "tamv-evolution-engine",
    "content-type": "application/json",
  };
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await f(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) throw new Error(`GitHub ${res.status} en ${method} ${path.split("?")[0]}`);
    return (await res.json().catch(() => ({}))) as T;
  }
  const repoPath = (repo: string) => `/repos/${encodeURIComponent(opts.owner)}/${encodeURIComponent(repo)}`;
  return {
    async getRefSha(repo, ref) {
      const data = await request<{ object: { sha: string } }>("GET", `${repoPath(repo)}/git/ref/${ref}`);
      return data.object.sha;
    },
    async getBlob(repo, sha) {
      const data = await request<{ content: string; encoding: string }>("GET", `${repoPath(repo)}/git/blobs/${sha}`);
      if (data.encoding !== "base64") return null;
      return { path: "", content: Buffer.from(data.content, "base64").toString("utf8"), sha };
    },
    async getContent(repo, path, ref) {
      const res = await f(`${API}${repoPath(repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(ref)}`, { headers });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`GitHub ${res.status} al leer ${path}`);
      const data = (await res.json()) as { content?: string; sha?: string };
      if (typeof data.content !== "string" || typeof data.sha !== "string") return null;
      return { content: Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8"), sha: data.sha };
    },
    async createBranch(repo, branch, sha) {
      await request("POST", `${repoPath(repo)}/git/refs`, { ref: `refs/heads/${branch}`, sha });
    },
    async deleteBranch(repo, branch) {
      await f(`${API}${repoPath(repo)}/git/refs/heads/${branch.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE", headers });
    },
    async commitFiles(repo, input) {
      const baseCommit = await request<{ tree: { sha: string } }>("GET", `${repoPath(repo)}/git/commits/${input.baseSha}`);
      const entries = [];
      for (const file of input.files) {
        if (file.content === null) {
          entries.push({ path: file.path, mode: "100644", type: "blob", sha: null });
        } else {
          const blob = await request<{ sha: string }>("POST", `${repoPath(repo)}/git/blobs`, { content: file.content, encoding: "utf-8" });
          entries.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
        }
      }
      const tree = await request<{ sha: string }>("POST", `${repoPath(repo)}/git/trees`, { base_tree: baseCommit.tree.sha, tree: entries });
      const commit = await request<{ sha: string }>("POST", `${repoPath(repo)}/git/commits`, {
        message: input.message, tree: tree.sha, parents: [input.baseSha],
      });
      await request("PATCH", `${repoPath(repo)}/git/refs/heads/${input.branch.split("/").map(encodeURIComponent).join("/")}`, { sha: commit.sha, force: false });
      return { commitSha: commit.sha, treeSha: tree.sha };
    },
    async openDraftPullRequest(repo, input) {
      const pr = await request<{ number: number; html_url: string }>("POST", `${repoPath(repo)}/pulls`, {
        title: input.title, body: input.body, head: input.head, base: input.base, draft: true,
      });
      return { number: pr.number, htmlUrl: pr.html_url };
    },
    async closePullRequest(repo, number) {
      await request("PATCH", `${repoPath(repo)}/pulls/${number}`, { state: "closed" });
    },
    async getPullRequestChecks(repo, number) {
      const pr = await request<{ head: { sha: string } }>("GET", `${repoPath(repo)}/pulls/${number}`);
      const runs = await request<{ check_runs?: Array<{ name: string; status: string; conclusion: string | null }> }>(
        "GET", `${repoPath(repo)}/commits/${pr.head.sha}/check-runs`,
      );
      return runs.check_runs ?? [];
    },
  };
}

export interface AbsorbRecord {
  path: string;
  previousSha: string | null;
  previousContent: string | null;
  candidateSha: string;
}

export interface AbsorbOutcome {
  ok: boolean;
  code: string;
  branch?: string;
  commitSha?: string;
  pullRequest?: { number: number; htmlUrl: string };
  files?: AbsorbRecord[];
  blockedBy?: string[];
}

export function canWriteGitHub(env: Readonly<Record<string, string | undefined>>): string[] {
  const blocked: string[] = [];
  if (env.EVOLUTION_WRITE_ENABLED !== "true") blocked.push("EVOLUTION_WRITE_ENABLED no es true");
  if (!env.EVOLUTION_GITHUB_WRITE_TOKEN?.trim()) blocked.push("falta EVOLUTION_GITHUB_WRITE_TOKEN");
  if (!env.EVOLUTION_WRITE_OWNER?.trim()) blocked.push("falta EVOLUTION_WRITE_OWNER");
  return blocked;
}

export async function absorbCandidate(input: {
  writer: GitHubWriter;
  env: Readonly<Record<string, string | undefined>>;
  masterRepo: string;
  candidateRepo: string;
  candidateSha: string;
  candidateBranch: string;
  slot: string;
  paths: readonly string[];
  cycleId: string;
  readyForHumanReview: boolean;
  scoreBefore: number;
  scoreAfter: number;
}): Promise<AbsorbOutcome> {
  if (!input.readyForHumanReview) return { ok: false, code: "ABSORB_GATE_NOT_READY", blockedBy: ["compuerta de absorción no lista"] };
  if (!(input.scoreAfter > input.scoreBefore)) return { ok: false, code: "ABSORB_WITHOUT_IMPROVEMENT", blockedBy: ["scoreAfter debe superar scoreBefore"] };
  const blockedBy = canWriteGitHub(input.env);
  if (blockedBy.length) return { ok: false, code: "ABSORB_WRITE_DISABLED", blockedBy };
  if (!input.paths.length) return { ok: false, code: "ABSORB_NO_PATHS", blockedBy: ["slot sin rutas candidatas"] };

  if (input.paths.slice(0, 40).some((p) => p.includes("..") || p.startsWith("/"))) {
    return { ok: false, code: "ABSORB_UNSAFE_PATH", blockedBy: ["ruta candidata fuera del repositorio"] };
  }
  const masterRef = await input.writer.getRefSha(input.masterRepo, "heads/main");
  const branch = `evolution/absorb-${input.slot.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${input.cycleId.slice(0, 8)}`;
  const files: Array<{ path: string; content: string | null }> = [];
  const records: AbsorbRecord[] = [];
  for (const path of input.paths.slice(0, 40)) {
    if (path.includes("..") || path.startsWith("/")) return { ok: false, code: "ABSORB_UNSAFE_PATH", blockedBy: [path] };
    const candidate = await input.writer.getContent(input.candidateRepo, path, input.candidateSha);
    if (!candidate) continue;
    const master = await input.writer.getContent(input.masterRepo, path, "main");
    files.push({ path, content: candidate.content });
    records.push({
      path, previousSha: master?.sha ?? null, previousContent: master?.content ?? null, candidateSha: input.candidateSha,
    });
  }
  if (!records.length) return { ok: false, code: "ABSORB_NO_FILES", blockedBy: ["el candidato no tiene archivos legibles en el slot"] };

  await input.writer.createBranch(input.masterRepo, branch, masterRef);
  const baseline = Buffer.from(JSON.stringify(records)).toString("base64");
  const commit = await input.writer.commitFiles(input.masterRepo, {
    branch, baseSha: masterRef, files,
    message: `feat(evolution): absorber ${input.slot} desde ${input.candidateRepo}@${input.candidateSha.slice(0, 7)}`,
  });
  const pullRequest = await input.writer.openDraftPullRequest(input.masterRepo, {
    head: branch,
    base: "main",
    title: `[Evolución] Absorber ${input.slot} desde ${input.candidateRepo}`,
    body: [
      `Ciclo ${input.cycleId}. Slot \`${input.slot}\`.`,
      `Candidato: \`${input.candidateRepo}@${input.candidateSha}\` (rama ${input.candidateBranch}).`,
      `Score: ${input.scoreBefore} → ${input.scoreAfter}.`,
      "PR en borrador: requiere revisión humana y checks de CI en verde antes de fusionar.",
      `<!-- tamv-absorb-baseline:${baseline} -->`,
    ].join("\n\n"),
  });
  return { ok: true, code: "ABSORB_PR_OPENED", branch, commitSha: commit.commitSha, pullRequest, files: records };
}

export function evaluateChecksForMerge(checks: ReadonlyArray<{ name: string; status: string; conclusion: string | null }>): {
  mergeable: boolean; pending: string[]; failed: string[];
} {
  const pending = checks.filter((c) => c.status !== "completed").map((c) => c.name);
  const failed = checks.filter((c) => c.status === "completed" && c.conclusion !== "success" && c.conclusion !== "neutral" && c.conclusion !== "skipped").map((c) => c.name);
  return { mergeable: checks.length > 0 && pending.length === 0 && failed.length === 0, pending, failed };
}

/** Rollback: si el PR sigue abierto lo cierra y borra la rama; si se fusionó, abre un PR de reversión. */
export async function rollbackAbsorb(input: {
  writer: GitHubWriter;
  masterRepo: string;
  branch: string;
  pullRequestNumber: number;
  baseline: readonly AbsorbRecord[];
  merged: boolean;
  cycleId: string;
}): Promise<{ ok: boolean; code: string; pullRequest?: { number: number; htmlUrl: string } }> {
  if (!input.merged) {
    await input.writer.closePullRequest(input.masterRepo, input.pullRequestNumber);
    await input.writer.deleteBranch(input.masterRepo, input.branch).catch(() => undefined);
    return { ok: true, code: "ROLLBACK_CLOSED_UNMERGED" };
  }
  const mainSha = await input.writer.getRefSha(input.masterRepo, "heads/main");
  const revertBranch = `evolution/revert-${input.cycleId.slice(0, 8)}`;
  await input.writer.createBranch(input.masterRepo, revertBranch, mainSha);
  const files = input.baseline.map((item) => ({ path: item.path, content: item.previousContent }));
  await input.writer.commitFiles(input.masterRepo, {
    branch: revertBranch, baseSha: mainSha, files,
    message: `revert(evolution): revertir absorción del PR #${input.pullRequestNumber}`,
  });
  const pullRequest = await input.writer.openDraftPullRequest(input.masterRepo, {
    head: revertBranch, base: "main",
    title: `[Evolución] Revertir absorción #${input.pullRequestNumber}`,
    body: `Reversión generada por el motor de evolución para el ciclo ${input.cycleId}. Restaura los blobs previos de ${input.baseline.length} archivo(s).`,
  });
  return { ok: true, code: "ROLLBACK_PR_OPENED", pullRequest };
}

/** Puntaje v2: añade contenido, Lighthouse y revisión de modelo opcional al puntaje base. */
export function scoreV2(signals: Signals, extras: {
  hasDocs?: boolean; lighthouse?: { performance: number; accessibility: number } | null; modelReview?: number | null;
} = {}): { total: number; components: Record<string, number> } {
  const hasTests = signals.hasTests ? 1 : 0;
  const components: Record<string, number> = {
    content: extras.hasDocs ? 80 : signals.hasTypeScript && signals.fileCount > 20 ? 60 : 35,
    tests: hasTests ? 85 : 20,
    lighthouse: extras.lighthouse
      ? Math.round((Math.max(0, Math.min(100, extras.lighthouse.performance)) + Math.max(0, Math.min(100, extras.lighthouse.accessibility))) / 2)
      : 0,
    modelReview: typeof extras.modelReview === "number" ? Math.max(0, Math.min(100, extras.modelReview)) : 0,
  };
  const weights: Record<string, number> = { content: 0.3, tests: 0.3, lighthouse: 0.25, modelReview: 0.15 };
  const available = Object.keys(components).filter((key) => key !== "lighthouse" && key !== "modelReview" || components[key] > 0);
  const weightSum = available.reduce((sum, key) => sum + weights[key], 0) || 1;
  const total = available.reduce((sum, key) => sum + components[key] * weights[key], 0) / weightSum;
  return { total: Math.round(total * 10) / 10, components };
}
