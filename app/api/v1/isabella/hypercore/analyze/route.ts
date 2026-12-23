import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { createHypercore, HypercoreDomainError, type Hypercore } from "@/lib/hypercore/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cached: Hypercore | null = null;
let cachedKey = "";

function getCore(): Hypercore | { error: Response } {
  const apiKey = process.env.ISABELLA_HYPERCORE_API_KEY;
  if (!apiKey || apiKey.length < 24) {
    return { error: mlJson(503, { error: "HYPERCORE_NOT_CONFIGURED" }) };
  }
  const ledgerFile = path.resolve(/* turbopackIgnore: true */ process.env.ISABELLA_HYPERCORE_LEDGER_FILE || "./data/isabella-hypercore-ledger.jsonl");
  const policyVersion = process.env.ISABELLA_HYPERCORE_POLICY_VERSION || "policy-v1";
  const key = `${apiKey}\n${ledgerFile}\n${policyVersion}`;
  if (!cached || cachedKey !== key) {
    cached = createHypercore({ apiKey, ledgerFile, policyVersion });
    cachedKey = key;
  }
  return cached;
}

function authorize(request: Request): "ok" | "not_configured" | "unauthorized" {
  const expected = process.env.ISABELLA_HYPERCORE_API_KEY;
  if (!expected || expected.length < 24) return "not_configured";
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return "unauthorized";
  const supplied = Buffer.from(match[1], "utf8");
  const configured = Buffer.from(expected, "utf8");
  if (supplied.length !== configured.length) return "unauthorized";
  return timingSafeEqual(supplied, configured) ? "ok" : "unauthorized";
}

export async function POST(request: Request) {
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-hypercore-analyze",
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;

  const auth = authorize(request);
  if (auth === "not_configured") return mlJson(503, { error: "HYPERCORE_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });

  const body = await readMLJson(request, 20_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });

  const core = getCore();
  if ("error" in core) return core.error;

  try {
    const result = await core.run(body.value, request.headers.get("authorization"));
    return mlJson(200, result as unknown as Record<string, unknown>);
  } catch (error) {
    if (error instanceof HypercoreDomainError) {
      return mlJson(error.status, { ok: false, code: error.code });
    }
    return mlJson(503, { ok: false, code: "INTERNAL_UNAVAILABLE" });
  }
}
