"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FORUM_KINDS, FORUM_LICENSES } from "@/lib/forum/policy";

export type CommunityTopic = {
  id: string; title: string; body: string; status: "open" | "locked"; kind?: string; tags?: string[];
  license?: string | null; externalDoi?: string | null; version?: number; editedAt?: string | null; pinned?: boolean;
  acceptedReplyId?: string | null; eventStartsAt?: string | null; eventUrl?: string | null; attendeeCount?: number;
  attending?: boolean; bookmarked?: boolean; following?: boolean;
  poll?: { id: string; label: string; votes: number; chosen: boolean }[];
};

const button = "rounded-full border border-border px-3 py-1 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-60";

export function kindLabel(kind?: string) {
  return FORUM_KINDS.find((item) => item.id === kind)?.label ?? "Conversación";
}

/** Envía una acción del foro y devuelve el cuerpo; lanza el mensaje del servidor si falla. */
export async function forumRequest<T = Record<string, unknown>>(url: string, method: "POST" | "PATCH", body: unknown): Promise<T> {
  const response = await fetch(url, {
    method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "No fue posible completar la acción.");
  return payload;
}

/** Metadatos, encuesta, evento, guardado, seguimiento, cita, historial y fijado de una conversación. */
export function TopicTools({ topic, authenticated, canModerate, onChanged, onError }: {
  topic: CommunityTopic;
  authenticated: boolean;
  canModerate: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const base = `/api/forum/topics/${topic.id}`;
  const [revisions, setRevisions] = useState<{ version: number; title: string | null; body: string; contentSha256: string; createdAt: string }[] | null>(null);

  async function act(path: string, body: unknown) {
    onError("");
    try {
      await forumRequest(`${base}/${path}`, "POST", body);
      onChanged();
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : "No fue posible completar la acción.");
    }
  }

  async function toggleHistory() {
    if (revisions) return setRevisions(null);
    const response = await fetch(`${base}/revisions`, { cache: "no-store" });
    const payload = await response.json() as { revisions?: NonNullable<typeof revisions>; error?: string };
    if (!response.ok) return onError(payload.error ?? "No fue posible cargar el historial.");
    setRevisions(payload.revisions ?? []);
  }

  function togglePin() {
    const reason = window.prompt("Justificación (10 a 1000 caracteres):");
    if (reason) void act("pin", { pinned: !topic.pinned, reason });
  }

  const license = FORUM_LICENSES.find((item) => item.id === topic.license)?.label;
  const totalVotes = (topic.poll ?? []).reduce((sum, option) => sum + option.votes, 0);

  return <div className="mt-4 grid gap-3 border-t border-border pt-4 text-sm">
    <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
      <span className="rounded-full border border-border px-2 py-0.5">{kindLabel(topic.kind)}</span>
      {topic.pinned && <span className="rounded-full border border-border px-2 py-0.5">Fijada</span>}
      {topic.acceptedReplyId && <span className="rounded-full border border-border px-2 py-0.5">Resuelta</span>}
      {(topic.tags ?? []).map((tag) => <a className="underline underline-offset-4" key={tag} href={`/foro?tag=${encodeURIComponent(tag)}`}>#{tag}</a>)}
      <span>Versión {topic.version ?? 1}{topic.editedAt ? " (editada)" : ""}</span>
      {license && <span>Licencia: {license}</span>}
      {topic.externalDoi && <a className="underline underline-offset-4" href={`https://doi.org/${topic.externalDoi}`} rel="noopener noreferrer">DOI declarado: {topic.externalDoi}</a>}
    </p>

    {topic.kind === "event" && topic.eventStartsAt && <div className="rounded-xl border border-border p-3">
      <p className="font-medium">Evento: {new Date(topic.eventStartsAt).toLocaleString("es-MX", { dateStyle: "full", timeStyle: "short" })}</p>
      {topic.eventUrl && <a className="underline underline-offset-4" href={topic.eventUrl} rel="noopener noreferrer nofollow">Enlace del evento</a>}
      <p className="mt-2 flex flex-wrap items-center gap-2">{topic.attendeeCount ?? 0} asistentes confirmados
        {authenticated && <button className={button} type="button" aria-pressed={Boolean(topic.attending)} onClick={() => void act("participation", { attending: !topic.attending })}>{topic.attending ? "Asistiré" : "Confirmar asistencia"}</button>}
      </p>
    </div>}

    {(topic.poll?.length ?? 0) > 0 && <fieldset className="rounded-xl border border-border p-3">
      <legend className="px-1 font-medium">Encuesta · {totalVotes} votos</legend>
      <div className="grid gap-2">
        {topic.poll!.map((option) => <button className="flex justify-between gap-3 rounded-lg border border-border px-3 py-2 text-left aria-pressed:bg-primary aria-pressed:text-primary-foreground" key={option.id} type="button" aria-pressed={option.chosen} disabled={!authenticated || topic.status !== "open"} onClick={() => void act("participation", { optionId: option.id })}>
          <span>{option.label}</span><span>{option.votes}</span>
        </button>)}
      </div>
    </fieldset>}

    <div className="flex flex-wrap gap-2">
      {authenticated && <button className={button} type="button" aria-pressed={Boolean(topic.following)} onClick={() => void act("subscription", { following: !topic.following })}>{topic.following ? "Siguiendo" : "Seguir"}</button>}
      {authenticated && <button className={button} type="button" aria-pressed={Boolean(topic.bookmarked)} onClick={() => void act("subscription", { bookmarked: !topic.bookmarked })}>{topic.bookmarked ? "Guardada" : "Guardar"}</button>}
      <a className={button} href={`${base}/citation?format=text`} target="_blank" rel="noopener">Citar</a>
      <a className={button} href={`${base}/citation?format=bibtex`} target="_blank" rel="noopener">BibTeX</a>
      <a className={button} href={`${base}/citation?format=csl`} target="_blank" rel="noopener">CSL-JSON</a>
      <button className={button} type="button" aria-expanded={revisions !== null} onClick={() => void toggleHistory()}>Historial</button>
      {canModerate && <button className={button} type="button" onClick={togglePin}>{topic.pinned ? "Desfijar" : "Fijar"}</button>}
    </div>

    {revisions && (revisions.length === 0 ? <p className="text-muted-foreground">Sin cambios desde la publicación original.</p> : <ol className="grid gap-2">
      {revisions.map((revision) => <li className="rounded-lg border border-border p-3" key={revision.version}>
        <p className="font-medium">Versión {revision.version}{revision.title ? ` · ${revision.title}` : ""}</p>
        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{revision.body}</p>
        <p className="mt-1 break-all text-xs text-muted-foreground">SHA-256 {revision.contentSha256}</p>
      </li>)}
    </ol>)}
  </div>;
}

/** Formulario de edición en línea para una conversación (con título) o una respuesta. */
export function EditPost({ url, initialTitle, initialBody, onSaved }: {
  url: string; initialTitle?: string; initialBody: string; onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle ?? "");
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState("");
  useEffect(() => { setTitle(initialTitle ?? ""); setBody(initialBody); }, [initialTitle, initialBody]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await forumRequest(url, "PATCH", initialTitle === undefined ? { body } : { title, body });
      setOpen(false);
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible guardar los cambios.");
    }
  }

  if (!open) return <button className={button} type="button" onClick={() => setOpen(true)}>Editar</button>;
  return <form className="mt-2 grid w-full gap-2" onSubmit={save}>
    {initialTitle !== undefined && <label className="grid gap-1 text-xs font-medium">Título
      <input className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={title} onChange={(event) => setTitle(event.target.value)} minLength={5} maxLength={180} required />
    </label>}
    <label className="grid gap-1 text-xs font-medium">Mensaje
      <textarea className="min-h-28 rounded-lg border border-border bg-background px-3 py-2 text-sm" value={body} onChange={(event) => setBody(event.target.value)} required />
    </label>
    {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
    <div className="flex gap-2"><button className={button} type="submit">Guardar nueva versión</button><button className={button} type="button" onClick={() => setOpen(false)}>Cancelar</button></div>
  </form>;
}
