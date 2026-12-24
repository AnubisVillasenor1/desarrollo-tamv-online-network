import { randomUUID } from "node:crypto";
import { pgQuery } from "@/lib/evolution-engine/pg";
import { runCycle } from "@/lib/evolution-engine/cycle";
import { createGitHubReader } from "@/lib/evolution-engine/github";
import { createPgEngineStore } from "@/lib/evolution-engine/store";
import { verifyBearer } from "@/lib/evolution-engine/auth";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Ciclo manual protegido por EVOLUTION_ADMIN_KEY. Respeta dry_run y engine_enabled. */
export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "evolution-engine-cycle-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!verifyBearer(request.headers.get("authorization"), process.env.EVOLUTION_ADMIN_KEY)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const token = process.env.GITHUB_TOKEN_READ;
  if (!token) return Response.json({ error: "GITHUB_TOKEN_READ no configurado" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { discover?: unknown };
  try {
    const result = await runCycle({
      store: createPgEngineStore(pgQuery),
      github: createGitHubReader({ token, owner: process.env.GITHUB_OWNER ?? "AnubisVillasenor1" }),
      masterRepo: process.env.EVOLUTION_MASTER_REPO ?? "desarrollo-tamv-online-network",
      actor: "admin",
      cycleId: randomUUID(),
      discover: body.discover === true,
      scanLimit: 20,
    });
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { error: "El motor de evolución no pudo completar el ciclo." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
