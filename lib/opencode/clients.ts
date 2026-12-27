/**
 * Clientes OpenCode: servidor local gobernado y Console (puente de pago).
 *
 * Superficies oficiales verificadas el 2026-12-18:
 * - Servidor: `opencode serve` (V2), Basic auth usuario `opencode` y
 *   contraseña `OPENCODE_PASSWORD`; salud en GET /api/info
 *   (https://opencode.ai/docs/cli/web). El contrato V2 de sesiones se
 *   consume vía @opencode/client; este adaptador no inventa endpoints de
 *   prompt: verifica salud/identidad y falla cerrado sin binario/servidor.
 * - Console: inferencia OpenAI-compatible en
 *   https://opencode.ai/inference/openai/v1/chat/completions con clave
 *   Bearer de servicio (https://opencode.ai/docs/console/api). Los modelos
 *   gratuitos de chat exigen OpenCode (docs/console/models): el puente
 *   directo los rechaza; lo gratuito va por el adaptador local.
 */
import type { OpenCodeModel } from "./catalog.ts";
import type { TokenUsage } from "./metering.ts";

export class OpenCodeClientError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message); this.name = "OpenCodeClientError"; this.code = code;
  }
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

/** URL del servidor local: loopback http o https; nunca http remoto. */
export function validateOpenCodeServerUrl(raw: string | null): URL {
  if (!raw) throw new OpenCodeClientError("opencode_server_not_configured", "TAMV_OPENCODE_SERVER_URL no configurada.");
  let url: URL;
  try { url = new URL(raw); } catch {
    throw new OpenCodeClientError("opencode_server_url_invalid", "URL del servidor OpenCode inválida.");
  }
  if (url.username || url.password) {
    throw new OpenCodeClientError("opencode_server_url_invalid", "La URL no debe llevar credenciales.");
  }
  if (url.protocol === "http:" && isLoopback(url.hostname)) return url;
  if (url.protocol === "https:") return url;
  throw new OpenCodeClientError("opencode_server_url_invalid", "Solo loopback http o https para el servidor OpenCode.");
}

export async function checkOpenCodeServer(input: {
  serverUrl: string | null;
  password: string | undefined;
  fetchFn?: typeof fetch;
}): Promise<{ ok: true; info: unknown }> {
  const base = validateOpenCodeServerUrl(input.serverUrl);
  if (!input.password?.trim()) {
    throw new OpenCodeClientError("opencode_server_password_missing", "OPENCODE_PASSWORD ausente: fail-closed, no se habla con un servidor sin contraseña.");
  }
  const fetchFn = input.fetchFn ?? fetch;
  let res: Response;
  try {
    res = await fetchFn(new URL("/api/info", base), {
      headers: {
        accept: "application/json",
        authorization: `Basic ${Buffer.from(`opencode:${input.password}`, "utf8").toString("base64")}`,
      },
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    throw new OpenCodeClientError("opencode_server_unreachable", "Servidor OpenCode no alcanzable (¿binario instalado y `opencode serve` en marcha?).");
  }
  if (!res.ok) {
    throw new OpenCodeClientError("opencode_server_unhealthy", `Servidor OpenCode respondió HTTP ${res.status} en /api/info.`);
  }
  return { ok: true, info: await res.json().catch(() => null) };
}

export interface ConsoleChatResult {
  content: string;
  usage: TokenUsage;
  upstreamId: string | null;
}

export async function callConsoleChat(input: {
  apiKey: string | undefined;
  model: OpenCodeModel;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  maxOutputTokens: number;
  fetchFn?: typeof fetch;
}): Promise<ConsoleChatResult> {
  if (input.model.free) {
    throw new OpenCodeClientError(
      "free_model_requires_opencode",
      "Los modelos gratuitos de chat exigen OpenCode; el puente Console directo solo sirve modelos de pago.",
    );
  }
  if (!input.apiKey?.trim()) {
    throw new OpenCodeClientError("console_api_key_missing", "OPENCODE_API_KEY ausente en servidor: fail-closed.");
  }
  if (!Number.isSafeInteger(input.maxOutputTokens) || input.maxOutputTokens < 1 || input.maxOutputTokens > 32_768) {
    throw new OpenCodeClientError("invalid_max_output_tokens", "maxOutputTokens fuera de rango [1, 32768].");
  }
  const fetchFn = input.fetchFn ?? fetch;
  let res: Response;
  try {
    res = await fetchFn("https://opencode.ai/inference/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify({
        model: input.model.id,
        messages: input.messages,
        max_tokens: input.maxOutputTokens,
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new OpenCodeClientError("console_unreachable", "Console no alcanzable.");
  }
  if (!res.ok) {
    // No se refleja el cuerpo upstream: puede contener detalle de cuenta.
    throw new OpenCodeClientError("console_upstream_error", `Console respondió HTTP ${res.status}.`);
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const choices = Array.isArray(body?.choices) ? body.choices : [];
  const first = (choices[0] ?? {}) as Record<string, unknown>;
  const message = (first.message ?? {}) as Record<string, unknown>;
  const usageRaw = (body?.usage ?? {}) as Record<string, unknown>;
  const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : 0);
  const details = (usageRaw.prompt_tokens_details ?? {}) as Record<string, unknown>;
  return {
    content: typeof message.content === "string" ? message.content : "",
    usage: {
      inputTokens: int(usageRaw.prompt_tokens),
      outputTokens: int(usageRaw.completion_tokens),
      cacheReadTokens: int(details.cached_tokens),
    },
    upstreamId: typeof body?.id === "string" ? body.id : null,
  };
}
