"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";

type Notification = {
  id: string;
  type: "reply" | "report_resolved" | "moderation" | "accepted";
  title: string;
  body: string;
  topicId: string | null;
  replyId: string | null;
  createdAt: string;
  readAt: string | null;
};
type ResponsePayload = { notifications?: Notification[]; unreadCount?: number; error?: string };
type Preferences = {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  emailReply: boolean;
  emailAccepted: boolean;
  emailModeration: boolean;
  emailReportResolved: boolean;
};
type PreferencesPayload = { preferences?: Preferences; emailDeliveryConfigured?: boolean; error?: string };

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
}

/** Small authenticated inbox; no private report text is surfaced to recipients. */
export function ForumNotifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);
  const [savingPreference, setSavingPreference] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/forum/notifications", { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json() as ResponsePayload;
      if (!response.ok) throw new Error(payload.error ?? "No se pudieron cargar las notificaciones.");
      setItems(payload.notifications ?? []);
      setUnread(payload.unreadCount ?? 0);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al cargar notificaciones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const loadPreferences = useCallback(async () => {
    try {
      const response = await fetch("/api/forum/notifications/preferences", { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json() as PreferencesPayload;
      if (!response.ok || !payload.preferences) throw new Error(payload.error ?? "No se pudieron cargar tus preferencias.");
      setPreferences(payload.preferences);
      setEmailConfigured(payload.emailDeliveryConfigured ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al cargar preferencias.");
    }
  }, []);

  async function updatePreference(key: keyof Preferences, value: boolean) {
    if (!preferences || savingPreference) return;
    const previous = preferences;
    setPreferences({ ...preferences, [key]: value });
    setSavingPreference(true);
    try {
      const response = await fetch("/api/forum/notifications/preferences", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: value }),
      });
      const payload = await response.json() as PreferencesPayload;
      if (!response.ok || !payload.preferences) throw new Error(payload.error ?? "No se pudo guardar la preferencia.");
      setPreferences(payload.preferences);
      setEmailConfigured(payload.emailDeliveryConfigured ?? null);
      setError("");
    } catch (cause) {
      setPreferences(previous);
      setError(cause instanceof Error ? cause.message : "Error al guardar la preferencia.");
    } finally {
      setSavingPreference(false);
    }
  }

  async function markOneRead(id: string) {
    try {
      const response = await fetch("/api/forum/notifications", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      const payload = await response.json() as { markedRead?: number; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo actualizar la notificación.");
      if ((payload.markedRead ?? 0) > 0) {
        setItems((current) => current.map((item) => item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item));
        setUnread((current) => Math.max(0, current - 1));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al actualizar la notificación.");
    }
  }

  async function markAllRead() {
    try {
      const response = await fetch("/api/forum/notifications", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudieron actualizar las notificaciones.");
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al actualizar notificaciones.");
    }
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => { setOpen((value) => !value); if (!open) { void refresh(); void loadPreferences(); } }}
        aria-expanded={open} aria-controls="forum-notification-panel"
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#c8c5bc] px-4 py-2 text-sm font-semibold text-[#17324a]">
        <Bell size={16} aria-hidden="true" /> Notificaciones
        {unread > 0 && <span className="rounded-full bg-[#17324a] px-2 py-0.5 text-xs text-white" aria-label={`${unread} sin leer`}>{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && <section id="forum-notification-panel" className="absolute right-0 z-30 mt-2 w-[min(90vw,24rem)] rounded-2xl border border-border bg-background p-4 text-foreground shadow-xl" aria-label="Bandeja de notificaciones">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Tus notificaciones</h2>
          <button type="button" onClick={() => void markAllRead()} disabled={unread === 0 || loading}
            className="inline-flex items-center gap-1 text-xs underline disabled:opacity-50"><CheckCheck size={14} /> Marcar leídas</button>
        </div>
        {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
        {loading ? <p className="mt-3 text-sm text-muted-foreground">Cargando…</p> :
          items.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No tienes notificaciones todavía.</p> :
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {items.map((item) => <li key={item.id} className={`rounded-xl border border-border p-3 ${item.readAt ? "" : "bg-muted/60"}`}>
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time>
                <span className="flex items-center gap-3">
                  {!item.readAt && <button type="button" className="underline underline-offset-2" onClick={() => void markOneRead(item.id)}>Marcar leída</button>}
                  {item.topicId && <Link className="underline underline-offset-2" href={`/foro/${item.topicId}`} onClick={() => { if (!item.readAt) void markOneRead(item.id); setOpen(false); }}>Abrir conversación</Link>}
                </span>
              </div>
            </li>)}
          </ul>}
        {preferences && <fieldset className="mt-4 border-t border-border pt-3" disabled={savingPreference}>
          <legend className="text-sm font-semibold">Preferencias</legend>
          <label className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span>Avisos en la plataforma</span>
            <input type="checkbox" checked={preferences.inAppEnabled}
              onChange={(event) => void updatePreference("inAppEnabled", event.target.checked)} />
          </label>
          <label className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span>Avisos por correo</span>
            <input type="checkbox" checked={preferences.emailEnabled}
              onChange={(event) => void updatePreference("emailEnabled", event.target.checked)} />
          </label>
          {preferences.emailEnabled && <div className="mt-2 space-y-2 pl-3 text-sm text-muted-foreground">
            {([
              ["emailReply", "Respuestas"],
              ["emailAccepted", "Respuesta aceptada"],
              ["emailModeration", "Moderación"],
              ["emailReportResolved", "Reporte atendido"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3">
                <span>{label}</span>
                <input type="checkbox" checked={preferences[key]}
                  onChange={(event) => void updatePreference(key, event.target.checked)} />
              </label>
            ))}
          </div>}
          <p className="mt-2 text-xs text-muted-foreground">
            Los avisos de moderación y de reporte atendido siempre llegan en la plataforma.
            {emailConfigured === false && " El envío por correo aún no está configurado en el servidor: tu preferencia queda guardada y los avisos se enviarán cuando se active."}
          </p>
        </fieldset>}
      </section>}
    </div>
  );
}
