import { getMetricSnapshot } from "./metrics.ts";
import { resolveDatabaseUrl } from "../db/database-url.ts";

type Env = Readonly<Record<string, string | undefined>>;

export async function buildTamvInsights(env: Env = process.env) {
  const metrics = getMetricSnapshot(100);
  const dbConfigured = Boolean(resolveDatabaseUrl(env));
  const now = new Date().toISOString();

  // Best-effort local integrity signals (no DB required)
  let mission = { ok: false, count: 0, head: null as string | null, error: "NOT_CHECKED" };
  try {
    const mod = await import("../isabella/mission-store.ts");
    const listed = await mod.listMissionRecordsSmart(env, 1);
    mission = { ok: listed.integrity === "ok", count: listed.rows.length, head: listed.rows[0]?.hash ?? null, error: listed.integrity === "ok" ? "" : "CORRUPT" };
  } catch (e) {
    mission = { ok: false, count: 0, head: null, error: e instanceof Error ? e.message : "MISSION_CHECK_FAILED" };
  }

  let haal = { ok: false, count: 0, configured: false, error: "NOT_CHECKED" };
  try {
    const hasKey = Boolean(env.HAAL_POLICY_KEY && env.HAAL_POLICY_KEY.length >= 32);
    haal.configured = hasKey;
    if (hasKey) {
      const { HAAL, PolicyAuthority, EvidenceJournal } = await import("../isabella/haal/core.ts");
      const h = new HAAL({ authority: new PolicyAuthority(env.HAAL_POLICY_KEY as string), journal: new EvidenceJournal({ filePath: env.HAAL_JOURNAL_FILE?.trim() || "./data/security/haal-journal.jsonl" }) });
      const items = h.getJournal().export();
      haal = { ok: h.getJournal().verify(), count: items.length, configured: true, error: "" };
    } else {
      haal = { ok: false, count: 0, configured: false, error: "HAAL_NOT_CONFIGURED" };
    }
  } catch (e) {
    haal = { ok: false, count: 0, configured: haal.configured, error: e instanceof Error ? e.message : "HAAL_CHECK_FAILED" };
  }

  return {
    schema: "tamv.observability.insights.v1",
    generatedAt: now,
    superiorToBasicMetrics: {
      includesGovernanceIntegrity: true,
      includesIsabellaActivationSignals: true,
      includesLedgerVerification: true,
      includesCustomMetrics: true,
    },
    runtime: {
      nodeEnv: env.NODE_ENV ?? "unknown",
      vercelEnv: env.VERCEL_ENV ?? null,
      region: env.VERCEL_REGION ?? null,
      commit: env.VERCEL_GIT_COMMIT_SHA ?? null,
    },
    signals: {
      databaseConfigured: dbConfigured,
      missionLedger: mission,
      haalJournal: haal,
    },
    metrics,
  };
}
