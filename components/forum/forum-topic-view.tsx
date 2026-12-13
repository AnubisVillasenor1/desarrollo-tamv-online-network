"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { AttachmentList, AttachmentPicker, type PendingFile, type PublicAttachment } from "@/components/forum/forum-attachments";
import { ReportButton } from "@/components/forum/forum-report-button";
import { ForumShareButton } from "@/components/forum/forum-share-button";
import { EditPost, forumRequest, TopicTools, type CommunityTopic } from "@/components/forum/forum-topic-tools";

type Topic = CommunityTopic & {
  id: string;
  title: string;
  body: string;
  category: "general" | "research" | "projects" | "community";
  status: "open" | "locked";
  createdAt: string;
  lastActivityAt: string;
  authorName: string;
  authorProfileId?: string | null;
  replyCount: number;
  likeCount?: number;
  likedByViewer?: boolean;
  attachments?: PublicAttachment[];
};
type Reply = {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorProfileId?: string | null;
  isOwn?: boolean;
  version?: number;
  editedAt?: string | null;
  parentReplyId?: string | null;
  likeCount?: number;
  likedByViewer?: boolean;
  attachments?: PublicAttachment[];
};
type ReactionResponse = { liked?: boolean; likeCount?: number; error?: string };
type TopicResponse = { topic?: Topic; viewer?: { authenticated: boolean; isAuthor: boolean }; error?: string };
type RepliesResponse = { replies?: Reply[]; nextOffset?: number | null; error?: string };

const labels = {
  general: "General",
  research: "Investigación",
  projects: "Proyectos",
  community: "Comunidad",
} as const;

/** Author name, linked to the public member profile only when the author made it public. */
function AuthorName({ name, profileId }: { name: string; profileId?: string | null }) {
  if (!profileId) return <span>{name}</span>;
  return <Link className="underline underline-offset-4" href={`/miembros/${profileId}`}>{name}</Link>;
}

function LikeButton({ liked, count, disabled, onToggle }: { liked: boolean; count: number; disabled: boolean; onToggle: () => void }) {
  return <button className="rounded-full border border-border px-3 py-1 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground" type="button" aria-pressed={liked} disabled={disabled} onClick={onToggle}>
    {liked ? "Te gusta" : "Me gusta"} · {count}
  </button>;
}

function readableDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : date.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

export function ForumTopicView({ topicId }: { topicId: string }) {
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const authenticated = Boolean(session?.user);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isAuthor, setIsAuthor] = useState(false);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [canModerate, setCanModerate] = useState(false);
  const [quoted, setQuoted] = useState<Reply | null>(null);

  useEffect(() => {
    if (!authenticated) return;
    void fetch("/api/forum/me", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ capabilities?: { moderate?: boolean } }> : null)
      .then((payload) => setCanModerate(Boolean(payload?.capabilities?.moderate)))
      .catch(() => undefined);
  }, [authenticated]);

  const reloadTopic = useCallback(async () => {
    const response = await fetch(`/api/forum/topics/${topicId}`, { cache: "no-store" });
    const payload = await response.json() as TopicResponse;
    if (response.ok && payload.topic) setTopic(payload.topic);
  }, [topicId]);

  async function acceptAnswer(replyId: string | null) {
    setError("");
    try {
      await forumRequest(`/api/forum/topics/${topicId}/accept`, "POST", { replyId });
      await reloadTopic();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible marcar la respuesta.");
    }
  }

  const loadReplies = useCallback(async (offset = 0) => {
    setLoadingReplies(true);
    setError("");
    try {
      const response = await fetch(`/api/forum/topics/${topicId}/replies?limit=50&offset=${offset}`, { cache: "no-store" });
      const payload = await response.json() as RepliesResponse;
      if (!response.ok) throw new Error(payload.error ?? "No fue posible cargar las respuestas.");
      const rows = payload.replies ?? [];
      setReplies((current) => offset === 0 ? rows : [...current, ...rows]);
      setNextOffset(payload.nextOffset ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible cargar las respuestas.");
    } finally {
      setLoadingReplies(false);
    }
  }, [topicId]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/forum/topics/${topicId}`, { cache: "no-store" });
        const payload = await response.json() as TopicResponse;
        if (!response.ok || !payload.topic) throw new Error(payload.error ?? "Conversación no encontrada.");
        if (!active) return;
        setTopic(payload.topic);
        setIsAuthor(Boolean(payload.viewer?.isAuthor));
        await loadReplies(0);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "No fue posible cargar la conversación.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [loadReplies, topicId]);

  async function toggleLike(replyId: string | null) {
    if (!authenticated) {
      setError("Inicia sesión para reaccionar en el foro.");
      return;
    }
    setError("");
    try {
      const response = await fetch(`/api/forum/topics/${topicId}/reactions`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replyId ? { replyId } : {}),
      });
      const payload = await response.json() as ReactionResponse;
      if (!response.ok || typeof payload.liked !== "boolean" || typeof payload.likeCount !== "number") {
        throw new Error(payload.error ?? "No fue posible registrar tu reacción.");
      }
      const next = { likedByViewer: payload.liked, likeCount: payload.likeCount };
      if (replyId) setReplies((current) => current.map((item) => item.id === replyId ? { ...item, ...next } : item));
      else setTopic((current) => current ? { ...current, ...next } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible registrar tu reacción.");
    }
  }

  async function removeTopic() {
    if (!topic) return;
    if (!window.confirm("¿Eliminar tu conversación? Dejará de mostrarse en el foro. La acción queda registrada.")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/forum/topics/${topicId}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No fue posible eliminar la conversación.");
      router.push("/foro");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible eliminar la conversación.");
      setBusy(false);
    }
  }

  async function removeReply(reply: Reply) {
    if (!window.confirm("¿Eliminar tu respuesta? Dejará de mostrarse. La acción queda registrada.")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/forum/topics/${topicId}/replies/${reply.id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No fue posible eliminar la respuesta.");
      setReplies((current) => current.filter((item) => item.id !== reply.id));
      setTopic((current) => current ? { ...current, replyCount: Math.max(0, current.replyCount - 1) } : current);
      setNotice("Respuesta eliminada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible eliminar la respuesta.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (body.length < 2) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const attachments = files.map(({ filename, mimeType, dataBase64 }) => ({ filename, mimeType, dataBase64 }));
      const response = await fetch(`/api/forum/topics/${topicId}/replies`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, ...(attachments.length > 0 ? { attachments } : {}), ...(quoted ? { parentReplyId: quoted.id } : {}) }),
      });
      const payload = await response.json() as { reply?: Reply; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Inicia sesión para responder.");
      setDraft("");
      setFiles([]);
      setQuoted(null);
      // A reply with files is reloaded so the stored attachments get their download ids.
      if (attachments.length > 0) await loadReplies(0);
      else if (payload.reply) setReplies((current) => [...current, payload.reply!]);
      setTopic((current) => current ? { ...current, replyCount: current.replyCount + 1, lastActivityAt: new Date().toISOString() } : current);
      setNotice("Respuesta publicada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible publicar la respuesta.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="mx-auto w-full max-w-4xl px-5 py-12 text-sm text-muted-foreground sm:px-8">Cargando conversación…</p>;

  if (!topic) return <div className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8">
    <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">{error || "Conversación no encontrada."}</p>
    <Link className="mt-4 inline-flex rounded-full border border-border px-4 py-2 text-sm" href="/foro">Volver al foro</Link>
  </div>;

  return <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8">
    <nav className="text-sm text-muted-foreground" aria-label="Ruta de navegación"><Link className="underline underline-offset-4" href="/foro">Foro comunitario</Link> · <span>{labels[topic.category]}</span> · <Link className="underline underline-offset-4" href="/foro/reglas">Reglas del foro</Link></nav>
    <header className="mt-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-border px-3 py-1 text-xs">{labels[topic.category]}</span>
        <span className="text-xs text-muted-foreground">{topic.status === "open" ? "Abierta" : "Cerrada"}</span>
      </div>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{topic.title}</h1>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{topic.body}</p>
      <p className="mt-4 text-xs text-muted-foreground">Por <AuthorName name={topic.authorName} profileId={topic.authorProfileId} /> · {readableDate(topic.createdAt)} · {topic.replyCount} {topic.replyCount === 1 ? "respuesta" : "respuestas"}</p>
      <AttachmentList attachments={topic.attachments} />
      <div className="mt-4 flex flex-wrap gap-2">
        <LikeButton liked={Boolean(topic.likedByViewer)} count={topic.likeCount ?? 0} disabled={busy} onToggle={() => void toggleLike(null)} />
        <ForumShareButton topicId={topic.id} title={topic.title} />
        {isAuthor && <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" disabled={busy} onClick={() => void removeTopic()}>Eliminar mi conversación</button>}
        {authenticated && !isAuthor && <ReportButton targetType="topic" targetId={topic.id} />}
        {isAuthor && topic.status === "open" && <EditPost url={`/api/forum/topics/${topicId}`} initialTitle={topic.title} initialBody={topic.body} onSaved={() => void reloadTopic()} />}
      </div>
      <TopicTools topic={topic} authenticated={authenticated} canModerate={canModerate} onChanged={() => void reloadTopic()} onError={setError} />
    </header>

    {error && <p className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
    {notice && <p className="mt-5 rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900" role="status">{notice}</p>}

    <section className="mt-8" aria-labelledby="forum-thread-title">
      <h2 id="forum-thread-title" className="text-2xl font-semibold">Respuestas</h2>
      {replies.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">Todavía no hay respuestas.</p> : <ol className="mt-4 grid gap-3">
        {replies.map((reply) => <li id={`respuesta-${reply.id}`} className={`rounded-xl border bg-card p-4 ${topic.acceptedReplyId === reply.id ? "border-primary" : "border-border"}`} key={reply.id}>
          {topic.acceptedReplyId === reply.id && <p className="mb-2 text-xs font-semibold">Respuesta aceptada</p>}
          {reply.parentReplyId && <a className="mb-2 block border-l-2 border-border pl-3 text-xs text-muted-foreground" href={`#respuesta-${reply.parentReplyId}`}>En respuesta a {replies.find((item) => item.id === reply.parentReplyId)?.authorName ?? "un mensaje anterior"}</a>}
          <p className="whitespace-pre-wrap text-sm leading-6">{reply.body}</p>
          <p className="mt-2 text-xs text-muted-foreground"><AuthorName name={reply.authorName} profileId={reply.authorProfileId} /> · {readableDate(reply.createdAt)}{(reply.version ?? 1) > 1 ? ` · editada (versión ${reply.version})` : ""}</p>
          <AttachmentList attachments={reply.attachments} />
          <div className="mt-2 flex flex-wrap gap-2">
            <LikeButton liked={Boolean(reply.likedByViewer)} count={reply.likeCount ?? 0} disabled={busy} onToggle={() => void toggleLike(reply.id)} />
            {reply.isOwn && <button className="rounded-full border border-border px-3 py-1 text-xs" type="button" disabled={busy} onClick={() => void removeReply(reply)}>Eliminar mi respuesta</button>}
            {authenticated && !reply.isOwn && <ReportButton targetType="reply" targetId={reply.id} />}
            {authenticated && topic.status === "open" && <button className="rounded-full border border-border px-3 py-1 text-xs" type="button" onClick={() => { setQuoted(reply); document.getElementById("forum-reply-title")?.scrollIntoView(); }}>Responder a este mensaje</button>}
            {topic.kind === "question" && (isAuthor || canModerate) && <button className="rounded-full border border-border px-3 py-1 text-xs" type="button" onClick={() => void acceptAnswer(topic.acceptedReplyId === reply.id ? null : reply.id)}>{topic.acceptedReplyId === reply.id ? "Quitar aceptación" : "Aceptar respuesta"}</button>}
            {reply.isOwn && topic.status === "open" && <EditPost url={`/api/forum/topics/${topicId}/replies/${reply.id}`} initialBody={reply.body} onSaved={() => void loadReplies(0)} />}
          </div>
        </li>)}
      </ol>}
      {nextOffset !== null && <button className="mt-4 rounded-full border border-border px-5 py-3 text-sm" type="button" disabled={loadingReplies} onClick={() => void loadReplies(nextOffset)}>{loadingReplies ? "Cargando…" : "Cargar más respuestas"}</button>}
    </section>

    <section className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="forum-reply-title">
      <h2 id="forum-reply-title" className="text-xl font-semibold">Responder</h2>
      {!authenticated ? <div className="mt-3">
        <p className="text-sm text-muted-foreground">Inicia sesión para responder a esta conversación.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground" href={`/sign-in?next=${encodeURIComponent(`/foro/${topicId}`)}`}>Iniciar sesión</Link>
          <Link className="rounded-full border border-border px-5 py-3 text-sm font-semibold" href={`/sign-up?next=${encodeURIComponent(`/foro/${topicId}`)}`}>Crear cuenta</Link>
        </div>
      </div> : topic.status !== "open" ? <p className="mt-3 text-sm text-muted-foreground">Esta conversación está cerrada.</p> : <form className="mt-4 grid gap-3" onSubmit={submitReply}>
        {quoted && <p className="text-xs text-muted-foreground">Respondiendo a {quoted.authorName} · <button className="underline" type="button" onClick={() => setQuoted(null)}>quitar</button></p>}
        <label className="grid gap-2 text-sm font-medium">Tu respuesta
          <textarea className="min-h-28 rounded-lg border border-border bg-background px-3 py-2" value={draft} onChange={(event) => setDraft(event.target.value)} minLength={2} maxLength={4000} required />
        </label>
        <AttachmentPicker value={files} onChange={setFiles} disabled={busy} />
        <p className="text-xs text-muted-foreground">{draft.length}/4000 · Máximo veinte respuestas por hora para cuentas nuevas; el límite crece con tu nivel.</p>
        <button className="w-fit rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60" type="submit" disabled={busy}>{busy ? "Guardando…" : "Publicar respuesta"}</button>
      </form>}
    </section>
    <p className="mt-8 text-xs leading-5 text-muted-foreground">La conversación es pública. Evita publicar información privada, datos de terceros sin permiso o credenciales.</p>
  </div>;
}
