import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { apiError, isSameOriginRequest } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function safeQuery<T = Record<string, unknown>>(query: ReturnType<typeof sql>) {
  try {
    const result = await db.execute(query);
    return (result.rows ?? []) as T[];
  } catch {
    return [] as T[];
  }
}

export async function GET(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "account-export", limit: 5, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return apiError("La autenticación no está disponible en este momento.", 503);
  }
  if (!session?.user?.id) return apiError("Inicia sesión para exportar tus datos.", 401);

  const userId = session.user.id;
  const [topics, replies, reports] = await Promise.all([
    safeQuery(sql`SELECT id, title, body, category, moderation_status, created_at, updated_at FROM public.forum_topics WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 500`),
    safeQuery(sql`SELECT id, topic_id, body, moderation_status, created_at, updated_at FROM public.forum_replies WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 1000`),
    safeQuery(sql`SELECT id, target_type, target_id, reason, status, created_at FROM public.forum_reports WHERE reporter_user_id = ${userId} ORDER BY created_at DESC LIMIT 500`),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    policy: "export-v1",
    user: { id: session.user.id, email: session.user.email ?? null, name: session.user.name ?? null },
    forum: { topics, replies, reports },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="tamv-account-export-${userId}.json"`,
      "cache-control": "no-store",
    },
  });
}
