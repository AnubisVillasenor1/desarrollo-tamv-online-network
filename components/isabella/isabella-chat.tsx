"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { usePathname } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";

import { ListenButton } from "@/components/shared/listen-button";
import type { Locale } from "@/lib/i18n";
import type { IsabellaAnswer } from "@/lib/isabella/answer";
import { scanForSecrets } from "@/lib/skills/output-gate";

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
            {turn.error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{turn.error}</p>}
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
        {pending && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> {english ? "Searching sources…" : "Buscando en las fuentes…"}</p>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-border p-4 md:p-5">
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

const conversationalStarters = {
  es: [
    "Quiero entender TAMV desde cero; guíame según lo que ya sé.",
    "Tengo una idea de investigación y no sé por dónde empezar.",
    "Explícame un tema del sitio con una analogía y luego con más detalle.",
    "Ayúdame a encontrar fuentes públicas sobre un tema.",
  ],
  en: [
    "I want to understand TAMV from the beginning; guide me from what I know.",
    "I have a research idea and don’t know where to start.",
    "Explain a topic from the site with an analogy, then add more detail.",
    "Help me find public sources about a topic.",
  ],
} as const;

export function IsabellaConversationalChat({ locale }: { locale: Locale }) {
  const english = locale === "en";
  const pathname = usePathname();
  const [input, setInput] = useState("");
  const [inputWarning, setInputWarning] = useState<string | null>(null);
  const [fallbackReply, setFallbackReply] = useState<{ question: string; reply: Reply } | null>(null);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackUnavailable, setFallbackUnavailable] = useState(false);
  const pendingFallback = useRef<{ question: string; previousQuestion?: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  async function loadLocalFallback() {
    const pending = pendingFallback.current;
    if (!pending || pending.question.length > 500) {
      setFallbackUnavailable(true);
      return;
    }

    setFallbackLoading(true);
    try {
      const response = await fetch("/api/isabella/ask", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          question: pending.question,
          ...(pending.previousQuestion ? { previous_question: pending.previousQuestion.slice(0, 500) } : {}),
        }),
      });
      const payload = await response.json().catch(() => null) as { success?: unknown; data?: unknown } | null;
      if (!response.ok || payload?.success !== true || !isReply(payload.data)) {
        throw new Error("local_fallback_unavailable");
      }
      setFallbackReply({ question: pending.question, reply: payload.data });
    } catch {
      setFallbackUnavailable(true);
    } finally {
      setFallbackLoading(false);
    }
  }

  const { messages, sendMessage, status, error, stop } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/assistant",
      headers: { "x-tamv-current-route": pathname },
    }),
    onError: () => { void loadLocalFallback() },
  });
  const isBusy = status === "submitted" || status === "streaming" || fallbackLoading;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, status, fallbackReply, fallbackLoading]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    const conversationText = messages
      .flatMap((message) => message.parts.map((part) => part.type === "text" ? part.text : ""))
      .concat(trimmed)
      .join("\n");
    if (!scanForSecrets(conversationText).clean) {
      setInputWarning(english
        ? "This conversation contains a recognizable credential. Remove it before sending."
        : "Esta conversación contiene una credencial reconocible. Elimínala antes de enviar.");
      return;
    }
    setInputWarning(null);
    const previousMessage = [...messages].reverse().find((message) => message.role === "user");
    const previousQuestion = previousMessage?.parts
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join(" ")
      .trim();
    pendingFallback.current = { question: trimmed, ...(previousQuestion ? { previousQuestion } : {}) };
    setFallbackReply(null);
    setFallbackUnavailable(false);
    sendMessage({ text: trimmed });
    setInput("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(input);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  const suggestions = conversationalStarters[locale];
  const chip = "rounded-full border border-border bg-card px-3 py-2 text-left text-xs font-semibold text-foreground transition hover:border-primary disabled:opacity-50";

  return (
    <section aria-labelledby="isabella-conversation-title" className="rounded-2xl border border-border bg-card text-left text-card-foreground shadow-sm">
      <header className="border-b border-border p-4 md:p-5">
        <h2 id="isabella-conversation-title" className="font-semibold text-foreground" style={{ fontSize: "1.25rem", lineHeight: 1.3, margin: 0 }}>
          {english ? "Talk with Isabella" : "Conversa con Isabella"}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {english
            ? "An open conversation, not a fixed FAQ. Ask follow-ups, explore an idea, or ask for a guided next step. Isabella can consult public TAMV records and the HCU map; she cannot make changes or perform external actions."
            : "Una conversación abierta, no un FAQ cerrado. Haz repreguntas, explora una idea o pide que te guíe con el siguiente paso. Isabella consulta registros públicos de TAMV y el mapa HCU; no puede modificar datos ni ejecutar acciones externas."}
        </p>
        <aside
          aria-label={english ? "Privacy and processing notice" : "Aviso de privacidad y procesamiento"}
          className="mt-3 rounded-lg border border-border bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-700"
        >
          {english
            ? "This conversation is processed by an external model through Vercel AI Gateway. Do not share passwords, tokens, sensitive personal data, or confidential information. The application does not create persistent memory from this chat; external processing is subject to the provider’s policies. TAMV tools produce analyses or drafts; they do not grant authority or execute external actions."
            : "Esta conversación se procesa con un modelo externo mediante Vercel AI Gateway. No compartas contraseñas, tokens, datos personales sensibles ni información confidencial. La aplicación no crea memoria persistente de este chat; el procesamiento externo se rige por las políticas del proveedor. Las herramientas TAMV producen análisis o borradores: no conceden autoridad ni ejecutan acciones externas."}
          {" "}
          <a href="/privacidad" className="font-semibold underline underline-offset-2">
            {english ? "Privacy notice" : "Aviso de privacidad"}
          </a>
        </aside>
      </header>

      <div className="max-h-[36rem] min-h-72 space-y-4 overflow-y-auto p-4 md:p-5" role="log" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 && (
          <div className="space-y-4">
            <p className="max-w-3xl text-sm leading-relaxed text-foreground">
              {english
                ? "Hi, I’m Isabella. Tell me what you’re trying to understand or do. I can adapt the explanation, look up public project material when relevant, and help you work through a question step by step."
                : "Hola, soy Isabella. Cuéntame qué quieres entender o resolver. Puedo adaptar la explicación, consultar materiales públicos del proyecto cuando ayude y acompañarte paso a paso."}
            </p>
            <div className="flex flex-wrap gap-2" aria-label={english ? "Example prompts" : "Ejemplos para iniciar"}>
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" className={chip} disabled={isBusy} onClick={() => send(suggestion)}>{suggestion}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <article key={message.id} className={`max-w-[92%] space-y-1 ${message.role === "user" ? "ml-auto text-right" : "mr-auto"}`}>
            <p className="text-xs font-semibold text-muted-foreground">{message.role === "user" ? (english ? "You" : "Tú") : "Isabella"}</p>
            <div className={`rounded-2xl px-4 py-3 text-left text-sm leading-6 ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-muted text-foreground"}`}>
              {message.parts.map((part, index) => part.type === "text" ? <p key={`${message.id}-${index}`} className="whitespace-pre-wrap break-words">{part.text}</p> : null)}
            </div>
          </article>
        ))}
        {inputWarning && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{inputWarning}</p>}
        {fallbackReply && (
          <article className="mr-auto max-w-[95%] space-y-3 rounded-2xl border border-border bg-muted p-4" aria-label={english ? "Local source-based answer" : "Respuesta local basada en fuentes"}>
            <p className="text-xs font-semibold text-muted-foreground">{english ? "Local source-based answer" : "Respuesta local basada en fuentes"}</p>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{fallbackReply.reply.answer}</p>
            {fallbackReply.reply.sources.length > 0 && (
              <ol className="space-y-1 text-xs text-muted-foreground">
                {fallbackReply.reply.sources.map((source) => (
                  <li key={source.ref}>
                    [{source.ref}] <a className="break-all underline underline-offset-2" href={`${REPOSITORY}${source.path}`} target="_blank" rel="noopener noreferrer">{source.path}</a>
                    {source.section ? ` — ${source.section}` : ""}
                  </li>
                ))}
              </ol>
            )}
          </article>
        )}
        {isBusy && <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle className="animate-spin" size={16} aria-hidden="true" />{fallbackLoading ? (english ? "Checking the local source corpus…" : "Consultando el corpus local de fuentes…") : (english ? "Thinking and checking relevant sources…" : "Pensando y consultando fuentes pertinentes…")}</p>}
        {fallbackUnavailable && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{english ? "The conversation and local source-based answer are unavailable right now. Please try again later." : "La conversación y el respaldo local con fuentes no están disponibles ahora. Inténtalo más tarde."}</p>}
        {error && !fallbackReply && !fallbackLoading && !fallbackUnavailable && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{english ? "I couldn’t answer just now. Please try again in a moment." : "No pude responder en este momento. Inténtalo de nuevo en un momento."}</p>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-border p-4 md:p-5">
        <label htmlFor="isabella-conversation-input" className="sr-only">{english ? "Your message to Isabella" : "Tu mensaje para Isabella"}</label>
        <textarea
          id="isabella-conversation-input"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setInputWarning(null);
          }}
          onKeyDown={onKeyDown}
          rows={3}
          maxLength={6000}
          placeholder={english ? "Ask freely, or continue a previous thought…" : "Pregunta con libertad o continúa una idea anterior…"}
          className="min-w-0 flex-1 resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm leading-relaxed text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
        />
        {isBusy ? (
          <button type="button" aria-label={english ? "Stop response" : "Detener respuesta"} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-3 text-sm font-medium text-foreground hover:bg-muted" onClick={() => stop()}>
            {english ? "Stop" : "Detener"}
          </button>
        ) : (
          <button type="submit" disabled={!input.trim()} aria-label={english ? "Send message" : "Enviar mensaje"} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary p-3 text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <Send size={18} aria-hidden="true" />
          </button>
        )}
      </form>
      <p className="px-4 pb-4 text-xs leading-relaxed text-muted-foreground md:px-5">
        {english ? "This conversation is temporary and is not saved to your account. Don’t share sensitive personal information." : "Esta conversación es temporal y no se guarda en tu cuenta. No compartas información personal sensible."}
      </p>
    </section>
  );
}
