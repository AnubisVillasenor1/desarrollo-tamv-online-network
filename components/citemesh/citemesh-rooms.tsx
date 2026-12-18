"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type CitemeshRoom = {
  room_id: string;
  title: string;
  visibility: "private" | "unlisted" | "public";
  status: "active" | "ended";
  role: "owner" | "moderator" | "participant";
  created_at: string;
  registered_members: number;
};

function publicError(payload: unknown): string {
  if (payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string") {
    return payload.detail;
  }
  if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
    return payload.error;
  }
  return "No fue posible completar la operación CITEMESH.";
}

export function CitemeshRooms() {
  const [rooms, setRooms] = useState<CitemeshRoom[]>([]);
  const [title, setTitle] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/citemesh/rooms", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true || !Array.isArray(payload.data)) {
        throw new Error(publicError(payload));
      }
      setRooms(payload.data as CitemeshRoom[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo cargar el registro de salas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || creating) return;
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/citemesh/rooms", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ title: title.trim(), visibility }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true || typeof payload.data?.room_id !== "string") {
        throw new Error(publicError(payload));
      }
      setTitle("");
      setNotice("Sala creada. Al abrirla, TAMV comprobará el nodo regional disponible antes de iniciar la llamada.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo crear la sala.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">CITEMESH · SFU regional nativo</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Salas de audio y vídeo</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Las llamadas usan nodos WebRTC regionales, selección por RTT observado y carga, relays cifrados entre SFU y telemetría de red.
              La sala no se considera conectada hasta que un nodo acepta el token y el cliente establece los transportes multimedia.
            </p>
          </div>
          <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-sky-600 disabled:opacity-50">
            {loading ? "Actualizando…" : "Actualizar salas"}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <h3 className="text-lg font-semibold text-slate-950">Crear sala</h3>
        <form onSubmit={createRoom} className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_200px_auto] md:items-end">
          <div>
            <label htmlFor="citemesh-title" className="mb-1.5 block text-sm font-medium text-slate-800">Nombre de la sala</label>
            <input id="citemesh-title" required minLength={1} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Reunión de trabajo TAMV" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
          </div>
          <div>
            <label htmlFor="citemesh-visibility" className="mb-1.5 block text-sm font-medium text-slate-800">Acceso</label>
            <select id="citemesh-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as typeof visibility)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-950 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100">
              <option value="private">Privada</option>
              <option value="unlisted">Con enlace</option>
              <option value="public">Pública</option>
            </select>
          </div>
          <button type="submit" disabled={creating || !title.trim()} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50">
            {creating ? "Creando…" : "Crear sala"}
          </button>
        </form>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          Las salas privadas requieren pertenencia explícita. Una sala con enlace no es un enlace público indexable, pero cualquiera que tenga el identificador y una cuenta TAMV podrá solicitar un token.
        </p>
        {notice && <p role="status" className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-950">Salas disponibles para tu cuenta</h3>
          <span className="text-sm tabular-nums text-slate-500">{rooms.length}</span>
        </div>
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Cargando salas…</div>
        ) : rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="font-medium text-slate-800">Todavía no hay salas disponibles</p>
            <p className="mt-1 text-sm text-slate-500">Crea una sala o solicita acceso a una sala privada desde su responsable.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {rooms.map((room) => (
              <article key={room.room_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="break-words font-semibold text-slate-950">{room.title}</h4>
                    <p className="mt-1 text-xs text-slate-500">{new Date(room.created_at).toLocaleString()}</p>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {room.visibility === "private" ? "Privada" : room.visibility === "unlisted" ? "Con enlace" : "Pública"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Rol: {room.role}</span>
                  <span>Miembros registrados: {room.registered_members}</span>
                  <span>Estado: {room.status}</span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href={"/citemesh/rooms/" + room.room_id} className="inline-flex rounded-xl bg-sky-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-900">
                    Abrir sala
                  </Link>
                  <button type="button" onClick={() => void navigator.clipboard?.writeText(window.location.origin + "/citemesh/rooms/" + room.room_id)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-sky-600">
                    Copiar enlace
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
