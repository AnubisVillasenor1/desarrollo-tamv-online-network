import { authorizeEvolutionApi } from "../../../../../lib/governance/evolution-api-auth.ts";
import { evaluateCrown } from "../../../../../lib/governance/crown.ts";
import {
  evaluateDikwChain, evaluateFrontierSentinel, evaluateModelLaddering,
  evaluateSteepReward, recordTimeUp, validateSpatialManifest,
} from "../../../../../lib/governance/operations-gates.ts";
import { validateScratchpad } from "../../../../../lib/isabella/scratchpad.ts";
import { evaluateOnSpendRisk } from "../../../../../lib/architecture/on-spend-risk.ts";
import { evaluateProgramGenManifest } from "../../../../../lib/environments/programgen.ts";
import { evaluateFormalGate, evaluateFractureRegime } from "../../../../../lib/proofs/formal-gate.ts";
import { auditHcuGraph } from "../../../../../lib/hcu/audit.ts";
import {
  SOURCE_REGISTRY, registryHash, validateSourceRegistry,
} from "../../../../../lib/research/source-registry.ts";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function authorize(request: Request): Response | null {
  const result = authorizeEvolutionApi(
    request.headers.get("authorization"),
    process.env.TAMV_INTERNAL_API_TOKEN,
  );
  if (result.ok) return null;
  return result.reason === "not_configured"
    ? json({ ok: false, error: "not_configured" }, 503)
    : json({ ok: false, error: "unauthorized" }, 401);
}

const EVALUATORS: Record<string, (payload: unknown) => unknown> = {
  crown: evaluateCrown,
  scratchpad: validateScratchpad,
  "on-spend": evaluateOnSpendRisk,
  programgen: evaluateProgramGenManifest,
  formal: evaluateFormalGate,
  fracture: evaluateFractureRegime,
  laddering: evaluateModelLaddering,
  steep: evaluateSteepReward,
  sentinel: evaluateFrontierSentinel,
  dikw: evaluateDikwChain,
  "time-up": (payload) => recordTimeUp(payload),
  spatial: validateSpatialManifest,
  "hcu-audit": (payload) => auditHcuGraph(payload),
};

export function GET(request: Request): Response {
  const denied = authorize(request);
  if (denied) return denied;
  return json({
    ok: true,
    kind: "source-registry",
    validation: validateSourceRegistry(),
    registry_hash: registryHash(),
    sources: SOURCE_REGISTRY,
  }, 200);
}

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-attachments-evaluate-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const denied = authorize(request);
  if (denied) return denied;
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return json({ ok: false, error: "payload_too_large" }, 413);
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return json({ ok: false, error: "unreadable_body" }, 400);
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return json({ ok: false, error: "payload_too_large" }, 413);
  }
  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  const { kind, payload } = body as { kind?: unknown; payload?: unknown };
  if (typeof kind !== "string" || !(kind in EVALUATORS)) {
    return json({
      ok: false,
      error: "unknown_kind",
      kinds: Object.keys(EVALUATORS),
    }, 400);
  }
  try {
    const result = (EVALUATORS[kind] as (p: unknown) => unknown)(payload);
    return json({ ok: true, kind, result }, 200);
  } catch (error) {
    return json({
      ok: false,
      kind,
      error: "invalid_payload",
      detail: error instanceof Error ? error.message : "error de validación",
    }, 422);
  }
}
