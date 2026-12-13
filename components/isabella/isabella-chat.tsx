"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";

import { ListenButton } from "@/components/shared/listen-button";
import type { Locale } from "@/lib/i18n";
import type { IsabellaAnswer } from "@/lib/isabella/answer";

type Reply = IsabellaAnswer & { relatedTopics: Array<{ id: string; title: string }> };
type Turn = { question: string; reply?: Reply; error?: string };

const REPOSITORY = "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/";

function isReply(value: unknown): value is Reply {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.answer === "string" && typeof item.intent === "string"
    && Array.isArray(item.sources) && Array.isArray(item.followUps) && Array.isArray(item.relatedTopics);
}

export function IsabellaChat({ locale }: { locale: Locale }) {
  const english = locale === "en";
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length > 0) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns]);

  async function ask(text: string) {
    const value = text.trim();
    if (value.length < 2 || pending) return;
    const previous = turns.at(-1)?.question;
    setPending(true);
    setQuestion("");
    setTurns((current) => [...current, { question: value }]);
    const finish = (turn: Turn) => setTurns((current) => [...current.slice(0, -1), turn]);
    const unavailable = english ? "Isabella could not answer right now. Try again." : "Isabella no pudo responder en este momento. Inténtalo de nuevo.";
    try {
      const response = await fetch("/api/isabella/ask", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question: value, ...(previous ? { previous_question: previous } : {}) }),
      });
      const payload = (await response.json().catch(() => null)) as { success?: unknown; data?: unknown } | null;
      if (response.status === 429) {
        finish({ question: value, error: english ? "Too many questions. Wait a minute." : "Demasiadas preguntas seguidas. Espera un minuto." });
      } else if (!response.ok || payload?.success !== true || !isReply(payload.data)) {
        finish({ question: value, error: unavailable });
      } else {
        finish({ question: value, reply: payload.data });
      }
    } catch {
      finish({ question: value, error: unavailable });
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void ask(question);
  }

  const starters = ["¿Qué es TAMV?", "Reglas del foro", "¿Qué puedes hacer?"];
  const chip = "rounded-full border border-slate-300 bg-white px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:border-sky-500 hover:text-sky-800 disabled:opacity-50";

  return (
    <section aria-labelledby="isabella-chat-title" className="rounded-2xl border border-slate-200 bg-white text-left shadow-sm">
      <header className="border-b border-slate-200 p-4 md:p-5">
        <h2 id="isabella-chat-title" className="font-semibold text-slate-950" style={{ fontSize: "1.25rem", lineHeight: 1.3, margin: 0 }}>{english ? "Ask Isabella" : "Pregúntale a Isabella"}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {english
            ? "Local answers quoted from TAMV documentation (mostly in Spanish). No generative model, no account, nothing is stored."
            : "Respuestas locales citadas de la documentación de TAMV. Sin modelo generativo, sin cuenta y sin guardar la conversación."}
        </p>
      </header>

      <div className="max-h-[32rem] space-y-4 overflow-y-auto p-4 md:p-5" role="log" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {starters.map((item) => <button key={item} type="button" className={chip} onClick={() => void ask(item)}>{item}</button>)}
          </div>
        )}
        {turns.map((turn, index) => (
          <div key={index} className="space-y-3">
            <p className="ml-auto w-fit max-w-[90%] break-words rounded-2xl bg-sky-50 px-4 py-2 text-sm text-slate-900">{turn.question}</p>
            {turn.error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{turn.error}</p>}
            {turn.reply && (
              <article className="mr-auto max-w-[95%] space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{turn.reply.answer}</p>
                {turn.reply.sources.length > 0 && (
                  <ol className="space-y-1 text-xs text-slate-600">
                    {turn.reply.sources.map((source) => (
                      <li key={source.ref}>
                        [{source.ref}] <a className="break-all underline underline-offset-2" href={`${REPOSITORY}${source.path}`} target="_blank" rel="noopener noreferrer">{source.path}</a>
                        {source.section ? ` — ${source.section}` : ""}
                      </li>
                    ))}
                  </ol>
                )}
                {turn.reply.relatedTopics.length > 0 && (
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold">{english ? "Related forum conversations (community opinions)" : "Conversaciones relacionadas en el foro (opiniones de la comunidad)"}</p>
                    <ul>{turn.reply.relatedTopics.map((topic) => <li key={topic.id}><a className="underline underline-offset-2" href={`/foro/${topic.id}`}>{topic.title}</a></li>)}</ul>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <ListenButton text={turn.reply.answer} label={english ? "Listen" : "Escuchar"} className={chip} />
                  {index === turns.length - 1 && turn.reply.followUps.map((item) => (
                    <button key={item} type="button" className={chip} disabled={pending} onClick={() => void ask(item)}>{item}</button>
                  ))}
                </div>
              </article>
            )}
          </div>
        ))}
        {pending && <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> {english ? "Searching sources…" : "Buscando en las fuentes…"}</p>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-slate-200 p-4 md:p-5">
        <label htmlFor="isabella-question" className="sr-only">{english ? "Your question" : "Tu pregunta"}</label>
        <textarea
          id="isabella-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          maxLength={500}
          placeholder={english ? "Ask about the forum, the community or Isabella…" : "Pregunta sobre el foro, la comunidad o Isabella…"}
          className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
        />
        <button type="submit" disabled={pending || question.trim().length < 2} aria-label={english ? "Send question" : "Enviar pregunta"} className="inline-flex items-center justify-center rounded-xl bg-slate-950 p-3 text-white hover:bg-slate-800 disabled:opacity-50">
          <Send size={18} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
