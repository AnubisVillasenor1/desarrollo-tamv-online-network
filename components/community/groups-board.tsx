"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Lock, Plus, Users } from "lucide-react";
import { GROUP_CATEGORIES, GROUP_JOIN_POLICIES, GROUP_VISIBILITIES, type GroupCategory, type GroupJoinPolicy, type GroupVisibility } from "@/lib/community/groups-policy";

export interface GroupListItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  visibility: GroupVisibility;
  joinPolicy: GroupJoinPolicy;
  createdAt: string;
  memberCount: number;
  channelCount: number;
  messageCount: number;
  viewerStatus: "active" | "pending" | null;
  viewerRole: "owner" | "moderator" | "member" | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  general: "General",
  research: "Investigación",
  projects: "Proyectos",
  community: "Comunidad",
};

export function GroupsBoard({
  initialGroups,
  authenticated,
  unavailable,
}: {
  initialGroups: GroupListItem[];
  authenticated: boolean;
  unavailable: boolean;
}) {
  const [groups, setGroups] = useState(initialGroups);
  const [unavailableState, setUnavailableState] = useState(unavailable);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<GroupCategory>("general");
  const [visibility, setVisibility] = useState<GroupVisibility>("public");
  const [joinPolicy, setJoinPolicy] = useState<GroupJoinPolicy>("open");

  const reload = useCallback(async () => {
    try {
      const response = await fetch("/api/community/groups", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { groups: GroupListItem[]; unavailable?: boolean };
      setGroups(data.groups ?? []);
      setUnavailableState(Boolean(data.unavailable));
    } catch {
      setUnavailableState(true);
    }
  }, []);

  useEffect(() => {
    if (unavailableState) return;
    const id = window.setInterval(() => { void reload(); }, 30_000);
    return () => window.clearInterval(id);
  }, [reload, unavailableState]);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setCreating(true);
    try {
      const response = await fetch("/api/community/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, category, visibility, joinPolicy }),
      });
      const data = (await response.json().catch(() => ({}))) as { group?: GroupListItem; error?: string };
      if (!response.ok || !data.group) {
        setError(data.error ?? "No se pudo crear el grupo.");
        return;
      }
      setGroups((current) => [data.group as GroupListItem, ...current]);
      setName("");
      setDescription("");
      setNotice("Grupo creado con su canal general.");
    } catch {
      setError("No se pudo crear el grupo. Revisa tu conexión.");
    } finally {
      setCreating(false);
    }
  }

  async function membership(group: GroupListItem, action: "join" | "leave") {
    setError("");
    setNotice("");
    setBusyId(group.id);
    try {
      const response = await fetch(`/api/community/groups/${group.id}/membership`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json().catch(() => ({}))) as { status?: "active" | "pending" | null; role?: string | null; error?: string };
      if (!response.ok) {
        setError(data.error ?? "No se pudo actualizar la membresía.");
        return;
      }
      setGroups((current) =>
        current.map((item) =>
          item.id === group.id
            ? {
                ...item,
                viewerStatus: data.status ?? null,
                viewerRole: (data.role as GroupListItem["viewerRole"]) ?? null,
                memberCount: Math.max(0, item.memberCount + (data.status === "active" && action === "join" ? 1 : 0) - (action === "leave" ? 1 : 0)),
              }
            : item,
        ),
      );
      setNotice(action === "join" ? (data.status === "pending" ? "Solicitud enviada." : "Ya perteneces al grupo.") : "Saliste del grupo.");
    } catch {
      setError("No se pudo actualizar la membresía.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="community-groups">
      {unavailableState && (
        <div className="detail-note" role="status">
          <strong>Los grupos necesitan PostgreSQL configurado.</strong>
          <span>
            No hay base disponible en esta instancia, así que no se muestran grupos de ejemplo. Al configurar la base y aplicar la migración 0067, esta vista crea, lista y gestiona grupos reales.
          </span>
        </div>
      )}

      {authenticated && !unavailableState && (
        <details className="community-groups-create">
          <summary><Plus aria-hidden="true" size={16} /> Crear un grupo</summary>
          <form onSubmit={createGroup}>
            <label htmlFor="group-name">Nombre</label>
            <input id="group-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={3} maxLength={80} placeholder="Ej. Nodo Real del Monte" />
            <label htmlFor="group-description">Descripción</label>
            <textarea id="group-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} placeholder="Propósito y reglas básicas del grupo" />
            <div className="community-groups-create-row">
              <div>
                <label htmlFor="group-category">Categoría</label>
                <select id="group-category" value={category} onChange={(event) => setCategory(event.target.value as GroupCategory)}>
                  {GROUP_CATEGORIES.map((item) => <option key={item} value={item}>{CATEGORY_LABEL[item] ?? item}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="group-visibility">Visibilidad</label>
                <select
                  id="group-visibility"
                  value={visibility}
                  onChange={(event) => {
                    const next = event.target.value as GroupVisibility;
                    setVisibility(next);
                    if (next === "private") setJoinPolicy("request");
                  }}
                >
                  {GROUP_VISIBILITIES.map((item) => <option key={item} value={item}>{item === "public" ? "Público" : "Privado"}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="group-policy">Ingreso</label>
                <select id="group-policy" value={joinPolicy} onChange={(event) => setJoinPolicy(event.target.value as GroupJoinPolicy)}>
                  {GROUP_JOIN_POLICIES.map((item) => <option key={item} value={item}>{item === "open" ? "Abierto" : "Con solicitud"}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" disabled={creating}>{creating ? "Creando…" : "Crear grupo"}</button>
          </form>
        </details>
      )}

      <p role="status" aria-live="polite" className="community-groups-notice">{notice}</p>
      {error ? <p role="alert" className="community-groups-error">{error}</p> : null}

      {groups.length === 0 && !unavailableState ? (
        <p className="community-groups-empty">
          {authenticated ? "Todavía no hay grupos. Crea el primero." : "Todavía no hay grupos públicos. Inicia sesión para crear uno."}
        </p>
      ) : null}

      <div className="community-groups-list">
        {groups.map((group) => (
          <article key={group.id} className="community-group-card">
            <header>
              <div>
                <h2>{group.name}</h2>
                <code>/{group.slug}</code>
              </div>
              <div className="community-group-badges">
                <span>{CATEGORY_LABEL[group.category] ?? group.category}</span>
                <span className={group.visibility === "private" ? "is-private" : "is-public"}>
                  {group.visibility === "private" ? <Lock aria-hidden="true" size={12} /> : null}
                  {group.visibility === "private" ? "Privado" : "Público"}
                </span>
                <span>{group.joinPolicy === "request" ? "Con solicitud" : "Abierto"}</span>
              </div>
            </header>
            {group.description ? <p>{group.description}</p> : <p className="community-group-muted">Sin descripción todavía.</p>}
            <dl className="community-group-stats">
              <div><dt><Users aria-hidden="true" size={14} /> Miembros</dt><dd>{group.memberCount}</dd></div>
              <div><dt>Canales</dt><dd>{group.channelCount}</dd></div>
              <div><dt>Mensajes</dt><dd>{group.messageCount}</dd></div>
            </dl>
            <div className="community-group-actions">
              {group.viewerStatus === "active" ? (
                <>
                  <span className="community-group-status">Miembro {group.viewerRole === "owner" ? "· owner" : group.viewerRole === "moderator" ? "· moderación" : ""}</span>
                  {group.viewerRole !== "owner" ? (
                    <button type="button" onClick={() => membership(group, "leave")} disabled={busyId === group.id}>Salir</button>
                  ) : null}
                </>
              ) : group.viewerStatus === "pending" ? (
                <span className="community-group-status is-pending">Solicitud pendiente de revisión</span>
              ) : authenticated ? (
                <button type="button" onClick={() => membership(group, "join")} disabled={busyId === group.id}>
                  {group.joinPolicy === "request" ? "Solicitar ingreso" : "Unirme"}
                </button>
              ) : (
                <Link href={`/sign-in?next=${encodeURIComponent("/comunidad/grupos")}`}>Inicia sesión para unirte</Link>
              )}
              <Link href={`/comunidad/chats?grupo=${encodeURIComponent(group.slug)}`}>
                Abrir chat <ArrowUpRight aria-hidden="true" size={14} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
