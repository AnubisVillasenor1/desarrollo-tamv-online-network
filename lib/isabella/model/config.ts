import type { ModelConfig, ModelConfigResult, ModelReasoning } from "./types.ts";

type Env = Readonly<Record<string, string | undefined>>;

export const DEFAULT_ISABELLA_MODEL = "openai/gpt-5.4-mini";
const REASONING_LEVELS: readonly ModelReasoning[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
const MODEL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}\/[a-z0-9][a-z0-9._:-]{0,127}$/iu;
const STRICT_INTEGER = /^[0-9]+$/u;

export function isGatewayModelId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && MODEL_ID_PATTERN.test(value);
}

export function resolveIsabellaModelId(env: Env = process.env): string {
  const model = env.TAMV_ISABELLA_MODEL?.trim() || DEFAULT_ISABELLA_MODEL;
  if (!isGatewayModelId(model) || /[\u0000-\u0020\u007f]/u.test(model)) {
    throw new Error("TAMV_ISABELLA_MODEL must be a valid provider/model ID supported by Vercel AI Gateway.");
  }
  return model;
}

function parseInteger(value: string | undefined, fallback: number, minimum: number, maximum: number): number | null {
  if (value === undefined || value.trim() === "") return fallback;
  const normalized = value.trim();
  if (!STRICT_INTEGER.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

export function loadModelConfig(env: Env): ModelConfigResult {
  let model: string;
  try {
    model = resolveIsabellaModelId(env);
  } catch {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "TAMV_ISABELLA_MODEL debe ser un identificador provider/model válido de Vercel AI Gateway.",
    };
  }

  const maxOutputTokens = parseInteger(env.TAMV_ISABELLA_MAX_OUTPUT_TOKENS, 1_024, 64, 8_192);
  if (maxOutputTokens === null) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "TAMV_ISABELLA_MAX_OUTPUT_TOKENS debe ser un entero decimal entre 64 y 8192.",
    };
  }

  const timeoutMs = parseInteger(env.TAMV_ISABELLA_TIMEOUT_MS, 30_000, 1_000, 120_000);
  if (timeoutMs === null) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: "TAMV_ISABELLA_TIMEOUT_MS debe ser un entero decimal entre 1000 y 120000.",
    };
  }

  const reasoningValue = (env.TAMV_ISABELLA_REASONING?.trim().toLowerCase() || "off") as ModelReasoning;
  if (!REASONING_LEVELS.includes(reasoningValue)) {
    return {
      ok: false,
      reason: "invalid_config",
      detail: `TAMV_ISABELLA_REASONING debe ser uno de: ${REASONING_LEVELS.join(", ")}.`,
    };
  }

  const config: ModelConfig = { model, maxOutputTokens, timeoutMs, reasoning: reasoningValue };
  return { ok: true, config };
}
