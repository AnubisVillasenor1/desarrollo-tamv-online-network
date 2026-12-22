import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { isSameOriginRequest } from "@/lib/http";
import { FEDERATION_NO_STORE, federationProblem } from "@/lib/federation/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = { params: Promise<{ jobId: string }> };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-federation-jobs-jobId-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) {
    return federationProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  }
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return federationProblem(503, "SESSION_VERIFICATION_UNAVAILABLE", "No fue posible verificar la sesión.");
  }
  if (!session?.user) return federationProblem(401, "AUTH_REQUIRED", "Inicia sesión para consultar el trabajo.");

  const { jobId } = await context.params;
  if (!UUID_PATTERN.test(jobId)) {
    return federationProblem(400, "FEDERATION_JOB_ID_INVALID", "Identificador de trabajo inválido.");
  }

  let role = "member";
  try {
    role = await getAppRole(session.user.id);
  } catch {
    return federationProblem(503, "ROLE_LOOKUP_UNAVAILABLE", "No fue posible comprobar el rol.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    // tamv_federation_jobs is FORCE ROW LEVEL SECURITY. Cross-domain lookup
    // is performed by the server, then ownership is enforced before returning
    // any result to the caller.
    await client.query("SELECT set_config('app.tamv_federation_code', '*', true)");
    const result = await client.query(
      `SELECT job_id, federation_code, task_type, requested_by, status, attempts,
              max_attempts, result, result_sha256, error_code,
              created_at, updated_at, completed_at
         FROM public.tamv_federation_jobs
        WHERE profile_id = $1 AND job_id = $2
        LIMIT 1`,
      ["tamv-hepta-operational-v2", jobId],
    );
    await client.query("COMMIT");
    const row = result.rows[0] as {
      job_id: string;
      federation_code: string;
      task_type: string;
      requested_by: string | null;
      status: string;
      attempts: number;
      max_attempts: number;
      result: Record<string, unknown> | null;
      result_sha256: string | null;
      error_code: string | null;
      created_at: Date | string;
      updated_at: Date | string;
      completed_at: Date | string | null;
    } | undefined;
    if (!row) return federationProblem(404, "FEDERATION_JOB_NOT_FOUND", "No existe el trabajo solicitado.");
    if (row.requested_by !== session.user.id && role !== "admin") {
      return federationProblem(404, "FEDERATION_JOB_NOT_FOUND", "No existe el trabajo solicitado.");
    }

    const finished = row.status === "succeeded" || row.status === "dead_letter" || row.status === "cancelled";
    return NextResponse.json({
      success: row.status === "succeeded",
      data: {
        jobId: row.job_id,
        federationCode: row.federation_code,
        taskType: row.task_type,
        status: row.status,
        attempts: Number(row.attempts),
        maxAttempts: Number(row.max_attempts),
        result: row.status === "succeeded" ? row.result : null,
        resultSha256: row.status === "succeeded" ? row.result_sha256 : null,
        errorCode: row.status === "dead_letter" ? row.error_code : null,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
        completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
      },
    }, {
      status: finished ? 200 : 202,
      headers: FEDERATION_NO_STORE,
    });
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* preserve original error */ }
    return federationProblem(503, "FEDERATION_JOB_STATUS_UNAVAILABLE", "No se pudo consultar el estado del trabajo.");
  } finally {
    client.release();
  }
}
