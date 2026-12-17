import "server-only";

import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { apiError, isSameOriginRequest } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export async function authorizeFigshareAdmin(request: Request, mutating = false): Promise<Response | null> {
  if (mutating && !isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  let session: Awaited<ReturnType<typeof getRequestSession>>;
  try {
    session = await getRequestSession(request.headers);
  } catch {
    return apiError("La autenticación no está disponible.", 503);
  }
  const userId = session?.user?.id;
  if (typeof userId !== "string" || userId.length === 0) return apiError("Autenticación requerida.", 401);
  let role: Awaited<ReturnType<typeof getAppRole>>;
  try {
    role = await getAppRole(userId);
  } catch {
    return apiError("No se pudo verificar el rol.", 503);
  }
  if (role !== "admin") return apiError("Se requiere el rol de administrador.", 403);
  return await enforcePublicRateLimit(request, {
    scope: "figshare-private-api",
    limit: mutating ? 8 : 30,
    windowMs: 60_000,
  });
}
