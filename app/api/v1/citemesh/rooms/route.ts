import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const createRoomSchema = z.object({
  title: z.string().trim().min(1).max(120),
  visibility: z.enum(["private", "unlisted", "public"]).default("private"),
}).strict();

async function getSession(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    return session?.user ? session : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getSession(request);
  if (!session?.user) return apiError("Inicia sesión para consultar tus salas CITEMESH.", 401);

  try {
    const result = await pool.query(
      \`SELECT DISTINCT r.room_id, r.title, r.visibility, r.status, r.created_by, r.created_at,
              r.created_at AS updated_at,
              CASE
                WHEN r.created_by = $1 THEN 'owner'
                ELSE coalesce(m.role, 'participant')
              END AS role,
              (SELECT count(*)::integer FROM public.citemesh_room_members rm WHERE rm.room_id = r.room_id) AS registered_members
         FROM public.citemesh_rooms r
         LEFT JOIN public.citemesh_room_members m
           ON m.room_id = r.room_id AND m.user_id = $1
        WHERE r.status = 'active'
          AND (r.created_by = $1 OR m.user_id = $1 OR r.visibility = 'public' OR r.visibility = 'unlisted')
        ORDER BY r.created_at DESC
        LIMIT 50\`,
      [session.user.id],
    );
    return NextResponse.json({ success: true, data: result.rows }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return apiError("El registro de salas CITEMESH no está disponible. Comprueba la migración 0048.", 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforcePublicRateLimit(request, {
    scope: "citemesh-room-create",
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;
  const session = await getSession(request);
  if (!session?.user) return apiError("Inicia sesión para crear una sala CITEMESH.", 401);

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    const status = error instanceof RequestBodyError && error.code === "payload_too_large" ? 413 : 400;
    return apiError(error instanceof Error ? error.message : "Solicitud no válida.", status);
  }
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) return apiError("Título o visibilidad de sala no válidos.", 422);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = await client.query(
      \`INSERT INTO public.citemesh_rooms (title, visibility, created_by)
       VALUES ($1,$2,$3)
       RETURNING room_id, title, visibility, status, created_by, created_at\`,
      [parsed.data.title, parsed.data.visibility, session.user.id],
    );
    const room = created.rows[0] as { room_id: string } | undefined;
    if (!room) throw new Error("CITEMESH_ROOM_INSERT_EMPTY");
    await client.query(
      \`INSERT INTO public.citemesh_room_members (room_id, user_id, role, invited_by)
       VALUES ($1,$2,'owner',$2)
       ON CONFLICT (room_id, user_id) DO UPDATE SET role = 'owner'\`,
      [room.room_id, session.user.id],
    );
    await client.query("COMMIT");
    return NextResponse.json({ success: true, data: created.rows[0] }, {
      status: 201,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
    return apiError("No se pudo crear la sala CITEMESH.", 503);
  } finally {
    client.release();
  }
}
