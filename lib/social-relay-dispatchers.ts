/**
 * Despachadores reales de Social Relay por red.
 *
 * Cada red habla su API oficial y falla cerrado si falta credenciales:
 * nunca se marca `published` sin un identificador devuelto por la
 * plataforma. Las redes que exigieron una decisión de producto (WhatsApp
 * Broadcasting, Instagram/YouTube/TikTok con contenido multimedia) se
 * mantienen bloqueadas con el motivo exacto en vez de fingir envío.
 */
import { dispatchToFacebook, unsupportedNetworkDispatch, type DispatchResult } from "./social-relay-dispatch.ts";
import type { SocialNetwork } from "./social-relay-shared.ts";

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  headers?: { get(name: string): string | null };
}
export type FetchFn = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<FetchResponseLike>;

/** Lee explícitamente del entorno las variables de despacho (sin exponerlas al cliente). */
export function socialRelayEnv(): Record<string, string | undefined> {
  return {
    TAMV_SOCIAL_FACEBOOK_PAGE_ID: process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ID,
    TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN: process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN,
    TAMV_SOCIAL_TELEGRAM_BOT_TOKEN: process.env.TAMV_SOCIAL_TELEGRAM_BOT_TOKEN,
    TAMV_SOCIAL_TELEGRAM_CHAT_ID: process.env.TAMV_SOCIAL_TELEGRAM_CHAT_ID,
    TAMV_SOCIAL_TELEGRAM_CHANNEL_USERNAME: process.env.TAMV_SOCIAL_TELEGRAM_CHANNEL_USERNAME,
    TAMV_SOCIAL_X_ACCESS_TOKEN: process.env.TAMV_SOCIAL_X_ACCESS_TOKEN,
    TAMV_SOCIAL_LINKEDIN_ACCESS_TOKEN: process.env.TAMV_SOCIAL_LINKEDIN_ACCESS_TOKEN,
    TAMV_SOCIAL_LINKEDIN_AUTHOR_URN: process.env.TAMV_SOCIAL_LINKEDIN_AUTHOR_URN,
    TAMV_SOCIAL_REDDIT_ACCESS_TOKEN: process.env.TAMV_SOCIAL_REDDIT_ACCESS_TOKEN,
    TAMV_SOCIAL_REDDIT_SUBREDDIT: process.env.TAMV_SOCIAL_REDDIT_SUBREDDIT,
    TAMV_SOCIAL_THREADS_ACCESS_TOKEN: process.env.TAMV_SOCIAL_THREADS_ACCESS_TOKEN,
    TAMV_SOCIAL_THREADS_USER_ID: process.env.TAMV_SOCIAL_THREADS_USER_ID,
    TAMV_SOCIAL_THREADS_USERNAME: process.env.TAMV_SOCIAL_THREADS_USERNAME,
  };
}

export interface DispatchInput {
  text: string;
  title?: string;
  sourceUrl?: string | null;
  env: Readonly<Record<string, string | undefined>>;
  fetchFn?: FetchFn;
}

type OkResult = Extract<DispatchResult, { ok: true }>;
type Blocked = Extract<DispatchResult, { ok: false }>;

function blocked(network: string, code: string, blockedBy: string[]): Blocked {
  return { ok: false, network, code, blockedBy, verifiedByPlatform: false };
}

function missing(env: DispatchInput["env"], names: readonly string[]): string[] {
  return names.filter((name) => !env[name]?.trim());
}

async function call(
  fetchFn: FetchFn,
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
  network: string,
): Promise<{ response: FetchResponseLike; payload: Record<string, unknown> | null } | Blocked> {
  try {
    const response = await fetchFn(url, init);
    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    return { response, payload };
  } catch {
    return blocked(network, "PLATFORM_UNREACHABLE", ["la API de la plataforma no respondió; reintentar sin marcar publicado"]);
  }
}

function rejection(network: string, response: FetchResponseLike, payload: Record<string, unknown> | null): Blocked {
  const detail =
    (payload && typeof payload === "object" && (payload.error as { message?: unknown } | undefined)?.message) ||
    (payload && typeof payload.detail === "string" && payload.detail) ||
    (payload && typeof payload.message === "string" && payload.message) ||
    `HTTP ${response.status}`;
  return blocked(network, "PLATFORM_REJECTED", [String(detail).slice(0, 300)]);
}

export async function dispatchToTelegram(input: DispatchInput, fetchFn: FetchFn): Promise<OkResult | Blocked> {
  const required = ["TAMV_SOCIAL_TELEGRAM_BOT_TOKEN", "TAMV_SOCIAL_TELEGRAM_CHAT_ID"] as const;
  const absent = missing(input.env, required);
  if (absent.length) return blocked("telegram", "BLOCKED_MISSING_CREDENTIALS", [...absent]);
  if (!input.text.trim()) return blocked("telegram", "EMPTY_TEXT", ["texto de la adaptación vacío"]);
  const token = input.env[required[0]]!.trim();
  const chatId = input.env[required[1]]!.trim();
  const result = await call(
    fetchFn,
    `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: input.text.trim(), disable_web_page_preview: false }),
    },
    "telegram",
  );
  if ("ok" in result) return result;
  const messageId = (result.payload?.result as { message_id?: unknown } | undefined)?.message_id;
  if (!result.response.ok || !result.payload?.ok || !Number.isSafeInteger(messageId)) {
    return rejection("telegram", result.response, result.payload);
  }
  const username = input.env.TAMV_SOCIAL_TELEGRAM_CHANNEL_USERNAME?.trim().replace(/^@/, "");
  const externalUrl = username
    ? `https://t.me/${encodeURIComponent(username)}/${messageId}`
    : `https://t.me/c/${encodeURIComponent(chatId.replace(/^-100/, ""))}/${messageId}`;
  return {
    ok: true, network: "telegram", externalPostId: `${chatId}:${messageId}`,
    externalUrl, verifiedByPlatform: true,
  };
}

export async function dispatchToX(input: DispatchInput, fetchFn: FetchFn): Promise<OkResult | Blocked> {
  const required = ["TAMV_SOCIAL_X_ACCESS_TOKEN"] as const;
  const absent = missing(input.env, required);
  if (absent.length) return blocked("x", "BLOCKED_MISSING_CREDENTIALS", [...absent]);
  if (!input.text.trim()) return blocked("x", "EMPTY_TEXT", ["texto de la adaptación vacío"]);
  const result = await call(
    fetchFn,
    "https://api.x.com/2/tweets",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${input.env[required[0]]!.trim()}` },
      body: JSON.stringify({ text: input.text.trim().slice(0, 280) }),
    },
    "x",
  );
  if ("ok" in result) return result;
  const id = (result.payload?.data as { id?: unknown } | undefined)?.id;
  if (!result.response.ok || typeof id !== "string" || !id) return rejection("x", result.response, result.payload);
  return { ok: true, network: "x", externalPostId: id, externalUrl: `https://x.com/i/web/status/${id}`, verifiedByPlatform: true };
}

export async function dispatchToLinkedIn(input: DispatchInput, fetchFn: FetchFn): Promise<OkResult | Blocked> {
  const required = ["TAMV_SOCIAL_LINKEDIN_ACCESS_TOKEN", "TAMV_SOCIAL_LINKEDIN_AUTHOR_URN"] as const;
  const absent = missing(input.env, required);
  if (absent.length) return blocked("linkedin", "BLOCKED_MISSING_CREDENTIALS", [...absent]);
  if (!input.text.trim()) return blocked("linkedin", "EMPTY_TEXT", ["texto de la adaptación vacío"]);
  const commentary = input.text.trim().slice(0, 3000);
  const result = await call(
    fetchFn,
    "https://api.linkedin.com/rest/posts",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.env[required[0]]!.trim()}`,
        "LinkedIn-Version": "202401",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        author: input.env[required[1]]!.trim(),
        commentary,
        visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    },
    "linkedin",
  );
  if ("ok" in result) return result;
  const id = result.response.headers?.get("x-restli-id") ?? result.payload?.id;
  if (!result.response.ok || typeof id !== "string" || !id) return rejection("linkedin", result.response, result.payload);
  return { ok: true, network: "linkedin", externalPostId: id, externalUrl: `https://www.linkedin.com/feed/update/${id}`, verifiedByPlatform: true };
}

export async function dispatchToReddit(input: DispatchInput, fetchFn: FetchFn): Promise<OkResult | Blocked> {
  const required = ["TAMV_SOCIAL_REDDIT_ACCESS_TOKEN", "TAMV_SOCIAL_REDDIT_SUBREDDIT"] as const;
  const absent = missing(input.env, required);
  if (absent.length) return blocked("reddit", "BLOCKED_MISSING_CREDENTIALS", [...absent]);
  if (!input.text.trim()) return blocked("reddit", "EMPTY_TEXT", ["texto de la adaptación vacío"]);
  const subreddit = input.env[required[1]]!.trim().replace(/^r\//, "");
  const body = new URLSearchParams({
    api_type: "json",
    kind: "self",
    sr: subreddit,
    title: (input.title?.trim() || "TAMV Online Network").slice(0, 300),
    text: input.text.trim().slice(0, 40000),
  });
  const result = await call(
    fetchFn,
    "https://oauth.reddit.com/api/submit",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${input.env[required[0]]!.trim()}`,
        "User-Agent": "tamv-social-relay/1.0",
      },
      body: body.toString(),
    },
    "reddit",
  );
  if ("ok" in result) return result;
  const data = ((result.payload?.json as { data?: { id?: unknown; url?: unknown; errors?: unknown } } | undefined)?.data) ?? {};
  const errors = (result.payload?.json as { errors?: unknown } | undefined)?.errors;
  if (!result.response.ok || (Array.isArray(errors) && errors.length) || typeof data.id !== "string" || !data.id) {
    return rejection("reddit", result.response, result.payload);
  }
  const externalUrl = typeof data.url === "string" && data.url.startsWith("https://")
    ? data.url
    : `https://www.reddit.com/r/${encodeURIComponent(subreddit)}/comments/${data.id}`;
  return { ok: true, network: "reddit", externalPostId: data.id, externalUrl, verifiedByPlatform: true };
}

export async function dispatchToThreads(input: DispatchInput, fetchFn: FetchFn): Promise<OkResult | Blocked> {
  const required = ["TAMV_SOCIAL_THREADS_ACCESS_TOKEN", "TAMV_SOCIAL_THREADS_USER_ID"] as const;
  const absent = missing(input.env, required);
  if (absent.length) return blocked("threads", "BLOCKED_MISSING_CREDENTIALS", [...absent]);
  if (!input.text.trim()) return blocked("threads", "EMPTY_TEXT", ["texto de la adaptación vacío"]);
  const token = input.env[required[0]]!.trim();
  const userId = encodeURIComponent(input.env[required[1]]!.trim());
  const create = await call(
    fetchFn,
    `https://graph.threads.net/v1.0/${userId}/threads`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ media_type: "TEXT", text: input.text.trim().slice(0, 500), access_token: token }).toString(),
    },
    "threads",
  );
  if ("ok" in create) return create;
  const creationId = create.payload?.id;
  if (!create.response.ok || typeof creationId !== "string" || !creationId) {
    return rejection("threads", create.response, create.payload);
  }
  const publish = await call(
    fetchFn,
    `https://graph.threads.net/v1.0/${userId}/threads_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ creation_id: creationId, access_token: token }).toString(),
    },
    "threads",
  );
  if ("ok" in publish) return publish;
  const id = publish.payload?.id;
  if (!publish.response.ok || typeof id !== "string" || !id) return rejection("threads", publish.response, publish.payload);
  const username = input.env.TAMV_SOCIAL_THREADS_USERNAME?.trim().replace(/^@/, "");
  return {
    ok: true, network: "threads", externalPostId: id,
    externalUrl: username ? `https://www.threads.net/@${encodeURIComponent(username)}/post/${id}` : `https://www.threads.net/t/${id}`,
    verifiedByPlatform: true,
  };
}

const PRODUCT_DECISION_BLOCKS: Partial<Record<SocialNetwork, string>> = {
  instagram: "Instagram exige contenedor multimedia y cuenta profesional; decisión de producto sobre imagen/video pendiente",
  youtube: "YouTube requiere subida de video con OAuth de canal; no admite publicación de solo texto",
  tiktok: "TikTok requiere video vertical y revisión de su API de contenido; no admite publicación de solo texto",
  whatsapp: "WhatsApp Cloud API envía mensajes a destinatarios con opt-in, no difunde a canales; requiere decisión de producto",
};

export async function dispatchToNetwork(
  network: SocialNetwork,
  input: DispatchInput,
): Promise<DispatchResult> {
  const fetchFn = input.fetchFn ?? (globalThis.fetch as unknown as FetchFn);
  switch (network) {
    case "facebook":
      return dispatchToFacebook({
        text: input.text,
        link: input.sourceUrl ?? null,
        config: {
          pageId: input.env.TAMV_SOCIAL_FACEBOOK_PAGE_ID,
          pageAccessToken: input.env.TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN,
        },
        fetchFn: fetchFn as never,
      });
    case "telegram": return dispatchToTelegram(input, fetchFn);
    case "x": return dispatchToX(input, fetchFn);
    case "linkedin": return dispatchToLinkedIn(input, fetchFn);
    case "reddit": return dispatchToReddit(input, fetchFn);
    case "threads": return dispatchToThreads(input, fetchFn);
    default: {
      const reason = PRODUCT_DECISION_BLOCKS[network];
      return reason
        ? blocked(network, "BLOCKED_PRODUCT_DECISION", [reason])
        : unsupportedNetworkDispatch(network);
    }
  }
}
