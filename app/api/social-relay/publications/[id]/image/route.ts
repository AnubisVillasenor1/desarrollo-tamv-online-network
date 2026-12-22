import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "social-relay-publications-id-image-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const { id } = await context.params;
  if (!/^TAMV-PUB-[A-F0-9]{16}$/.test(id)) return new Response("Not found", { status: 404 });
  const result = await pool.query(
    "SELECT image_bytes, image_mime FROM public.social_relay_publications WHERE id=$1 AND user_id=$2",
    [id, session.user.id],
  );
  const record = result.rows[0] as { image_bytes?: Buffer | null; image_mime?: string | null } | undefined;
  if (!record?.image_bytes || !["image/jpeg", "image/png", "image/webp"].includes(record.image_mime ?? "")) {
    return new Response("Image not found", { status: 404 });
  }
  return new Response(new Uint8Array(record.image_bytes), {
    status: 200,
    headers: {
      "Content-Type": record.image_mime!,
      "Content-Length": String(record.image_bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
