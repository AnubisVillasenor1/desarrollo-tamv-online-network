import path from "node:path";
import { createHypercore, type Hypercore } from "../hypercore/core.ts";

let cached: Hypercore | null = null;
let cachedKey = "";

function getCore(env: Readonly<Record<string, string | undefined>> = process.env): Hypercore | null {
  const apiKey = env.ISABELLA_HYPERCORE_API_KEY;
  if (!apiKey || apiKey.length < 24) return null;
  const ledgerFile = path.resolve(/* turbopackIgnore: true */ env.ISABELLA_HYPERCORE_LEDGER_FILE || "./data/isabella-hypercore-ledger.jsonl");
  const policyVersion = env.ISABELLA_HYPERCORE_POLICY_VERSION || "policy-v1";
  const key = `${apiKey}\n${ledgerFile}\n${policyVersion}`;
  if (!cached || cachedKey !== key) {
    cached = createHypercore({ apiKey, ledgerFile, policyVersion });
    cachedKey = key;
  }
  return cached;
}

/**
 * Preflight determinista para reducir carga antes de rutas/modelos más costosos.
 * Fail-closed en autenticación/configuración: si no está configurado, retorna null.
 * No sustituye gobernanza Isabella; solo aporta señal mecánica verificable.
 */
export async function runIsabellaHypercorePreflight(
  text: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const core = getCore(env);
  if (!core) return null;
  const apiKey = env.ISABELLA_HYPERCORE_API_KEY as string;
  try {
    const result = await core.run({ text }, `Bearer ${apiKey}`);
    return {
      ok: true as const,
      mode: result.mode,
      verdict: result.verdict,
      cacheHit: result.cacheHit,
      policyVersion: result.policyVersion,
      receipt: result.receipt,
      result: result.result,
    };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "HYPERCORE_ERROR";
    const status = error && typeof error === "object" && "status" in error ? Number((error as { status?: unknown }).status) : 503;
    return { ok: false as const, status, code };
  }
}

export function getIsabellaHypercoreHealth(env: Readonly<Record<string, string | undefined>> = process.env) {
  const core = getCore(env);
  if (!core) return null;
  return { ...core.health(), policyVersion: core.policyVersion, metrics: core.metrics() };
}
