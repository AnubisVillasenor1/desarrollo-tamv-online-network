import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { mlJson } from "@/lib/isabella/ml-http";
import { createHypercore, type Hypercore } from "@/lib/hypercore/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cached: Hypercore | null = null;
let cachedKey = "";

function getCore(): Hypercore | null {
  const apiKey = process.env.ISABELLA_HYPERCORE_API_KEY;
  if (!apiKey || apiKey.length < 24) return null;
  const ledgerFile = path.resolve(/* turbopackIgnore: true */ process.env.ISABELLA_HYPERCORE_LEDGER_FILE || "./data/isabella-hypercore-ledger.jsonl");
  const policyVersion = process.env.ISABELLA_HYPERCORE_POLICY_VERSION || "policy-v1";
  const key = `${apiKey}\n${ledgerFile}\n${policyVersion}`;
  if (!cached || cachedKey !== key) {
    cached = createHypercore({ apiKey, ledgerFile, policyVersion });
    cachedKey = key;
  }
  return cached;
}

function authorize(request: Request): boolean {
  const expected = process.env.ISABELLA_HYPERCORE_API_KEY;
  if (!expected || expected.length < 24) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const configured = Buffer.from(expected, "utf8");
  if (supplied.length !== configured.length) return false;
  return timingSafeEqual(supplied, configured);
}

export async function GET(request: Request) {
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-hypercore-metrics",
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;
  if (!authorize(request)) return mlJson(401, { error: "UNAUTHORIZED" });
  const core = getCore();
  if (!core) return mlJson(503, { error: "HYPERCORE_NOT_CONFIGURED" });
  return mlJson(200, { ok: true, ...core.metrics(), policyVersion: core.policyVersion });
}
