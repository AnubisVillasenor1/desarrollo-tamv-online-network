import { authorizeEvolutionApi } from "../governance/evolution-api-auth.ts";
import { enforcePublicRateLimit } from "../rate-limit/server.ts";

type Env = Readonly<Record<string, string | undefined>>;
type FetchLike = typeof fetch;

const HASH_RE = /^[a-f0-9]{64}$/u;
const MAX_REQUEST_BYTES = 65_536;
const MAX_RESPONSE_BYTES = 1_048_576;
const TIMEOUT_MS = 5_000;
const BASE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: BASE_HEADERS });
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function chainConfig(env: Env): { origin: string; chain: string } | Response {
  const raw = env.TAMV_MSR_NODE_URL;
  const chain = env.TAMV_MSR_CHAIN;
  if (!raw || !chain || !HASH_RE.test(chain)) {
    return json(503, { success: false, error: "MSR_NOT_CONFIGURED" });
  }
  let url: URL;
  try { url = new URL(raw); } catch {
    return json(503, { success: false, error: "MSR_CONFIGURATION_INVALID" });
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback))
    || url.username || url.password || url.search || url.hash
    || (url.pathname !== "/" && url.pathname !== "")) {
    return json(503, { success: false, error: "MSR_CONFIGURATION_INVALID" });
  }
  return { origin: url.origin, chain };
}
async function readJson(response: Response): Promise<unknown> {
  const type = response.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) throw new Error("UPSTREAM_PROTOCOL");
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) throw new Error("UPSTREAM_TOO_LARGE");
  const raw = await response.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_RESPONSE_BYTES) throw new Error("UPSTREAM_TOO_LARGE");
  if (!response.ok) throw new Error("UPSTREAM_HTTP");
  try { return JSON.parse(raw) as unknown; } catch { throw new Error("UPSTREAM_PROTOCOL"); }
}
async function upstream(fetchImpl: FetchLike, origin: string, path: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${origin}${path}`, {
      ...init, redirect: "error", cache: "no-store", signal: controller.signal,
      headers: { accept: "application/json", ...init.headers },
    });
    return await readJson(response);
  } finally {
    clearTimeout(timer);
  }
}
function validInfo(value: unknown, chain: string): value is Record<string, unknown> {
  return isRecord(value) && value.chain === chain && typeof value.network === "string"
    && typeof value.version === "string" && Number.isSafeInteger(value.seq)
    && typeof value.head === "string" && isRecord(value.params)
    && typeof value.fenix_cell === "string" && typeof value.infra_cell === "string";
}

export async function handleMsrProxyRequest(
  request: Request,
  path: string[],
  env: Env = process.env,
  fetchImpl: FetchLike = fetch,
  rateLimit: typeof enforcePublicRateLimit = enforcePublicRateLimit,
): Promise<Response> {
  const rateLimited = await rateLimit(request, {
    scope: "msr-proxy",
    limit: 60,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const auth = authorizeEvolutionApi(request.headers.get("authorization"), env.TAMV_MSR_PROXY_TOKEN);
  if (!auth.ok) return json(auth.reason === "not_configured" ? 503 : 401,
    { success: false, error: auth.reason === "not_configured" ? "MSR_PROXY_NOT_CONFIGURED" : "UNAUTHORIZED" });

  const config = chainConfig(env);
  if (config instanceof Response) return config;
  const method = request.method.toUpperCase();
  let upstreamPath: string;
  let expectedHash: string | undefined;

  if (method === "GET" && path.length === 1 && path[0] === "info") {
    upstreamPath = "/v3/info";
  } else if (method === "GET" && path.length === 2 && path[0] === "position"
      && path[1].trim().length > 0 && path[1].length <= 256) {
    upstreamPath = `/v3/msr/cells/${encodeURIComponent(path[1])}/position`;
  } else if (method === "GET" && path.length === 2 && path[0] === "proof" && HASH_RE.test(path[1])) {
    expectedHash = path[1];
    upstreamPath = `/v3/bookpi/verify/${expectedHash}`;
  } else if (method === "POST" && path.length === 1 && path[0] === "transactions") {
    upstreamPath = "/v3/tx";
  } else {
    return json(404, { success: false, error: "MSR_ROUTE_NOT_FOUND" });
  }

  let transaction: Record<string, unknown> | undefined;
  if (method === "POST") {
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      return json(413, { success: false, error: "REQUEST_TOO_LARGE" });
    }
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > MAX_REQUEST_BYTES) {
            await reader.cancel();
            return json(413, { success: false, error: "REQUEST_TOO_LARGE" });
          }
          chunks.push(value);
        }
      } catch {
        return json(400, { success: false, error: "REQUEST_READ_FAILED" });
      } finally {
        reader.releaseLock();
      }
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    try {
      transaction = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    } catch {
      return json(400, { success: false, error: "INVALID_JSON" });
    }
    const body = isRecord(transaction) ? transaction.body : undefined;
    const signatures = isRecord(transaction) ? transaction.signatures : undefined;
    if (!isRecord(body) || body.chain !== config.chain || typeof body.type !== "string"
      || !body.type || typeof body.actor !== "string" || !body.actor
      || !Number.isSafeInteger(body.nonce) || !Number.isSafeInteger(body.expires)
      || !isRecord(body.payload) || !Array.isArray(signatures) || signatures.length < 1) {
      return json(400, { success: false, error: "INVALID_SIGNED_TRANSACTION" });
    }
  }

  try {
    const info = await upstream(fetchImpl, config.origin, "/v3/info");
    if (!validInfo(info, config.chain)) return json(502, { success: false, error: "MSR_CHAIN_MISMATCH" });
    if (upstreamPath === "/v3/info") return json(200, { success: true, data: info });

    const result = await upstream(fetchImpl, config.origin, upstreamPath, method === "POST" ? {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(transaction),
    } : {});
    if (path[0] === "position") {
      const position = isRecord(result) ? result.position : null;
      if (!isRecord(result) || result.cell_id !== path[1] || !isRecord(position)
        || !Object.entries(position).every(([currency, value]) =>
          /^[A-Z]{3}$/.test(currency) && Number.isSafeInteger(value))
        || typeof result.frozen !== "boolean") {
        return json(502, { success: false, error: "MSR_RESPONSE_INVALID" });
      }
    } else if (path[0] === "proof") {
      if (!isRecord(result) || result.entry_hash !== expectedHash
        || typeof result.master_msr_root !== "string" || !HASH_RE.test(result.master_msr_root)) {
        return json(502, { success: false, error: "MSR_RESPONSE_INVALID" });
      }
    } else if (path[0] === "transactions") {
      if (!isRecord(result) || result.status !== "APPROVED" || !Number.isSafeInteger(result.seq)
        || typeof result.tx_hash !== "string" || !HASH_RE.test(result.tx_hash)
        || typeof result.entry_hash !== "string" || !HASH_RE.test(result.entry_hash)) {
        return json(502, { success: false, error: "MSR_RECEIPT_INVALID" });
      }
    }
    return json(method === "POST" ? 201 : 200, { success: true, data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return json(message === "UPSTREAM_TOO_LARGE" ? 502 : 502, {
      success: false,
      error: message === "UPSTREAM_TOO_LARGE" ? "MSR_RESPONSE_TOO_LARGE"
        : message === "UPSTREAM_PROTOCOL" ? "MSR_RESPONSE_INVALID" : "MSR_UPSTREAM_UNAVAILABLE",
    });
  }
}
