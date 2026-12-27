import { getRequestSession } from "../auth-helpers.ts";
import { enforcePublicRateLimit } from "../rate-limit/server.ts";

export function opencodeJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function opencodeError(code: string, message: string, status: number): Response {
  return opencodeJson({ ok: false, error: code, message }, status);
}

/** Sesión TAMV + rate limit compartido; devuelve Response si deniega. */
export async function requireOpenCodeSession(
  request: Request,
  scope: string,
  limit = 30,
): Promise<{ userId: string } | Response> {
  const limited = await enforcePublicRateLimit(request, { scope, limit, windowMs: 60_000 });
  if (limited) return limited;
  let session: Awaited<ReturnType<typeof getRequestSession>> = null;
  try {
    session = await getRequestSession(request.headers);
  } catch {
    return opencodeError("auth_unavailable", "Autenticación no disponible.", 503);
  }
  if (!session?.user) return opencodeError("unauthorized", "Inicia sesión para usar OpenCode gobernado.", 401);
  return { userId: session.user.id };
}

export const WORKSPACE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/u;
