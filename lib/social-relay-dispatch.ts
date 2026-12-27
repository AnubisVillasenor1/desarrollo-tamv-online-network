/**
 * Despacho externo de Social Relay (METAVERSO TAMV).
 *
 * Cableado real y fail-closed: hoy solo Facebook tiene credenciales
 * documentadas (`TAMV_SOCIAL_FACEBOOK_PAGE_ID` /
 * `TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN`, ya en `.env.example`).
 * Sin ambas, el despacho se bloquea con el motivo exacto y nunca se
 * marca publicado. Con ambas, se publica vía Graph API y solo una
 * respuesta 2xx con `id` de plataforma permite estado `published`.
 * El resto de redes permanece bloqueado hasta credenciales propias;
 * no se finge publicación automática.
 */
export interface FacebookDispatchConfig { pageId?: string; pageAccessToken?: string }
export type DispatchResult =
  | { ok: true; network: "facebook"; externalPostId: string; externalUrl: string; verifiedByPlatform: true }
  | { ok: false; network: string; code: string; blockedBy: string[]; verifiedByPlatform: false };

export const FACEBOOK_REQUIRED_CONFIG = [
  "TAMV_SOCIAL_FACEBOOK_PAGE_ID",
  "TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN",
] as const;

export function facebookDispatchGate(config: FacebookDispatchConfig): string[] {
  const missing: string[] = [];
  if (!config.pageId?.trim()) missing.push(FACEBOOK_REQUIRED_CONFIG[0]);
  if (!config.pageAccessToken?.trim()) missing.push(FACEBOOK_REQUIRED_CONFIG[1]);
  return missing;
}

type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string }) =>
  Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export async function dispatchToFacebook(input: {
  text: string; link?: string | null; config: FacebookDispatchConfig; fetchFn?: FetchFn;
}): Promise<DispatchResult> {
  const missing = facebookDispatchGate(input.config);
  if (missing.length) {
    return { ok: false, network: "facebook", code: "BLOCKED_MISSING_CREDENTIALS", blockedBy: missing, verifiedByPlatform: false };
  }
  const text = input.text.trim();
  if (!text) return { ok: false, network: "facebook", code: "EMPTY_TEXT", blockedBy: ["texto de la adaptación vacío"], verifiedByPlatform: false };
  const fetchFn = input.fetchFn ?? (globalThis.fetch as unknown as FetchFn);
  const pageId = encodeURIComponent(input.config.pageId!.trim());
  const body = new URLSearchParams({ message: text, access_token: input.config.pageAccessToken!.trim() });
  if (input.link) body.set("link", input.link);
  let response: Awaited<ReturnType<FetchFn>>;
  try {
    response = await fetchFn(`https://graph.facebook.com/v21.0/${pageId}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
  } catch {
    return { ok: false, network: "facebook", code: "PLATFORM_UNREACHABLE", blockedBy: ["Graph API no respondió; reintentar sin marcar publicado"], verifiedByPlatform: false };
  }
  const payload = (await response.json().catch(() => null)) as { id?: unknown; error?: { message?: unknown } } | null;
  if (!response.ok || typeof payload?.id !== "string" || !payload.id) {
    const detail = typeof payload?.error?.message === "string" ? payload.error.message.slice(0, 300) : `HTTP ${response.status}`;
    return { ok: false, network: "facebook", code: "PLATFORM_REJECTED", blockedBy: [detail], verifiedByPlatform: false };
  }
  return {
    ok: true, network: "facebook", externalPostId: payload.id,
    externalUrl: `https://www.facebook.com/${payload.id}`, verifiedByPlatform: true,
  };
}

/** Redes sin despacho automático: bloqueo exacto, sin fingir. */
export function unsupportedNetworkDispatch(network: string): DispatchResult {
  return {
    ok: false, network, code: "BLOCKED_NO_CREDENTIALS_FOR_NETWORK",
    blockedBy: [`credenciales y permisos de API propios de ${network} (decisión y secretos de Edwin)`],
    verifiedByPlatform: false,
  };
}
