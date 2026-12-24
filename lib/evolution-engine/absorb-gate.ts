/**
 * Compuerta de absorción del motor de evolución: ningún plan abre PR
 * automáticamente; exige mejora de score, candidato y revisión humana
 * de Edwin. Fail-closed ante datos incompletos.
 */
export interface AbsorbPlanEntry {
  slot: string; action: string; candidateRepo: string | null;
  scoreBefore: number; scoreAfter: number | null;
}
export function evaluateAbsorbGate(entry: AbsorbPlanEntry) {
  const blockedBy: string[] = [];
  if (!entry.candidateRepo) blockedBy.push("sin repo candidato");
  if (entry.action === "skip") blockedBy.push("acción skip no absorbe");
  if (entry.scoreAfter === null || !(entry.scoreAfter > entry.scoreBefore)) {
    blockedBy.push("sin mejora de score verificable (scoreAfter > scoreBefore)");
  }
  return {
    slot: entry.slot,
    readyForHumanReview: blockedBy.length === 0,
    autoOpenPr: false as const,
    requiresHumanReview: true as const,
    blockedBy,
  };
}
export function evaluateAbsorbPlan(plan: AbsorbPlanEntry[]) {
  const verdicts = plan.map(evaluateAbsorbGate);
  return {
    total: verdicts.length,
    readyForHumanReview: verdicts.filter((v) => v.readyForHumanReview).length,
    autoOpenPr: false as const,
    verdicts,
  };
}

/** Estado federativo F1–F7 honesto: sin heartbeats no se afirma vivo. */
export function federativeStatus(heartbeats: Record<string, string | null>, nowMs: number, staleAfterMs = 15 * 60_000) {
  const federations = Array.from({ length: 7 }, (_, i) => {
    const id = `F${i + 1}`;
    const last = heartbeats[id] ?? null;
    const ageMs = last ? nowMs - new Date(last).getTime() : null;
    return { id, lastHeartbeat: last, alive: ageMs !== null && ageMs >= 0 && ageMs <= staleAfterMs };
  });
  return {
    federations, alive: federations.filter((f) => f.alive).length, total: 7,
    note: "Sin heartbeat reciente la federación se reporta no viva; no se inventa presencia distribuida.",
  };
}
