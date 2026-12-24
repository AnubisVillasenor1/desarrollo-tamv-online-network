import "server-only";

import { requireModeratorRequest } from "../auth-helpers.ts";
import { isSameOriginRequest } from "../http.ts";
import { toipProblem } from "./http.ts";

export type ToipOperatorCheck =
  | { ok: true; userId: string }
  | { ok: false; response: Response };

/**
 * Registrar emisores y appendear registros exige una sesión con rol de
 * moderación y un origen same-origin. La API pública de verificación no pasa
 * por aquí. Un 403/401 nunca debe convertirse en éxito.
 */
export async function requireToipOperator(request: Request): Promise<ToipOperatorCheck> {
  if (!isSameOriginRequest(request)) {
    return { ok: false, response: toipProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.") };
  }
  let moderator: Awaited<ReturnType<typeof requireModeratorRequest>>;
  try {
    moderator = await requireModeratorRequest(request.headers);
  } catch {
    return {
      ok: false,
      response: toipProblem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión y el rol."),
    };
  }
  if (!moderator) {
    return {
      ok: false,
      response: toipProblem(403, "TOIP_OPERATOR_REQUIRED", "Se requiere rol de moderación para operar el registro TOIP."),
    };
  }
  return { ok: true, userId: moderator.user.id };
}
