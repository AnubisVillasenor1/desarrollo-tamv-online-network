/**
 * Idiomas admitidos por la consulta pública de Isabella y etiquetas nativas.
 * La lista es una allowlist: no se acepta texto libre como idioma de respuesta.
 */
export const SUPPORTED_LANGUAGES = [
  "es",
  "en",
  "pt",
  "fr",
  "de",
  "it",
  "zh-CN",
  "ja",
  "ko",
  "hi",
  "ar",
  "ru",
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const SUPPORTED_LANGUAGE_LABELS: Readonly<Record<SupportedLanguage, string>> = {
  es: "Español",
  en: "English",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  "zh-CN": "简体中文",
  ja: "日本語",
  ko: "한국어",
  hi: "हिन्दी",
  ar: "العربية",
  ru: "Русский",
};

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}
