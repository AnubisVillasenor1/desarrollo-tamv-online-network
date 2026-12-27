import { apiJson } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_STATUS_BYTES = 64 * 1024;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function safeEndpoint(): URL | null {
  const raw = process.env.TAMV_PQC_BRIDGE_URL?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    url.username || url.password || url.search || url.hash ||
    (url.pathname !== "/" && url.pathname !== "")
  ) return null;

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const loopback = LOOPBACK_HOSTS.has(host) || host === "::1";
  const production = process.env.NODE_ENV === "production" ||
    ["production", "staging"].includes((process.env.TAMV_RUNTIME_ENV ?? "").toLowerCase());
  const allowedHosts = new Set(
    (process.env.TAMV_PQC_BRIDGE_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((item) => item.trim().toLowerCase().replace(/^\[|\]$/g, ""))
      .filter(Boolean),
  );

  if (url.protocol !== "https:" && !(url.protocol === "http:" && !production && loopback)) return null;
  if (production && (!allowedHosts.has(host) || url.protocol !== "https:")) return null;
  if (!loopback && !allowedHosts.has(host)) return null;
  return url;
}

async function readBoundedJson(response: Response): Promise<Record<string, unknown> | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      total += result.value.byteLength;
      if (total > MAX_STATUS_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function sanitizedBlockers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && /^[A-Z0-9_:-]{1,100}$/.test(item))
    .slice(0, 32);
}

/** Read-only status bridge. It cannot enable or execute cryptographic operations. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-security-pqc-status-get",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const base = safeEndpoint();
  const token = process.env.TAMV_PQC_BRIDGE_API_TOKEN?.trim();
  if (!base || !token || token.length < 32) {
    return apiJson({
      ok: true,
      schema: "tamv.pqc.web-status.v1",
      configured: false,
      reachable: false,
      mode: "unknown",
      productionReady: false,
      productionOperationsEnabled: false,
      blockers: ["PQC_BRIDGE_ENDPOINT_OR_TOKEN_NOT_CONFIGURED"],
    }, 200);
  }

  try {
    const target = new URL("/v1/status", base);
    const response = await fetch(target, {
      method: "GET",
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3_000),
    });
    const remote = await readBoundedJson(response);
    if (!response.ok || !remote || remote.schema !== "tamv.pqc.bridge-status.v1") {
      return apiJson({
        ok: false,
        schema: "tamv.pqc.web-status.v1",
        configured: true,
        reachable: false,
        mode: "unknown",
        productionReady: false,
        productionOperationsEnabled: false,
        blockers: ["PQC_BRIDGE_STATUS_UNAVAILABLE"],
      }, 503);
    }

    const opensslValue = remote.openssl;
    const openssl = opensslValue && typeof opensslValue === "object" && !Array.isArray(opensslValue)
      ? opensslValue as Record<string, unknown>
      : {};
    const allowlistValue = remote.allowlist;
    const allowlist = allowlistValue && typeof allowlistValue === "object" && !Array.isArray(allowlistValue)
      ? allowlistValue as Record<string, unknown>
      : {};
    const count = allowlist.pinnedRepositories;
    const modeValue = remote.mode;
    const mode = modeValue === "lab" || modeValue === "test" ? modeValue : "unknown";

    return apiJson({
      ok: true,
      schema: "tamv.pqc.web-status.v1",
      configured: true,
      reachable: true,
      mode,
      allowlist: {
        available: allowlist.available === true,
        pinnedRepositories: Number.isSafeInteger(count) && (count as number) >= 0 ? count : null,
      },
      crypto: {
        opensslVersion: typeof openssl.version === "string" ? openssl.version.slice(0, 80) : null,
        mlKem768Available: openssl.mlKem768 === true,
        mlDsa65Available: openssl.mlDsa65 === true,
      },
      productionReady: false,
      productionOperationsEnabled: false,
      blockers: sanitizedBlockers(remote.knownBlockers),
    }, 200);
  } catch {
    return apiJson({
      ok: false,
      schema: "tamv.pqc.web-status.v1",
      configured: true,
      reachable: false,
      mode: "unknown",
      productionReady: false,
      productionOperationsEnabled: false,
      blockers: ["PQC_BRIDGE_CONNECTION_FAILED"],
    }, 503);
  }
}
