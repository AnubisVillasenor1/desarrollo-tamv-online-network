// Orquestación de un ciclo del motor de evolución.
// Nunca escribe en GitHub: solo lee repos y registra decisiones. La absorción (abrir PR)
// queda deshabilitada hasta una fase posterior con revisión explícita.
import { extractSignals, scoreSignals, type Scores, type Signals, type SlotId } from "./signals.ts";
import { candidatesForSlot, planSelection, type Decision, type RepoScan, type SlotDefinition } from "./select.ts";
import type { GitHubReader, RepoMeta } from "./github.ts";
import { evaluateAbsorbPlan } from "./absorb-gate.ts";

export const MAX_ATTEMPTS = 4;

export interface Job {
  id: string;
  kind: "discover" | "scan";
  payload: { repo?: string };
  attempts: number;
}

export interface EngineFlags {
  engine_enabled: boolean;
  dry_run: boolean;
  max_absorb_per_cycle: number;
}

export interface EngineStore {
  flags(): Promise<EngineFlags>;
  enqueueScan(repo: string): Promise<void>;
  enqueueDiscover(): Promise<void>;
  claimJobs(limit: number): Promise<Job[]>;
  finishJob(job: Job, error: string | null): Promise<void>;
  lastScanSha(repoId: number): Promise<string | null>;
  saveScan(input: {
    repo: RepoMeta;
    sha: string;
    signals: Signals;
    scores: Scores;
  }): Promise<void>;
  latestScans(): Promise<RepoScan[]>;
  slots(): Promise<SlotDefinition[]>;
  saveDecisions(cycleId: string, decisions: Decision[], dryRun: boolean): Promise<void>;
  audit(actor: string, event: string, detail: Record<string, unknown>): Promise<void>;
}

export interface CycleOptions {
  store: EngineStore;
  github: GitHubReader;
  masterRepo: string;
  actor: string;
  cycleId: string;
  discover: boolean;
  scanLimit: number;
  now?: number;
  /** Ejecutor real de absorción (PR en borrador). Sin él, no se escribe en GitHub. */
  absorb?: (decision: Decision, verdict: { slot: string; readyForHumanReview: boolean; autoOpenPr: false }) => Promise<{ ok: boolean; code: string }>;
}

export type ScanOutcome = "scanned" | "unchanged";

export async function scanRepo(
  github: GitHubReader,
  store: EngineStore,
  name: string,
): Promise<ScanOutcome> {
  const meta = await github.getRepo(name);
  const sha = await github.getBranchSha(meta.name, meta.default_branch);
  if ((await store.lastScanSha(meta.id)) === sha) return "unchanged";
  const tree = await github.getTreePaths(meta.name, sha);
  const pkg = await github.getPackageJson(meta.name, sha);
  const signals = extractSignals(tree.paths, pkg);
  signals.truncated = tree.truncated;
  const scores = scoreSignals(signals);
  await store.saveScan({ repo: meta, sha, signals, scores });
  return "scanned";
}

export async function runCycle(opts: CycleOptions): Promise<Record<string, unknown>> {
  const { store, github } = opts;
  const now = opts.now ?? Date.now();
  const flags = await store.flags();
  if (!flags.engine_enabled) {
    await store.audit(opts.actor, "cycle_skipped", { reason: "engine_enabled=false" });
    return { skipped: "engine disabled" };
  }

  if (opts.discover) {
    await store.enqueueDiscover();
  }

  const jobs = await store.claimJobs(opts.scanLimit);
  const results: Array<{ id: string; kind: string; ok: boolean; outcome?: string }> = [];
  for (const job of jobs) {
    try {
      if (job.kind === "discover") {
        const repos = await github.listOwnRepos();
        for (const r of repos) {
          if (r.name !== opts.masterRepo) await store.enqueueScan(r.name);
        }
        await store.finishJob(job, null);
        results.push({ id: job.id, kind: job.kind, ok: true });
      } else {
        const outcome = await scanRepo(github, store, job.payload.repo ?? "");
        await store.finishJob(job, null);
        results.push({ id: job.id, kind: job.kind, ok: true, outcome });
      }
    } catch (e) {
      await store.finishJob(job, String(e));
      results.push({ id: job.id, kind: job.kind, ok: false });
    }
  }

  // El repo maestro se escanea siempre para que el incumbente se mida con la misma fórmula.
  await scanRepo(github, store, opts.masterRepo);

  const slots = await store.slots();
  const scans = await store.latestScans();
  const bySlot = new Map<SlotId, ReturnType<typeof candidatesForSlot>>();
  for (const slot of slots) {
    bySlot.set(slot.slot, candidatesForSlot(slot, scans, opts.masterRepo, now));
  }
  const decisions = planSelection(slots, bySlot, flags.max_absorb_per_cycle);
  await store.saveDecisions(opts.cycleId, decisions, flags.dry_run);

  const pendingWrites = decisions.filter((d) => d.action !== "skip");
  const absorbPlan = pendingWrites.map((d) => ({
    slot: d.slot,
    action: d.action,
    candidateRepo: d.candidate_repo,
    reason: d.reason,
    scoreBefore: d.score_before,
    scoreAfter: d.score_after,
    requiresHumanReview: true,
    autoOpenPr: false,
  }));
  if (pendingWrites.length > 0) {
    await store.audit(opts.actor, "absorb_plan_generated", {
      cycleId: opts.cycleId,
      dryRun: flags.dry_run,
      slots: pendingWrites.map((d) => d.slot),
      plan: absorbPlan,
    });
    if (!flags.dry_run) {
      const gate = evaluateAbsorbPlan(absorbPlan);
      if (opts.absorb) {
        // Fase 4: abre PR en borrador solo para entradas que la compuerta declara listas.
        for (const decision of pendingWrites) {
          const verdict = gate.verdicts.find((v) => v.slot === decision.slot);
          if (!verdict?.readyForHumanReview) continue;
          try {
            const result = await opts.absorb(decision, { slot: verdict.slot, readyForHumanReview: true, autoOpenPr: false });
            await store.audit(opts.actor, "absorb_result", { cycleId: opts.cycleId, slot: decision.slot, ...result });
          } catch (e) {
            await store.audit(opts.actor, "absorb_result", { cycleId: opts.cycleId, slot: decision.slot, ok: false, code: String(e) });
          }
        }
      } else {
        await store.audit(opts.actor, "absorb_not_implemented", {
          cycleId: opts.cycleId,
          slots: pendingWrites.map((d) => d.slot),
          reason: "auto_pr_disabled_requires_human_review",
        });
      }
    }
  }

  await store.audit(opts.actor, "selection_done", {
    cycleId: opts.cycleId,
    dryRun: flags.dry_run,
    decisions: decisions.length,
    absorbPlanCount: absorbPlan.length,
    absorbGate: evaluateAbsorbPlan(absorbPlan),
  });

  return {
    cycleId: opts.cycleId,
    dryRun: flags.dry_run,
    jobs: results,
    decisions,
    absorbPlan,
  };
}

export function nextRunAfter(attempts: number, now: number): string {
  return new Date(now + 2 ** attempts * 60_000).toISOString();
}
