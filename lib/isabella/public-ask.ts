import { isSupportedLanguage, type SupportedLanguage } from "./languages.ts";

export {
  SUPPORTED_LANGUAGES,
  SUPPORTED_LANGUAGE_LABELS,
  isSupportedLanguage,
} from "./languages.ts";
export type { SupportedLanguage } from "./languages.ts";

/** Límites del contrato de consulta pública (mismos que la integración de origen). */
export const PUBLIC_ASK_MAX_QUESTION_LENGTH = 600;
export const PUBLIC_ASK_MAX_BODY_BYTES = 8_192;
export const PUBLIC_ASK_DEFAULT_LANGUAGE: SupportedLanguage = "es";
export const PUBLIC_ASK_PURPOSE = "public_ask";
export const PUBLIC_ASK_RATE_LIMIT = {
  scope: "public-ask",
  limit: 10,
  windowMs: 60_000,
} as const;

export type PublicAskValidationResult =
  | { ok: true; question: string; language: SupportedLanguage }
  | { ok: false; message: string; status: 400 | 413 };

/**
 * Valida el cuerpo JSON ya leído y acotado por `readJsonBody`.
 * No interpreta propiedades adicionales: sólo `question` y `language` se usan.
 */
export function validatePublicAskPayload(payload: unknown): PublicAskValidationResult {
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload) ||
    !("question" in payload) ||
    typeof payload.question !== "string"
  ) {
    return { ok: false, message: "Envía una propiedad question de tipo texto.", status: 400 };
  }

  const question = payload.question.trim();
  if (!question) {
    return { ok: false, message: "La pregunta no puede estar vacía.", status: 400 };
  }
  if (question.length > PUBLIC_ASK_MAX_QUESTION_LENGTH) {
    return {
      ok: false,
      message: `La pregunta supera el máximo de ${PUBLIC_ASK_MAX_QUESTION_LENGTH} caracteres.`,
      status: 413,
    };
  }

  const requestedLanguage: unknown =
    "language" in payload ? payload.language : PUBLIC_ASK_DEFAULT_LANGUAGE;
  if (!isSupportedLanguage(requestedLanguage)) {
    return { ok: false, message: "El idioma seleccionado no está admitido.", status: 400 };
  }

  return { ok: true, question, language: requestedLanguage };
}
