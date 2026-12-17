const tokenCache = new Map();

function httpsUrl(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be an absolute HTTPS URL`); }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.hash) {
    throw new Error(`${name} must use HTTPS and must not contain credentials or a fragment`);
  }
  if (url.search) throw new Error(`${name} must not contain query parameters`);
  return url;
}

export function parseRedHatConfig(env = process.env) {
  const clientId = env.REDHAT_CLIENT_ID?.trim();
  const clientSecret = env.REDHAT_CLIENT_SECRET;
  const tokenUrlRaw = env.REDHAT_TOKEN_URL?.trim();
  const apiBaseRaw = env.REDHAT_API_BASE_URL?.trim();
  if (!clientId || !clientSecret || !tokenUrlRaw || !apiBaseRaw) {
    const missing = [
      !clientId && "REDHAT_CLIENT_ID",
      !clientSecret && "REDHAT_CLIENT_SECRET",
      !tokenUrlRaw && "REDHAT_TOKEN_URL",
      !apiBaseRaw && "REDHAT_API_BASE_URL",
    ].filter(Boolean);
    throw new Error(`Red Hat integration is not configured: missing ${missing.join(", ")}`);
  }
  const tokenUrl = httpsUrl(tokenUrlRaw, "REDHAT_TOKEN_URL");
  const apiBaseUrl = httpsUrl(apiBaseRaw, "REDHAT_API_BASE_URL");
  apiBaseUrl.pathname = apiBaseUrl.pathname.replace(/\/+$/, "") + "/";
  return { clientId, clientSecret, tokenUrl, apiBaseUrl, scope: env.REDHAT_SCOPE?.trim() || "" };
}

export async function getRedHatAccessToken({ env = process.env, fetchImpl = fetch, now = Date.now } = {}) {
  const config = parseRedHatConfig(env);
  const cacheKey = `${config.tokenUrl.href}\0${config.clientId}\0${config.scope}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > now() + 30_000) return cached.value;

  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`, "utf8").toString("base64");
  const form = new URLSearchParams({ grant_type: "client_credentials" });
  if (config.scope) form.set("scope", config.scope);
  const response = await fetchImpl(config.tokenUrl, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: form,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Red Hat token endpoint returned HTTP ${response.status}`);
  let payload;
  try { payload = await response.json(); } catch { throw new Error("Red Hat token endpoint returned invalid JSON"); }
  if (typeof payload?.access_token !== "string" || payload.access_token.length < 8) {
    throw new Error("Red Hat token response is missing a valid access_token");
  }
  const expiresIn = Number(payload.expires_in);
  if (!Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error("Red Hat token response has invalid expires_in");
  tokenCache.set(cacheKey, { value: payload.access_token, expiresAt: now() + expiresIn * 1000 });
  return payload.access_token;
}

export async function redHatFetch(path, options = {}, deps = {}) {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.split("/").some(part => part === ".." || part === ".")) {
    throw new Error("Red Hat API path must be an absolute path under the configured API base");
  }
  const config = parseRedHatConfig(deps.env ?? process.env);
  const target = new URL(path.slice(1), config.apiBaseUrl);
  if (target.origin !== config.apiBaseUrl.origin || !target.pathname.startsWith(config.apiBaseUrl.pathname)) {
    throw new Error("Red Hat API request escaped the configured API base");
  }
  const fetchImpl = deps.fetchImpl ?? fetch;
  const token = await getRedHatAccessToken({ env: deps.env ?? process.env, fetchImpl, now: deps.now });
  const headers = new Headers(options.headers ?? {});
  headers.set("authorization", `Bearer ${token}`);
  headers.set("accept", headers.get("accept") ?? "application/json");
  if (options.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await fetchImpl(target, {
    ...options,
    headers,
    signal: options.signal ?? AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  return response;
}

/** Clears in-process tokens for deterministic tests and controlled credential rotation. */
export function clearRedHatTokenCache() { tokenCache.clear(); }
