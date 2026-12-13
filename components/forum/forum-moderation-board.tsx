"use client";

import { useCallback, useEffect, useState } from "react";
import { FORUM_REPORT_REASONS } from "@/lib/forum/policy";
import { ForumSanctionForm } from "@/components/forum/forum-sanction-form";

type OpenReport = {
  id: string; targetType: "topic" | "reply"; targetId: string; topicId: string; reason: string;
  details: string | null; createdAt: string; excerpt: string | null; targetStatus: string | null; openReportCount: number;
};

type Visibility = "visible" | "hidden" | "removed";
type Topic = {
  id: string; title: string; body: string; category: string; status: "open" | "locked";
  moderationStatus: Visibility; moderationReason: string | null;
  createdAt: string; lastActivityAt: string; authorName: string; replyCount: number;
};
type Reply = {
  id: string; body: string; moderationStatus: Visibility; moderationReason: string | null;
  createdAt: string; authorName: string;
};

export function ForumModerationBoard() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<Record<string, Visibility>>({});
  const [lockStatus, setLockStatus] = useState<Record<string, Topic["status"]>>({});
  const [repliesByTopic, setRepliesByTopic] = useState<Record<string, Reply[]>>({});
  const [replyReasons, setReplyReasons] = useState<Record<string, string>>({});
  const [replyVisibility, setReplyVisibility] = useState<Record<string, Visibility>>({});
  const [reports, setReports] = useState<OpenReport[]>([]);
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/forum/moderation", { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json() as { topics?: Topic[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar la cola editorial.");
      setTopics(payload.topics ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar la cola editorial.");
    } finally { setLoading(false); }
  }, []);

  const loadReports = useCallback(async () => {
    try {
      const response = await fetch("/api/forum/reports", { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json() as { reports?: OpenReport[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo cargar la cola de reportes.");
      setReports(payload.reports ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar la cola de reportes.");
    }
  }, []);

  useEffect(() => { void refresh(); void loadReports(); }, [refresh, loadReports]);

  async function resolveReport(report: OpenReport, action: "dismiss" | "hide") {
    const note = (reportNotes[report.id] ?? "").trim();
    if (action === "hide" && note.length < 10) {
      setError("Ocultar contenido requiere una justificación de al menos diez caracteres.");
      return;
    }
    setBusyId(report.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/forum/reports/${report.id}`, {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo resolver el reporte.");
      setNotice(action === "hide" ? "Contenido ocultado y reportes cerrados." : "Reporte descartado.");
      await Promise.all([refresh(), loadReports()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo resolver el reporte.");
    } finally { setBusyId(null); }
  }

  async function loadReplies(topic: Topic) {
    setLoadingReplies(topic.id); setError("");
    try {
      const response = await fetch(`/api/forum/moderation?topicId=${encodeURIComponent(topic.id)}`, { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json() as { replies?: Reply[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudieron cargar las respuestas.");
      setRepliesByTopic((current) => ({ ...current, [topic.id]: payload.replies ?? [] }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar las respuestas.");
    } finally { setLoadingReplies(null); }
  }

  async function moderate(topic: Topic) {
    const reason = (reasons[topic.id] ?? "").trim();
    if (reason.length < 10) { setError("Escribe una justificación de al menos diez caracteres."); return; }
    setBusyId(topic.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/forum/moderation", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "topic", entityId: topic.id, reason,
          visibility: visibility[topic.id] ?? topic.moderationStatus,
          lockStatus: lockStatus[topic.id] ?? topic.status,
        }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo aplicar la moderación.");
      setNotice(`Cambios registrados para «${topic.title}».`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo aplicar la moderación.");
    } finally { setBusyId(null); }
  }

  async function moderateReply(topic: Topic, reply: Reply) {
    const reason = (replyReasons[reply.id] ?? "").trim();
    if (reason.length < 10) { setError("Escribe una justificación de al menos diez caracteres."); return; }
    setBusyId(reply.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/forum/moderation", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "reply", entityId: reply.id, reason,
          visibility: replyVisibility[reply.id] ?? reply.moderationStatus,
        }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo moderar la respuesta.");
      setNotice(`Respuesta de ${reply.authorName} moderada en «${topic.title}».`);
      await loadReplies(topic);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo moderar la respuesta.");
    } finally { setBusyId(null); }
  }

  return <section className="container portal-section">
    <header className="portal-page-heading">
      <p className="eyebrow">COMMUNITY DEVS · MODERACIÓN</p>
      <h1>Foro comunitario</h1>
      <p>La lectura pública, las contribuciones autenticadas y la moderación editorial son permisos separados. Cada cambio exige una justificación y genera un evento de auditoría.</p>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Se muestran hasta 100 conversaciones recientes, incluidas las ocultas y retiradas.</p>
      <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" onClick={() => void refresh()} disabled={loading}>Actualizar cola</button>
    </div>
    {error && <p className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
    {notice && <p className="mt-4 rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900" role="status">{notice}</p>}
    <ForumSanctionForm />
    <section className="mt-6" aria-labelledby="forum-reports-title">
      <h2 id="forum-reports-title" className="text-xl font-semibold">Reportes abiertos ({reports.length})</h2>
      <p className="mt-1 text-sm text-muted-foreground">Un reporte no oculta contenido por sí solo. Ocultar exige una justificación y queda en la auditoría.</p>
      {reports.length === 0 ? <p className="mt-3 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">No hay reportes pendientes.</p> : <div className="mt-3 grid gap-3">
        {reports.map((report) => <article className="rounded-2xl border border-border bg-card p-5" key={report.id}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{report.targetType === "topic" ? "Conversación" : "Respuesta"} · {FORUM_REPORT_REASONS.find((item) => item.id === report.reason)?.label ?? report.reason}</span>
            <span>{report.openReportCount} reporte(s) abiertos · contenido {report.targetStatus ?? "no disponible"} · {new Date(report.createdAt).toLocaleString("es-MX")}</span>
          </div>
          {report.details && <p className="mt-2 text-sm"><span className="font-medium">Detalle del reportante:</span> {report.details}</p>}
          <p className="mt-2 whitespace-pre-wrap rounded-lg bg-background p-3 text-sm leading-6">{report.excerpt ?? "Contenido no disponible."}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <label className="grid gap-1 text-xs font-medium">Justificación
              <input className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={reportNotes[report.id] ?? ""} onChange={(event) => setReportNotes((state) => ({ ...state, [report.id]: event.target.value }))} maxLength={1000} placeholder="Mínimo diez caracteres para ocultar" />
            </label>
            <button className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60" type="button" disabled={busyId !== null} onClick={() => void resolveReport(report, "hide")}>{busyId === report.id ? "Guardando…" : "Ocultar contenido"}</button>
            <button className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-60" type="button" disabled={busyId !== null} onClick={() => void resolveReport(report, "dismiss")}>Descartar</button>
          </div>
        </article>)}
      </div>}
    </section>
    {loading ? <p className="mt-6">Cargando cola de moderación…</p> : topics.length === 0 ? <p className="mt-6 rounded-xl border border-dashed border-border p-8">No hay conversaciones registradas.</p> : <div className="mt-6 grid gap-4">
      {topics.map((topic) => <article className="rounded-2xl border border-border bg-card p-5 sm:p-7" key={topic.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">{topic.category} · {topic.authorName} · {topic.replyCount} {topic.replyCount === 1 ? "respuesta" : "respuestas"}</span>
          <span className="rounded-full border border-border px-3 py-1 text-xs">{topic.moderationStatus} / {topic.status}</span>
        </div>
        <h2 className="mt-3 text-xl font-semibold">{topic.title}</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{topic.body}</p>
        {topic.moderationReason && <p className="mt-3 text-xs text-muted-foreground">Justificación anterior: {topic.moderationReason}</p>}
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <label className="grid gap-1 text-sm">Visibilidad
            <select className="rounded-lg border border-border bg-background px-3 py-2" value={visibility[topic.id] ?? topic.moderationStatus} onChange={(event) => setVisibility((state) => ({ ...state, [topic.id]: event.target.value as Visibility }))}>
              <option value="visible">Visible</option><option value="hidden">Oculta</option><option value="removed">Retirada</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">Participación
            <select className="rounded-lg border border-border bg-background px-3 py-2" value={lockStatus[topic.id] ?? topic.status} onChange={(event) => setLockStatus((state) => ({ ...state, [topic.id]: event.target.value as Topic["status"] }))}>
              <option value="open">Abierta</option><option value="locked">Bloqueada</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">Motivo obligatorio
            <input className="rounded-lg border border-border bg-background px-3 py-2" value={reasons[topic.id] ?? ""} onChange={(event) => setReasons((state) => ({ ...state, [topic.id]: event.target.value }))} minLength={10} maxLength={1000} placeholder="Justificación auditable" />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60" type="button" disabled={busyId !== null} onClick={() => void moderate(topic)}>{busyId === topic.id ? "Guardando…" : "Registrar decisión"}</button>
          <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" disabled={loadingReplies !== null} onClick={() => void loadReplies(topic)}>{loadingReplies === topic.id ? "Cargando respuestas…" : "Revisar respuestas"}</button>
        </div>
        {repliesByTopic[topic.id] && <div className="mt-5 border-t border-border pt-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Respuestas ({repliesByTopic[topic.id].length})</h3>
          {repliesByTopic[topic.id].length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Esta conversación no tiene respuestas.</p> : <div className="mt-3 grid gap-3">
            {repliesByTopic[topic.id].map((reply) => <div className="rounded-xl border border-border p-4" key={reply.id}>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{reply.authorName} · {new Date(reply.createdAt).toLocaleString("es-MX")}</span><span className="rounded-full border border-border px-2 py-0.5 text-xs">{reply.moderationStatus}</span></div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{reply.body}</p>
              {reply.moderationReason && <p className="mt-2 text-xs text-muted-foreground">Justificación anterior: {reply.moderationReason}</p>}
              <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end">
                <label className="grid gap-1 text-xs font-medium">Visibilidad
                  <select className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={replyVisibility[reply.id] ?? reply.moderationStatus} onChange={(event) => setReplyVisibility((state) => ({ ...state, [reply.id]: event.target.value as Visibility }))}>
                    <option value="visible">Visible</option><option value="hidden">Oculta</option><option value="removed">Retirada</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium">Motivo
                  <input className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={replyReasons[reply.id] ?? ""} onChange={(event) => setReplyReasons((state) => ({ ...state, [reply.id]: event.target.value }))} minLength={10} maxLength={1000} placeholder="Justificación auditable" />
                </label>
                <button className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-60" type="button" disabled={busyId !== null} onClick={() => void moderateReply(topic, reply)}>{busyId === reply.id ? "Guardando…" : "Moderar respuesta"}</button>
              </div>
            </div>)}
          </div>}
        </div>}
      </article>)}
    </div>}
  </section>;
}
