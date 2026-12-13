"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { AttachmentList, AttachmentPicker, type PendingFile, type PublicAttachment } from "@/components/forum/forum-attachments";
import { ReportButton } from "@/components/forum/forum-report-button";
import { ForumShareButton } from "@/components/forum/forum-share-button";
import { FORUM_CATEGORY_POLICY, FORUM_KINDS, FORUM_LICENSES, FORUM_SORTS } from "@/lib/forum/policy";
import { FORUM_LEVELS, type ForumCapabilities, type ForumLevel } from "@/lib/forum/trust";
import { kindLabel } from "@/components/forum/forum-topic-tools";
import { SectionAudioGuide } from "@/components/shared/section-audio-guide";
import { ForumNotifications } from "@/components/forum/forum-notifications";

type Topic = {
  id: string; title: string; body: string; category: "general" | "research" | "projects" | "community";
  status: "open" | "locked"; createdAt: string; lastActivityAt: string; authorName: string; replyCount: number; isOwn?: boolean;
  attachments?: PublicAttachment[];
  kind?: string; tags?: string[]; pinned?: boolean; solved?: boolean; likeCount?: number;
};
type Standing = { level: ForumLevel; capabilities: ForumCapabilities };
type Reply = { id: string; body: string; createdAt: string; authorName: string; isOwn?: boolean; attachments?: PublicAttachment[] };
type Category = Topic["category"];
type ListResponse = { topics?: Topic[]; nextOffset?: number | null; error?: string };
type RepliesResponse = { replies?: Reply[]; nextOffset?: number | null; error?: string };

const labels = {
  general: "General", research: "Investigación", projects: "Proyectos", community: "Comunidad",
} as const;
const categories = Object.keys(labels) as Category[];
const categoryDescriptions = Object.fromEntries(FORUM_CATEGORY_POLICY.map((item) => [item.id, item.description])) as Record<Category, string>;
const PAGE_SIZE = 20;

function readableDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : date.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

export function ForumBoard({ canModerate = false }: { canModerate?: boolean }) {
  const { data: session, isPending } = authClient.useSession();
  const authenticated = Boolean(session?.user);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Category>("general");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [topicFiles, setTopicFiles] = useState<PendingFile[]>([]);
  const [replyFiles, setReplyFiles] = useState<Record<string, PendingFile[]>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [repliesByTopic, setRepliesByTopic] = useState<Record<string, Reply[]>>({});
  const [replyOffsets, setReplyOffsets] = useState<Record<string, number | null>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [kind, setKind] = useState("discussion");
  const [tags, setTags] = useState("");
  const [license, setLicense] = useState("");
  const [externalDoi, setExternalDoi] = useState("");
  const [eventStartsAt, setEventStartsAt] = useState("");
  const [eventUrl, setEventUrl] = useState("");
  const [pollText, setPollText] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sort, setSort] = useState("activity");
  const [mine, setMine] = useState("");
  const [standing, setStanding] = useState<Standing | null>(null);
  const [popularTags, setPopularTags] = useState<{ tag: string; total: number }[]>([]);
  const [contributors, setContributors] = useState<{ name: string; score: number }[]>([]);

  useEffect(() => { setTagFilter(new URLSearchParams(window.location.search).get("tag") ?? ""); }, []);
  useEffect(() => {
    const load = <T,>(url: string, apply: (payload: T) => void) =>
      void fetch(url, { cache: "no-store" }).then(async (response) => { if (response.ok) apply(await response.json() as T); }).catch(() => undefined);
    load<{ tags: { tag: string; total: number }[] }>("/api/forum/tags", (payload) => setPopularTags(payload.tags));
    load<{ contributors: { name: string; score: number }[] }>("/api/forum/contributors", (payload) => setContributors(payload.contributors));
    if (authenticated) load<Standing>("/api/forum/me", setStanding);
  }, [authenticated]);

  const loadTopics = useCallback(async (offset = 0, append = false) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ offset: String(offset) });
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (searchQuery.length >= 2) params.set("q", searchQuery);
      if (kindFilter) params.set("kind", kindFilter);
      if (tagFilter) params.set("tag", tagFilter);
      if (sort !== "activity") params.set("sort", sort);
      if (mine) params.set("mine", mine);
      const response = await fetch(`/api/forum/topics?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json() as ListResponse;
      if (!response.ok) throw new Error(payload.error ?? "No fue posible cargar el foro.");
      const rows = payload.topics ?? [];
      setTopics((current) => append ? [...current, ...rows] : rows);
      setNextOffset(payload.nextOffset ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al cargar las conversaciones.");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, searchQuery, kindFilter, tagFilter, sort, mine]);

  useEffect(() => { void loadTopics(); }, [loadTopics]);

  async function loadReplies(topicId: string, offset = 0, append = false) {
    setLoadingReplies(topicId);
    setError("");
    try {
      const response = await fetch(`/api/forum/topics/${topicId}/replies?limit=${PAGE_SIZE}&offset=${offset}`, { cache: "no-store" });
      const payload = await response.json() as RepliesResponse;
      if (!response.ok) throw new Error(payload.error ?? "No fue posible cargar las respuestas.");
      const rows = payload.replies ?? [];
      setRepliesByTopic((current) => ({ ...current, [topicId]: append ? [...(current[topicId] ?? []), ...rows] : rows }));
      setReplyOffsets((current) => ({ ...current, [topicId]: payload.nextOffset ?? null }));
      setExpanded(topicId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al cargar respuestas.");
    } finally {
      setLoadingReplies(null);
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = searchInput.trim();
    if (nextQuery === searchQuery) void loadTopics();
    else setSearchQuery(nextQuery);
  }

  async function submitTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const attachments = topicFiles.map(({ filename, mimeType, dataBase64 }) => ({ filename, mimeType, dataBase64 }));
      const response = await fetch("/api/forum/topics", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, body, category, kind,
          tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
          ...(license ? { license } : {}),
          ...(externalDoi ? { externalDoi } : {}),
          ...(kind === "event" ? { eventStartsAt: eventStartsAt ? new Date(eventStartsAt).toISOString() : "", eventUrl } : {}),
          ...(pollText.trim() ? { pollOptions: pollText.split("\n") } : {}),
          ...(attachments.length > 0 ? { attachments } : {}),
        }),
      });
      const payload = await response.json() as { topic?: Topic; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Inicia sesión para participar en el foro.");
      setTitle(""); setBody(""); setCategory("general"); setTopicFiles([]);
      setKind("discussion"); setTags(""); setLicense(""); setExternalDoi(""); setEventStartsAt(""); setEventUrl(""); setPollText("");
      setNotice("Conversación publicada.");
      await loadTopics();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo publicar la conversación.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>, topic: Topic) {
    event.preventDefault();
    const replyBody = (replyDrafts[topic.id] ?? "").trim();
    if (!replyBody) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const files = replyFiles[topic.id] ?? [];
      const attachments = files.map(({ filename, mimeType, dataBase64 }) => ({ filename, mimeType, dataBase64 }));
      const response = await fetch(`/api/forum/topics/${topic.id}/replies`, {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attachments.length > 0 ? { body: replyBody, attachments } : { body: replyBody }),
      });
      const payload = await response.json() as { reply?: Reply; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Inicia sesión para responder.");
      setReplyDrafts((current) => ({ ...current, [topic.id]: "" }));
      setReplyFiles((current) => ({ ...current, [topic.id]: [] }));
      // Replies with files are reloaded so the stored attachments get their download ids.
      if (attachments.length > 0) await loadReplies(topic.id);
      else if (payload.reply) setRepliesByTopic((current) => ({ ...current, [topic.id]: [...(current[topic.id] ?? []), payload.reply!] }));
      setTopics((current) => current.map((item) => item.id === topic.id ? { ...item, replyCount: item.replyCount + 1, lastActivityAt: new Date().toISOString() } : item));
      setNotice("Respuesta publicada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo publicar la respuesta.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTopic(topic: Topic) {
    if (!window.confirm("¿Eliminar tu conversación? Dejará de mostrarse en el foro. La acción queda registrada.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/forum/topics/${topic.id}`, {
        method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No fue posible eliminar la conversación.");
      setTopics((current) => current.filter((item) => item.id !== topic.id));
      setNotice("Conversación eliminada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible eliminar la conversación.");
    } finally {
      setBusy(false);
    }
  }

  async function removeReply(topic: Topic, reply: Reply) {
    if (!window.confirm("¿Eliminar tu respuesta? Dejará de mostrarse. La acción queda registrada.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/forum/topics/${topic.id}/replies/${reply.id}`, {
        method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No fue posible eliminar la respuesta.");
      setRepliesByTopic((current) => ({ ...current, [topic.id]: (current[topic.id] ?? []).filter((item) => item.id !== reply.id) }));
      setTopics((current) => current.map((item) => item.id === topic.id ? { ...item, replyCount: Math.max(0, item.replyCount - 1) } : item));
      setNotice("Respuesta eliminada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible eliminar la respuesta.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
    <header className="rounded-3xl border border-[#ddd9d0] bg-gradient-to-br from-[#fffefa] via-[#f7f6f2] to-[#eaf0f2] p-7 text-[#162a3c] sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#875638]">TAMV · Comunidad y conversación</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Foro comunitario</h1>
      <p className="mt-4 max-w-3xl leading-7 text-[#4e606e]">Conversaciones persistentes sobre investigación, proyectos y comunidad. Leer es público; abrir conversaciones y responder requiere una cuenta. La participación no implica aceptación de propuestas ni validación editorial.</p>
      <SectionAudioGuide title="Foro comunitario TAMV" description="Aquí puedes leer conversaciones públicas, buscar por título o contenido, filtrar por categoría y reaccionar. Para abrir temas o responder necesitas iniciar sesión. Consulta las reglas antes de publicar; los reportes son revisados por moderadores y las acciones de moderación dejan registro." locale="es" />
      <div className="mt-6 flex flex-wrap gap-3">
        {authenticated ? <Link className="rounded-full bg-[#17324a] px-5 py-3 text-sm font-semibold text-white" href="/portal">Ir a mi portal</Link> : <>
          <Link className="rounded-full bg-[#17324a] px-5 py-3 text-sm font-semibold text-white" href="/sign-up?next=%2Fforo">Crear cuenta</Link>
          <Link className="rounded-full border border-[#c8c5bc] px-5 py-3 text-sm font-semibold text-[#17324a]" href="/sign-in?next=%2Fforo">Iniciar sesión</Link>
        </>}
        <Link className="rounded-full border border-[#c8c5bc] px-5 py-3 text-sm font-semibold text-[#17324a]" href="/foro/reglas">Reglas y temas para empezar</Link>
        <Link className="rounded-full border border-[#c8c5bc] px-5 py-3 text-sm font-semibold text-[#17324a]" href="/comunidad">Directorio comunitario</Link>
        {canModerate && <Link className="rounded-full border border-[#c8c5bc] px-5 py-3 text-sm font-semibold text-[#17324a]" href="/portal/moderacion/foro">Consola de moderación</Link>}
        {authenticated && <ForumNotifications />}
      </div>
    </header>

    {error && <p className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
    {notice && <p className="mt-5 rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900" role="status">{notice}</p>}

    <section className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="forum-compose-title">
      <h2 id="forum-compose-title" className="text-2xl font-semibold">Abrir una conversación</h2>
      {isPending ? <p className="mt-3 text-sm text-muted-foreground">Comprobando sesión…</p> : !authenticated ? <div className="mt-3">
        <p className="text-sm text-muted-foreground">Necesitas una cuenta para abrir conversaciones y responder. Puedes leer todo el foro sin iniciar sesión.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground" href="/sign-in?next=%2Fforo">Iniciar sesión</Link>
          <Link className="rounded-full border border-border px-5 py-3 text-sm font-semibold" href="/sign-up?next=%2Fforo">Crear cuenta</Link>
        </div>
      </div> : <>
        <p className="mt-2 text-sm text-muted-foreground">Acción autenticada. No incluyas datos personales sensibles ni secretos.</p>
        <form className="mt-5 grid gap-4" onSubmit={submitTopic}>
          <label className="grid gap-2 text-sm font-medium">Título
            <input className="rounded-lg border border-border bg-background px-3 py-2" value={title} onChange={(event) => setTitle(event.target.value)} minLength={5} maxLength={180} required />
          </label>
          <label className="grid gap-2 text-sm font-medium">Categoría
            <select className="rounded-lg border border-border bg-background px-3 py-2" value={category} onChange={(event) => setCategory(event.target.value as Category)}>
              {categories.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
            </select>
            <span className="text-xs font-normal text-muted-foreground">{categoryDescriptions[category]}</span>
          </label>
          <label className="grid gap-2 text-sm font-medium">Mensaje
            <textarea className="min-h-32 rounded-lg border border-border bg-background px-3 py-2" value={body} onChange={(event) => setBody(event.target.value)} minLength={10} maxLength={6000} required />
          </label>
          <label className="grid gap-2 text-sm font-medium">Tipo de publicación
            <select className="rounded-lg border border-border bg-background px-3 py-2" value={kind} onChange={(event) => setKind(event.target.value)}>
              {FORUM_KINDS.map((item) => {
                const allowed = item.id === "publication" ? standing?.capabilities.publishPublication
                  : item.id === "event" ? standing?.capabilities.publishEvent
                  : item.id === "announcement" ? standing?.capabilities.publishAnnouncement : true;
                return <option key={item.id} value={item.id} disabled={!allowed}>{item.label}{allowed ? "" : " (requiere más nivel)"}</option>;
              })}
            </select>
            <span className="text-xs font-normal text-muted-foreground">{FORUM_KINDS.find((item) => item.id === kind)?.description}</span>
          </label>
          <label className="grid gap-2 text-sm font-medium">Etiquetas (hasta 5, separadas por comas)
            <input className="rounded-lg border border-border bg-background px-3 py-2" value={tags} onChange={(event) => setTags(event.target.value)} maxLength={200} placeholder="ciencia-abierta, real-del-monte" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">Licencia {kind === "publication" ? "(obligatoria)" : "(opcional)"}
              <select className="rounded-lg border border-border bg-background px-3 py-2" value={license} onChange={(event) => setLicense(event.target.value)} required={kind === "publication"}>
                <option value="">Sin declarar</option>
                {FORUM_LICENSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-medium">DOI externo (si ya existe)
              <input className="rounded-lg border border-border bg-background px-3 py-2" value={externalDoi} onChange={(event) => setExternalDoi(event.target.value)} maxLength={200} placeholder="10.5281/zenodo.0000000" />
            </label>
          </div>
          {kind === "event" && <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">Fecha y hora<input className="rounded-lg border border-border bg-background px-3 py-2" type="datetime-local" value={eventStartsAt} onChange={(event) => setEventStartsAt(event.target.value)} required /></label>
            <label className="grid gap-2 text-sm font-medium">Enlace https<input className="rounded-lg border border-border bg-background px-3 py-2" type="url" value={eventUrl} onChange={(event) => setEventUrl(event.target.value)} maxLength={500} /></label>
          </div>}
          <label className="grid gap-2 text-sm font-medium">Encuesta opcional (una opción por línea, de 2 a 6)
            <textarea className="min-h-16 rounded-lg border border-border bg-background px-3 py-2" value={pollText} onChange={(event) => setPollText(event.target.value)} maxLength={800} />
          </label>
          <AttachmentPicker value={topicFiles} onChange={setTopicFiles} disabled={busy} />
          <p className="text-xs text-muted-foreground">{body.length}/6000 · Máximo cinco conversaciones nuevas por hora para cuentas nuevas{standing ? ` · tu nivel: ${FORUM_LEVELS.find((item) => item.id === standing.level)?.title}` : ""}. Antes de publicar, revisa las <Link className="underline underline-offset-4" href="/foro/reglas">reglas del foro</Link>.</p>
          <button className="w-fit rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60" type="submit" disabled={busy}>{busy ? "Guardando…" : "Publicar conversación"}</button>
        </form>
      </>}
    </section>

    <section className="mt-10" aria-labelledby="forum-topics-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-[#875638]">Debate público</p><h2 id="forum-topics-title" className="text-3xl font-semibold">Conversaciones recientes</h2></div><button className="rounded-full border border-border px-4 py-2 text-sm" type="button" onClick={() => void loadTopics()}>Actualizar</button></div>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={search} role="search">
          <label className="grid min-w-52 flex-1 gap-1 text-sm font-medium">Buscar
            <input className="rounded-lg border border-border bg-background px-3 py-2" type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} minLength={2} maxLength={120} placeholder="Título o mensaje" />
          </label>
          <button className="rounded-full border border-border px-4 py-2 text-sm" type="submit">Buscar</button>
          {searchQuery && <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" onClick={() => { setSearchInput(""); setSearchQuery(""); }}>Limpiar</button>}
        </form>
        <label className="grid gap-1 text-sm font-medium">Categoría
          <select className="rounded-lg border border-border bg-background px-3 py-2" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as Category | "all")}>
            <option value="all">Todas</option>
            {categories.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">Tipo
          <select className="rounded-lg border border-border bg-background px-3 py-2" value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}>
            <option value="">Todos</option>
            {FORUM_KINDS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Orden
          <select className="rounded-lg border border-border bg-background px-3 py-2" value={sort} onChange={(event) => setSort(event.target.value)}>
            {FORUM_SORTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {authenticated && <label className="grid gap-1 text-sm font-medium">Mi vista
          <select className="rounded-lg border border-border bg-background px-3 py-2" value={mine} onChange={(event) => setMine(event.target.value)}>
            <option value="">Todo el foro</option><option value="bookmarks">Guardadas</option><option value="following">Seguidas</option>
          </select>
        </label>}
        {authenticated && <a className="rounded-full border border-border px-4 py-2 text-sm" href="/api/forum/me/export">Descargar mis datos</a>}
      </div>
      {popularTags.length > 0 && <p className="mt-3 flex flex-wrap items-center gap-2 text-xs">Etiquetas:
        {popularTags.slice(0, 12).map((item) => <button className="rounded-full border border-border px-3 py-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground" key={item.tag} type="button" aria-pressed={tagFilter === item.tag} onClick={() => setTagFilter(tagFilter === item.tag ? "" : item.tag)}>#{item.tag} · {item.total}</button>)}
      </p>}
      {contributors.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Aportaciones destacadas (30 días): {contributors.slice(0, 5).map((item) => `${item.name} (${item.score})`).join(", ")}</p>}
      {loading && topics.length === 0 ? <p className="mt-5 text-sm text-muted-foreground">Cargando conversaciones…</p> : topics.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">{searchQuery || categoryFilter !== "all" || kindFilter || tagFilter || sort === "unanswered" || mine ? "No hay conversaciones que coincidan con el filtro." : "Todavía no hay conversaciones. Puedes abrir la primera arriba."}</p> : <div className="mt-5 grid gap-4">
        {topics.map((topic) => <article className="rounded-2xl border border-border bg-card p-5 sm:p-7" key={topic.id}>
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full border border-border px-3 py-1 text-xs">{labels[topic.category]}</span><span className="text-xs text-muted-foreground">{topic.status === "open" ? "Abierta" : "Cerrada"}</span></div>
          <p className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground"><span>{kindLabel(topic.kind)}</span>{topic.pinned && <span>· Fijada</span>}{topic.solved && <span>· Resuelta</span>}<span>· {topic.likeCount ?? 0} me gusta</span>{(topic.tags ?? []).map((tag) => <span key={tag}>#{tag}</span>)}</p>
          <h3 className="mt-2 text-xl font-semibold"><Link className="underline-offset-4 hover:underline" href={`/foro/${topic.id}`}>{topic.title}</Link></h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{topic.body}</p>
          <AttachmentList attachments={topic.attachments} />
          <p className="mt-4 text-xs text-muted-foreground">Por {topic.authorName} · {readableDate(topic.createdAt)} · {topic.replyCount} {topic.replyCount === 1 ? "respuesta" : "respuestas"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" disabled={loadingReplies !== null} onClick={() => expanded === topic.id ? setExpanded(null) : void loadReplies(topic.id)}>{expanded === topic.id ? "Ocultar respuestas" : "Ver / responder"}</button>
            <Link className="rounded-full border border-border px-4 py-2 text-sm" href={`/foro/${topic.id}`}>Conversación completa</Link><ForumShareButton topicId={topic.id} title={topic.title} />{topic.isOwn && <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" disabled={busy} onClick={() => void removeTopic(topic)}>Eliminar mi conversación</button>}
            {authenticated && !topic.isOwn && <ReportButton targetType="topic" targetId={topic.id} />}
          </div>
          {expanded === topic.id && <div className="mt-5 border-t border-border pt-5">
            {(repliesByTopic[topic.id] ?? []).map((reply) => <div className="border-b border-border py-3 last:border-0" key={reply.id}><p className="whitespace-pre-wrap text-sm">{reply.body}</p><p className="mt-2 text-xs text-muted-foreground">{reply.authorName} · {readableDate(reply.createdAt)}</p><AttachmentList attachments={reply.attachments} /><div className="mt-2 flex flex-wrap gap-2">{reply.isOwn && <button className="rounded-full border border-border px-3 py-1 text-xs" type="button" disabled={busy} onClick={() => void removeReply(topic, reply)}>Eliminar mi respuesta</button>}{authenticated && !reply.isOwn && <ReportButton targetType="reply" targetId={reply.id} />}</div></div>)}
            {loadingReplies === topic.id && <p className="py-3 text-sm text-muted-foreground">Cargando respuestas…</p>}
            {replyOffsets[topic.id] !== null && replyOffsets[topic.id] !== undefined && <button className="mt-3 rounded-full border border-border px-4 py-2 text-sm" type="button" disabled={loadingReplies !== null} onClick={() => void loadReplies(topic.id, replyOffsets[topic.id] ?? 0, true)}>Cargar más respuestas</button>}
            {topic.status === "open" ? authenticated ? <form className="mt-4 grid gap-3" onSubmit={(event) => void submitReply(event, topic)}><label className="grid gap-2 text-sm font-medium">Tu respuesta<textarea className="min-h-24 rounded-lg border border-border bg-background px-3 py-2" value={replyDrafts[topic.id] ?? ""} onChange={(event) => setReplyDrafts((current) => ({ ...current, [topic.id]: event.target.value }))} minLength={2} maxLength={4000} required /></label><AttachmentPicker value={replyFiles[topic.id] ?? []} onChange={(files) => setReplyFiles((current) => ({ ...current, [topic.id]: files }))} disabled={busy} /><p className="text-xs text-muted-foreground">Máximo veinte respuestas por cuenta cada hora.</p><button className="w-fit rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60" type="submit" disabled={busy}>Responder</button></form> : <p className="mt-4 text-sm text-muted-foreground"><Link className="underline underline-offset-4" href={`/sign-in?next=${encodeURIComponent(`/foro/${topic.id}`)}`}>Inicia sesión</Link> para responder.</p> : <p className="mt-4 text-sm text-muted-foreground">Esta conversación está cerrada.</p>}
          </div>}
        </article>)}
      </div>}
      {nextOffset !== null && <button className="mt-5 rounded-full border border-border px-5 py-3 text-sm" type="button" disabled={loading} onClick={() => void loadTopics(nextOffset, true)}>Cargar conversaciones anteriores</button>}
    </section>
    <p className="mt-8 text-xs leading-5 text-muted-foreground">El foro es una herramienta de conversación, no una certificación ni un canal de emergencias. Evita publicar información privada, datos de terceros sin permiso o credenciales.</p>
  </div>;
}
