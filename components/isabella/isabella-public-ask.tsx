"use client";

import { useRef, useState, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";

import type { Locale } from "@/lib/i18n";
import {
  PUBLIC_ASK_MAX_QUESTION_LENGTH,
  SUPPORTED_LANGUAGES,
  SUPPORTED_LANGUAGE_LABELS,
  type SupportedLanguage,
} from "@/lib/isabella/public-ask";
import { scanForSecrets } from "@/lib/skills/output-gate";

const chip = "rounded-full border border-slate-300 bg-white px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:border-sky-500 hover:text-sky-800 disabled:opacity-50";

export function IsabellaPublicAsk({ locale }: { locale: Locale }) {
  const english = locale === "en";
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState<SupportedLanguage>(english ? "en" : "es");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  async function ask() {
    const normalized = question.trim();
    if (!normalized || pending) return;
    if (normalized.length > PUBLIC_ASK_MAX_QUESTION_LENGTH) {
      setError(english
        ? `The question cannot exceed ${PUBLIC_ASK_MAX_QUESTION_LENGTH} characters.`
        : `La pregunta no puede superar ${PUBLIC_ASK_MAX_QUESTION_LENGTH} caracteres.`);
      return;
    }
    if (!scanForSecrets(normalized).clean) {
      setError(english
        ? "Remove recognizable credentials before sending a public question."
        : "Elimina credenciales reconocibles antes de enviar una consulta pública.");
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setPending(true);
    setAnswer("");
    setError("");
    try {
      const response = await fetch("/api/public/ask", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "text/plain" },
        body: JSON.stringify({ question: normalized, language }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const raw = (await response.text()).trim();
        let detail = "";
        try {
          const payload: unknown = JSON.parse(raw);
          if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
            detail = payload.error;
          }
        } catch {
          // Non-JSON error bodies are never rendered verbatim.
        }
        if (response.status === 429) {
          setError(english ? "Too many questions. Try again in a minute." : "Demasiadas preguntas. Inténtalo de nuevo en un minuto.");
        } else {
          setError(detail || (english ? "Isabella could not answer right now. Try again." : "Isabella no pudo responder en este momento. Inténtalo de nuevo."));
        }
        return;
      }
      const text = (await response.text()).trim();
      if (!text) {
        setError(english ? "The answer was empty. Try rephrasing the question." : "La respuesta llegó vacía. Intenta reformular la pregunta.");
        return;
      }
      setAnswer(text);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(english ? "Could not reach Isabella. Check your connection and try again." : "No fue posible conectar con Isabella. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setPending(false);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask();
  }

  return (
    <section aria-labelledby="isabella-public-ask-title" className="rounded-2xl border border-slate-200 bg-white text-left shadow-sm">
      <header className="border-b border-slate-200 p-4 md:p-5">
        <h2 id="isabella-public-ask-title" className="font-semibold text-slate-950" style={{ fontSize: "1.25rem", lineHeight: 1.3, margin: 0 }}>
          {english ? "Public question in 12 languages" : "Consulta pública en 12 idiomas"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {english
            ? "Single-turn question to Isabella through the governed external model gateway (Vercel AI Gateway). No account, no conversation history stored. Do not include passwords, tokens or sensitive personal data."
            : "Consulta de un solo turno a Isabella mediante la pasarela gobernada de modelo externo (Vercel AI Gateway). Sin cuenta y sin guardar la conversación. No incluyas contraseñas, tokens ni datos personales sensibles."}
        </p>
      </header>

      <form onSubmit={submit} className="space-y-3 p-4 md:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="isabella-public-ask-question" className="mb-1 block text-xs font-semibold text-slate-700">
              {english ? "Question" : "Pregunta"}
            </label>
            <textarea
              id="isabella-public-ask-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value.slice(0, PUBLIC_ASK_MAX_QUESTION_LENGTH))}
              maxLength={PUBLIC_ASK_MAX_QUESTION_LENGTH}
              rows={2}
              disabled={pending}
              placeholder={english
                ? "Ask about TAMV, its limits or its documentation."
                : "Pregunta sobre TAMV, sus límites o su documentación."}
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
              aria-describedby="isabella-public-ask-help"
            />
          </div>
          <div>
            <label htmlFor="isabella-public-ask-language" className="mb-1 block text-xs font-semibold text-slate-700">
              {english ? "Answer language" : "Idioma de respuesta"}
            </label>
            <select
              id="isabella-public-ask-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as SupportedLanguage)}
              disabled={pending}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code}>{SUPPORTED_LANGUAGE_LABELS[code]}</option>
              ))}
            </select>
          </div>
        </div>
        <p id="isabella-public-ask-help" className="text-xs text-slate-500">
          {english
            ? `Maximum ${PUBLIC_ASK_MAX_QUESTION_LENGTH} characters. The answer is not stored and is not a certification or production claim.`
            : `Máximo ${PUBLIC_ASK_MAX_QUESTION_LENGTH} caracteres. La respuesta no se guarda y no es una certificación ni una afirmación de producción.`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={pending || !question.trim()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
            {pending ? (english ? "Asking" : "Consultando") : (english ? "Ask" : "Consultar")}
          </button>
          {pending && (
            <button type="button" className={chip} onClick={() => controllerRef.current?.abort()}>
              {english ? "Stop" : "Detener"}
            </button>
          )}
        </div>
      </form>

      <div aria-live="polite" aria-busy={pending} className="border-t border-slate-200 p-4 md:p-5">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!error && !answer && (
          <p className="text-sm text-slate-500">
            {english ? "Ask a single question to receive a plain-text answer in the selected language." : "Formula una sola pregunta para recibir una respuesta en texto plano en el idioma seleccionado."}
          </p>
        )}
        {answer && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{answer}</p>}
      </div>
    </section>
  );
}
