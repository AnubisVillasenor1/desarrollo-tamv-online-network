"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { Hash, Lock, Send, Trash2 } from "lucide-react";
export interface ChatChannelView {
  id: string;
  slug: string;
  name: string;
  description: string;
  groupId: string | null;
  groupSlug: string | null;
  groupName: string | null;
  visibility: "public" | "private" | null;
  memberCount: number;
  messageCount: number;
}

export interface ChatMessageView {
  id: string;
  channelId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  replyToId: string | null;
  authorName: string;
  isOwn: boolean;
  removed: boolean;
}

const POLL_MS = 10_000;

export function ChatRoom({
  initialChannels,
  authenticated,
  initialChannelId,
  unavailable,
  viewerName,
}: {
  initialChannels: ChatChannelView[];
  authenticated: boolean;
  initialChannelId: string | null;
  unavailable: boolean;
  viewerName: string | null;
}) {
  const [channels] = useState(initialChannels);
  const [activeId, setActiveId] = useState<string | null>(initialChannelId ?? initialChannels[0]?.id ?? null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageView | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const activeChannel = channels.find((channel) => channel.id === activeId) ?? null;

  const loadMessages = useCallback(async (channelId: string, quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const response = await fetch(`/api/community/chats/${channelId}/messages?limit=60`, { cache: "no-store" });
      if (!response.ok) {
        if (!quiet) setError("No se pudo cargar el canal.");
        return;
      }
      const data = (await response.json()) as { messages: ChatMessageView[] };
      setMessages(data.messages ?? []);
      if (!quiet) setError("");
    } catch {
      if (!quiet) setError("No se pudo cargar el canal.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeId) return;
    setMessages([]);
    setReplyTo(null);
    void loadMessages(activeId);
    if (!authenticated) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadMessages(activeId, true);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [activeId, authenticated, loadMessages]);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, activeId]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!activeId) return;
    const body = draft.trim();
    if (body.length === 0) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/community/chats/${activeId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, replyToId: replyTo?.id ?? null }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: ChatMessageView; error?: string };
      if (!response.ok || !data.message) {
        setError(data.error ?? "No se pudo enviar el mensaje.");
        return;
      }
      setMessages((current) => [...current, data.message as ChatMessageView]);
      setDraft("");
      setReplyTo(null);
    } catch {
      setError("No se pudo enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    // Respeta la composición IME (CJK) y el keyCode 229 de Safari: Enter confirma texto, no envía.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    void send();
  }

  async function removeMessage(message: ChatMessageView) {
    if (!activeId) return;
    setError("");
    try {
      const response = await fetch(`/api/community/chats/${activeId}/messages/${message.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "No se pudo retirar el mensaje.");
        return;
      }
      setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, removed: true, body: "[mensaje retirado]" } : item)));
      setNotice("Mensaje retirado.");
    } catch {
      setError("No se pudo retirar el mensaje.");
    }
  }

  if (unavailable) {
    return (
      <div className="detail-note" role="status">
        <strong>Los chats necesitan PostgreSQL configurado.</strong>
        <span>
          No hay base disponible en esta instancia. Al configurar la base y aplicar la migración 0067, esta sala lista canales reales, guarda mensajes y aplica membresía, límites y moderación.
        </span>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="detail-note" role="status">
        <strong>{authenticated ? "Todavía no hay canales." : "No hay canales públicos todavía."}</strong>
        <span>
          {authenticated
            ? "Crea un grupo en /comunidad/grupos para obtener su canal general, o pide a moderación que abra la plaza comunitaria."
            : "Inicia sesión para abrir la plaza comunitaria o crear un grupo."}
        </span>
      </div>
    );
  }

  return (
    <div className="community-chat">
      <aside className="community-chat-channels" aria-label="Canales de chat">
        <h2>Canales</h2>
        <ul>
          {channels.map((channel) => (
            <li key={channel.id}>
              <button
                type="button"
                className={channel.id === activeId ? "is-active" : undefined}
                aria-current={channel.id === activeId ? "true" : undefined}
                onClick={() => setActiveId(channel.id)}
              >
                {channel.groupId && channel.visibility === "private" ? <Lock aria-hidden="true" size={14} /> : <Hash aria-hidden="true" size={14} />}
                <span>
                  {channel.name}
                  <small>
                    {channel.groupName ? `${channel.groupName} · ` : "Plaza · "}
                    {channel.messageCount} mensajes
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="community-chat-main" aria-label={activeChannel ? `Canal ${activeChannel.name}` : "Canal"}>
        {activeChannel ? (
          <>
            <header className="community-chat-head">
              <div>
                <h2>{activeChannel.name}</h2>
                <p>{activeChannel.description || "Canal comunitario."}</p>
              </div>
              <small>
                {activeChannel.groupName ? `Grupo: ${activeChannel.groupName}` : "Plaza abierta"} · {activeChannel.memberCount} miembros
                {activeChannel.visibility === "private" ? " · privado" : ""}
              </small>
            </header>

            <div className="community-chat-messages" ref={listRef} aria-live="polite">
              {loading ? <p>Cargando mensajes…</p> : null}
              {!loading && messages.length === 0 ? <p className="community-chat-empty">Sin mensajes todavía. Abre la conversación.</p> : null}
              {messages.map((message) => (
                <article key={message.id} className={`community-chat-message ${message.isOwn ? "is-own" : ""} ${message.removed ? "is-removed" : ""}`}>
                  <header>
                    <strong>{message.authorName}</strong>
                    <time dateTime={message.createdAt}>
                      {new Date(message.createdAt).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}
                    </time>
                    {message.removed ? <span className="community-chat-removed">retirado</span> : null}
                  </header>
                  {message.replyToId ? <small className="community-chat-reply-ref">Responde a un mensaje anterior</small> : null}
                  <p>{message.body}</p>
                  {!message.removed ? (
                    <footer>
                      {authenticated ? (
                        <button type="button" className="community-chat-link" onClick={() => setReplyTo(message)}>Responder</button>
                      ) : null}
                      {message.isOwn ? (
                        <button type="button" className="community-chat-link" onClick={() => void removeMessage(message)}>
                          <Trash2 aria-hidden="true" size={12} /> Retirar
                        </button>
                      ) : null}
                    </footer>
                  ) : null}
                </article>
              ))}
            </div>

            {authenticated ? (
              <form className="community-chat-compose" onSubmit={send}>
                {replyTo ? (
                  <p className="community-chat-reply-banner">
                    Respondiendo a <strong>{replyTo.authorName}</strong>
                    <button type="button" className="community-chat-link" onClick={() => setReplyTo(null)}>Cancelar</button>
                  </p>
                ) : null}
                <label htmlFor="chat-message" className="sr-only">Escribe un mensaje</label>
                <textarea
                  id="chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onKeyDown}
                  rows={2}
                  maxLength={2000}
                  placeholder={viewerName ? `Escribe como ${viewerName}… (Enter envía, Shift+Enter salta línea)` : "Escribe un mensaje…"}
                  required
                />
                <button type="submit" disabled={sending || draft.trim().length === 0}>
                  <Send aria-hidden="true" size={15} /> {sending ? "Enviando…" : "Enviar"}
                </button>
              </form>
            ) : (
              <p className="community-chat-signin">
                <Link href={`/sign-in?next=${encodeURIComponent("/comunidad/chats")}`}>Inicia sesión</Link> para escribir en el canal. La lectura es pública.
              </p>
            )}

            <p role="status" aria-live="polite" className="community-chat-notice">{notice}</p>
            {error ? <p role="alert" className="community-chat-error">{error}</p> : null}
          </>
        ) : (
          <p>Selecciona un canal.</p>
        )}
      </section>
    </div>
  );
}
