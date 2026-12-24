/**
 * Backend DeepSeek opcional para Isabella.
 *
 * Reutiliza la gobernanza LUMEN, la redacción de secretos y la auditoría de
 * `gateway.ts`; este módulo sólo aporta configuración fail-closed, el cliente
 * HTTP mínimo compatible con OpenAI y un generador inyectable. La clave vive
 * únicamente en el servidor y nunca se incluye en errores, auditoría ni
 * respuestas. Sin `DEEPSEEK_API_KEY` el backend queda `not_configured` y no se
 * realiza ninguna petición.
 */
import { chatWithModel } from "./gateway.ts";
import type {
  ModelChatInput,
  ModelChatResult,
  ModelConfig,
  ModelGenerationRequest,
  ModelGenerationResponse,
  ModelGenerator,
  ModelUsage,
} from "./types.ts";

type Env = Readonly<Record<string, string | undefined>>;

export type DeepSeekModel = "deepseek-flash" | "deepseek-v4-pro" | "deepseek-chat" | "deepseek-reasoner";
export type DeepSeekReasoning = "off" | "low" | "medium" | "high";

export const DEEPSEEK_ALLOWED_MODELS: readonly DeepSeekModel[] = [
  "deepseek-flash",
  "deepseek-v4-pro",
  "deepseek-chat",
  "deepseek-reasoner",
];

export interface DeepSeekConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: DeepSeekModel;
  readonly timeoutMs: number;
  readonly maxTokens: number;
  readonly reasoning: DeepSeekReasoning;
  readonly allowedModels: readonly DeepSeekModel[];
}

export type DeepSeekConfigResult =
  | { ok: true; config: DeepSeekConfig }
  | { ok: false; reason: "not_configured" | "invalid_config"; detail: string };

const ALLOWED_HOST = "api.deepseek.com";
const REASONING: readonly DeepSeekReasoning[] = ["off", "low", "medium", "high"];
const STRICT_INT = /^[0-9]+$/u;
const MAX_RESPONSE_BYTES = 512 * 1024;

function parseStrictInteger(value: string | undefined, fallback: number, min: number, max: number): number | null {
  if (value === undefined) return fallback;
  const trimmed = value.trim();
  if (trimmed === "") return fallback;
  if (!STRICT_INT.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function normalizeBaseUrl(value: string | undefined): string | null {
  if (value !== undefined && value.trim() === "") return null;
  const raw = value?.trim() || `https://${ALLOWED_HOST}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname !== ALLOWED_HOST) return null;
  if (url.port !== "") return null;
  if (/^https:\/\/[^/?#]*:\d+/iu.test(raw)) return null;
  if (url.username || url.password) return null;
  if (url.search || url.hash) return null;
  const path = url.pathname.replace(/\/+$/u, "");
  if (path !== "") return null;
  return `https://${ALLOWED_HOST}`;
}

export function loadDeepSeekConfig(env: Env = process.env): DeepSeekConfigResult {
  const apiKey = env.DEEPSEEK_API_KEY?.trim() ?? "";
  if (apiKey === "") {
    return { ok: false, reason: "not_configured", detail: "DEEPSEEK_API_KEY no está configurada." };
  }
  if (apiKey.length < 20 || /\s/u.test(apiKey) || /[\u0000-\u001f\u007f]/u.test(apiKey)) {
    return { ok: false, reason: "invalid_config", detail: "DEEPSEEK_API_KEY es inválida o demasiado corta." };
  }

  const baseUrl = normalizeBaseUrl(env.DEEPSEEK_BASE_URL);
  if (!baseUrl) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "DEEPSEEK_BASE_URL debe ser https://api.deepseek.com sin ruta, puerto, credenciales ni parámetros.",
    };
  }

  const modelValue = (env.DEEPSEEK_MODEL?.trim().toLowerCase() || "deepseek-flash") as DeepSeekModel;
  if (!DEEPSEEK_ALLOWED_MODELS.includes(modelValue)) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: `DEEPSEEK_MODEL debe ser uno de: ${DEEPSEEK_ALLOWED_MODELS.join(", ")}.`,
    };
  }

  const timeoutMs = parseStrictInteger(env.DEEPSEEK_TIMEOUT_MS, 30_000, 1_000, 120_000);
  if (timeoutMs === null) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "DEEPSEEK_TIMEOUT_MS debe ser un entero decimal entre 1000 y 120000.",
    };
  }

  const maxTokens = parseStrictInteger(env.DEEPSEEK_MAX_TOKENS, 1_024, 64, 8_192);
  if (maxTokens === null) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "DEEPSEEK_MAX_TOKENS debe ser un entero decimal entre 64 y 8192.",
    };
  }

  const reasoningValue = (env.DEEPSEEK_REASONING?.trim().toLowerCase() || "off") as DeepSeekReasoning;
  if (!REASONING.includes(reasoningValue)) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: `DEEPSEEK_REASONING debe ser uno de: ${REASONING.join(", ")}.`,
    };
  }

  return {
    ok: true,
    config: {
      apiKey,
      baseUrl,
      model: modelValue,
      timeoutMs,
      maxTokens,
      reasoning: reasoningValue,
      allowedModels: DEEPSEEK_ALLOWED_MODELS,
    },
  };
}

export function isDeepSeekModel(value: unknown, allowed: readonly DeepSeekModel[] = DEEPSEEK_ALLOWED_MODELS): value is DeepSeekModel {
  return typeof value === "string" && allowed.includes(value.trim().toLowerCase() as DeepSeekModel);
}

export interface DeepSeekMessage {
  role: "system" | "user";
  content: string;
}

export interface DeepSeekCallInput {
  model: DeepSeekModel;
  messages: DeepSeekMessage[];
  maxTokens: number;
  reasoning: DeepSeekReasoning;
  temperature?: number;
  signal?: AbortSignal;
}

export interface DeepSeekCallResult {
  ok: boolean;
  content?: string;
  reasoningContent?: string;
  usage?: ModelUsage;
  status?: number;
  code?: "MODEL_TIMEOUT" | "MODEL_AUTH_FAILED" | "MODEL_RATE_LIMITED" | "MODEL_UPSTREAM_ERROR" | "MODEL_INVALID_RESPONSE";
  detail?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseUsage(value: unknown): ModelUsage {
  const usage = isRecord(value) ? value : {};
  const nonNegInt = (item: unknown) =>
    typeof item === "number" && Number.isFinite(item) && item >= 0 ? Math.trunc(item) : 0;
  const prompt = nonNegInt(usage.prompt_tokens);
  const completion = nonNegInt(usage.completion_tokens);
  const reportedTotal = nonNegInt(usage.total_tokens);
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: reportedTotal >= prompt + completion ? reportedTotal : prompt + completion,
  };
}

function mapHttpStatusToErrorCode(status: number): DeepSeekCallResult["code"] {
  if (status === 401 || status === 403) return "MODEL_AUTH_FAILED";
  if (status === 429) return "MODEL_RATE_LIMITED";
  return "MODEL_UPSTREAM_ERROR";
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string | null> {
  const declared = response.headers.get("content-length");
  if (declared && /^\d+$/u.test(declared) && Number(declared) > maxBytes) return null;
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* ignore */ }
        return null;
      }
      chunks.push(value);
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
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export interface DeepSeekCallOptions {
  config: DeepSeekConfig;
  fetchImpl?: typeof fetch;
}

export async function callDeepSeek(
  input: DeepSeekCallInput,
  options: DeepSeekCallOptions,
): Promise<DeepSeekCallResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const externalSignal = input.signal;
  let timedOut = false;

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timed out", "AbortError"));
  }, options.config.timeoutMs);

  const payload: Record<string, unknown> = {
    model: input.model,
    messages: input.messages,
    stream: false,
    max_tokens: input.maxTokens,
    temperature: input.temperature ?? 0.2,
  };
  if (input.reasoning !== "off") {
    payload.thinking = { type: "enabled" };
    payload.reasoning_effort = input.reasoning;
  }

  try {
    const response = await fetchImpl(`${options.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: `Bearer ${options.config.apiKey}`,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });

    if (!response.ok) {
      try { await response.body?.cancel(); } catch { /* ignore */ }
      return {
        ok: false,
        status: response.status,
        code: mapHttpStatusToErrorCode(response.status),
        detail: `El proveedor respondió HTTP ${response.status}.`,
      };
    }

    const raw = await readBoundedText(response, MAX_RESPONSE_BYTES);
    if (raw === null) {
      return { ok: false, status: 502, code: "MODEL_INVALID_RESPONSE", detail: "La respuesta excede el límite o no es UTF-8 válido." };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return {
        ok: false,
        status: 502,
        code: "MODEL_INVALID_RESPONSE",
        detail: "La respuesta del proveedor no es JSON válido.",
      };
    }

    if (!isRecord(parsed) || !Array.isArray(parsed.choices) || parsed.choices.length === 0) {
      return { ok: false, status: 502, code: "MODEL_INVALID_RESPONSE", detail: "La respuesta no contiene elecciones." };
    }
    const choice = parsed.choices[0];
    if (!isRecord(choice) || !isRecord(choice.message) || typeof choice.message.content !== "string") {
      return { ok: false, status: 502, code: "MODEL_INVALID_RESPONSE", detail: "La respuesta no contiene contenido textual." };
    }
    const content = choice.message.content.trim();
    if (content === "") {
      return { ok: false, status: 502, code: "MODEL_INVALID_RESPONSE", detail: "La respuesta contiene contenido vacío." };
    }
    const reasoningContent =
      typeof choice.message.reasoning_content === "string" && choice.message.reasoning_content.trim().length > 0
        ? choice.message.reasoning_content.trim()
        : undefined;

    return {
      ok: true,
      content,
      ...(reasoningContent ? { reasoningContent } : {}),
      usage: parseUsage(parsed.usage),
      status: response.status,
    };
  } catch {
    if (timedOut) {
      return { ok: false, status: 504, code: "MODEL_TIMEOUT", detail: "El proveedor no respondió dentro del tiempo límite." };
    }
    if (externalSignal?.aborted) {
      return { ok: false, status: 499, code: "MODEL_UPSTREAM_ERROR", detail: "La petición al proveedor fue cancelada antes de completarse." };
    }
    return { ok: false, status: 502, code: "MODEL_UPSTREAM_ERROR", detail: "No se pudo contactar al proveedor." };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

interface ProviderRequestError extends Error {
  statusCode: number;
  code: NonNullable<DeepSeekCallResult["code"]>;
}

function providerRequestError(result: DeepSeekCallResult): ProviderRequestError {
  const code = result.code ?? "MODEL_UPSTREAM_ERROR";
  const statusCode =
    code === "MODEL_AUTH_FAILED" ? 401
      : code === "MODEL_RATE_LIMITED" ? 429
        : code === "MODEL_TIMEOUT" ? 504
          : code === "MODEL_INVALID_RESPONSE" ? 502
            : result.status === 499 ? 499 : 502;
  const error = new Error(result.detail ?? code) as ProviderRequestError;
  error.name = "DeepSeekProviderError";
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

/** Generador compatible con `chatWithModel`; el modelo siempre sale del servidor. */
export function createDeepSeekGenerator(config: DeepSeekConfig, fetchImpl?: typeof fetch): ModelGenerator {
  return async (request: ModelGenerationRequest): Promise<ModelGenerationResponse> => {
    const result = await callDeepSeek(
      {
        model: config.model,
        messages: request.messages,
        maxTokens: request.maxOutputTokens,
        reasoning: config.reasoning,
        signal: request.signal,
      },
      { config, fetchImpl },
    );
    if (!result.ok || typeof result.content !== "string") throw providerRequestError(result);
    const usage = result.usage ?? { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    return {
      text: result.content,
      ...(result.reasoningContent ? { reasoningText: result.reasoningContent } : {}),
      usage: {
        inputTokens: usage.prompt_tokens,
        outputTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens,
      },
    };
  };
}

export interface ChatDeepSeekOptions {
  config: DeepSeekConfig;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

/** Chat gobernado con DeepSeek; misma superficie de entrada/salida que el gateway. */
export async function chatWithDeepSeek(
  input: ModelChatInput,
  options: ChatDeepSeekOptions,
): Promise<ModelChatResult> {
  const modelConfig: ModelConfig = {
    model: options.config.model,
    maxOutputTokens: options.config.maxTokens,
    timeoutMs: options.config.timeoutMs,
    reasoning: options.config.reasoning,
  };
  return chatWithModel(input, {
    config: modelConfig,
    generate: createDeepSeekGenerator(options.config, options.fetchImpl),
    now: options.now,
    provider: "deepseek",
    allowedModels: options.config.allowedModels,
  });
}
