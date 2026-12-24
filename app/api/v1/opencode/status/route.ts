import { getAppRole } from "../../../../../lib/auth-helpers.ts";
import { checkOpenCodeServer, OpenCodeClientError } from "../../../../../lib/opencode/clients.ts";
import { publicOpenCodeStatus, readOpenCodeConfig } from "../../../../../lib/opencode/config.ts";
import { opencodeJson, requireOpenCodeSession } from "../../../../../lib/opencode/http.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Estado y puertas (sin secretos). `?probe=server` solo admin. */
export async function GET(request: Request): Promise<Response> {
  const auth = await requireOpenCodeSession(request, "opencode-status", 60);
  if (auth instanceof Response) return auth;
  const config = readOpenCodeConfig();
  const body: Record<string, unknown> = { ok: true, ...publicOpenCodeStatus(config) };
  if (new URL(request.url).searchParams.get("probe") === "server") {
    const role = await getAppRole(auth.userId).catch(() => "member" as const);
    if (role !== "admin") {
      return opencodeJson({ ok: false, error: "forbidden", message: "La sonda del servidor OpenCode es solo admin." }, 403);
    }
    try {
      const health = await checkOpenCodeServer({
        serverUrl: config.serverUrl,
        password: process.env.OPENCODE_PASSWORD,
      });
      body.server = { reachable: true, info: health.info };
    } catch (error) {
      body.server = {
        reachable: false,
        code: error instanceof OpenCodeClientError ? error.code : "opencode_server_unreachable",
      };
    }
  }
  return opencodeJson(body);
}
