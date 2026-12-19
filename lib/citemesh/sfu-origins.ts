/**
 * Shared CITEMESH SFU origin policy.
 *
 * The heartbeat registrar and room-token issuer must enforce the same origin
 * allowlist. Only canonical HTTPS origins are accepted; the paired media
 * endpoint must be WSS on the same host and the fixed /ws path.
 */
export type CitemeshSfuOriginPolicy =
  | { readonly ok: true; readonly origins: readonly string[] }
  | { readonly ok: false; readonly reason: "not_configured" | "invalid" };

export type CitemeshSfuEndpointValidation =
  | { readonly ok: true; readonly httpOrigin: string; readonly wsEndpoint: string }
  | { readonly ok: false; readonly reason: "origin_not_allowed" | "endpoint_invalid" };

export function resolveCitemeshSfuOrigins(value: string | undefined): CitemeshSfuOriginPolicy {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, reason: "not_configured" };
  }

  const entries = value.split(",").map((entry) => entry.trim()).filter(Boolean);
  if (entries.length === 0) return { ok: false, reason: "not_configured" };

  const origins = new Set<string>();
  for (const entry of entries) {
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      return { ok: false, reason: "invalid" };
    }
    if (
      url.protocol !== "https:" ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      url.pathname !== "/" ||
      url.search.length > 0 ||
      url.hash.length > 0
    ) {
      return { ok: false, reason: "invalid" };
    }
    origins.add(url.origin);
  }

  return { ok: true, origins: Object.freeze([...origins].sort()) };
}

export function validateCitemeshSfuEndpoint(
  publicHttpUrl: string,
  publicWsUrl: string,
  allowedOrigins: readonly string[],
): CitemeshSfuEndpointValidation {
  let http: URL;
  let websocket: URL;
  try {
    http = new URL(publicHttpUrl);
    websocket = new URL(publicWsUrl);
  } catch {
    return { ok: false, reason: "endpoint_invalid" };
  }

  if (http.protocol !== "https:" || !allowedOrigins.includes(http.origin)) {
    return { ok: false, reason: "origin_not_allowed" };
  }
  if (
    http.username.length > 0 ||
    http.password.length > 0 ||
    http.pathname !== "/" ||
    http.search.length > 0 ||
    http.hash.length > 0 ||
    websocket.protocol !== "wss:" ||
    websocket.username.length > 0 ||
    websocket.password.length > 0 ||
    websocket.host !== http.host ||
    websocket.pathname !== "/ws" ||
    websocket.search.length > 0 ||
    websocket.hash.length > 0
  ) {
    return { ok: false, reason: "endpoint_invalid" };
  }

  return {
    ok: true,
    httpOrigin: http.origin,
    wsEndpoint: websocket.origin + "/ws",
  };
}
