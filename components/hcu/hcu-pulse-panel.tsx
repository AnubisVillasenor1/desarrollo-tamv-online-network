"use client"

import Link from "next/link"
import { useMemo } from "react"
import type { Locale } from "@/lib/i18n"
import { HCU_WINDOWS, timelineBuckets, type HcuAnchoredEvent, type HcuWindowId } from "@/lib/hcu/activity"
import { PULSE_COLORS } from "@/components/hcu/hcu-pulse-draw"
import styles from "./hcu-pulse.module.css"

export type HcuPulseMode = "tamv" | "project"
export type HcuProjectChoice = { id: string; title: string; status: string }

type Props = {
  locale: Locale
  loggedIn: boolean
  anchored: HcuAnchoredEvent[]
  nowMs: number
  windowId: HcuWindowId
  onWindow: (id: HcuWindowId) => void
  cursor: number
  onCursor: (fraction: number) => void
  replaying: boolean
  onReplay: () => void
  mode: HcuPulseMode
  onMode: (mode: HcuPulseMode) => void
  projects: HcuProjectChoice[]
  projectId: string
  onProject: (id: string) => void
  manualAnchors: string[]
  anchorLabels: Map<string, string>
  selectedNodeId: string
  onAnchorSelected: () => void
  onRemoveAnchor: (id: string) => void
  onFocusEvent: (event: HcuAnchoredEvent) => void
  enabled: boolean
  onEnabled: (value: boolean) => void
}

const KIND_LABEL: Record<string, { es: string; en: string }> = {
  publication: { es: "Publicación", en: "Publication" },
  research: { es: "Investigación", en: "Research" },
  forum: { es: "Foro", en: "Forum" },
  model: { es: "Modelo", en: "Model" },
  proposal: { es: "Propuesta", en: "Proposal" },
  simulation: { es: "Simulación", en: "Simulation" },
  shock: { es: "Choque", en: "Shock" },
}

function relative(deltaMs: number, english: boolean) {
  const minutes = Math.max(0, Math.round(deltaMs / 60_000))
  if (minutes < 60) return english ? `${Math.max(1, minutes)} min ago` : `hace ${Math.max(1, minutes)} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return english ? `${hours} h ago` : `hace ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 60) return english ? `${days} d ago` : `hace ${days} d`
  const months = Math.round(days / 30)
  return english ? `${months} mo ago` : `hace ${months} meses`
}

export function HcuPulsePanel(props: Props) {
  const { locale, loggedIn, anchored, nowMs, windowId, cursor, mode, projectId, projects } = props
  const english = locale === "en"
  const windowDef = HCU_WINDOWS.find((item) => item.id === windowId) ?? HCU_WINDOWS[1]
  const windowMs = windowDef.days * 86_400_000
  const startMs = nowMs - windowMs
  const cursorMs = startMs + cursor * windowMs

  const scoped = useMemo(() => anchored.filter((event) => {
    if (mode === "tamv") return event.source === "tamv"
    if (event.source === "project" && projectId && event.projectId && event.projectId !== projectId) return false
    return true
  }), [anchored, mode, projectId])
  const buckets = useMemo(() => timelineBuckets(scoped, startMs, nowMs, 36), [scoped, startMs, nowMs])
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.tamv + bucket.project))
  const inWindow = scoped.filter((event) => event.timeMs >= startMs && event.timeMs <= nowMs)
  const visible = scoped.filter((event) => event.timeMs >= startMs && event.timeMs <= cursorMs)
  const feed = [...visible].sort((left, right) => right.timeMs - left.timeMs).slice(0, 8)
  const counts = {
    explicit: inWindow.filter((event) => event.anchor === "explicit").length,
    keyword: inWindow.filter((event) => event.anchor === "keyword").length,
    none: inWindow.filter((event) => event.anchor === "none").length,
  }
  const cursorLabel = cursor >= 0.999
    ? (english ? "Now" : "Ahora")
    : new Date(cursorMs).toLocaleDateString(english ? "en-US" : "es-MX", { day: "2-digit", month: "short", year: "numeric" })
  const selectedAnchored = props.selectedNodeId ? props.manualAnchors.includes(props.selectedNodeId) : false

  return <section className={styles.panel} aria-labelledby="hcu-pulse-title">
    <header className={styles.head}>
      <div>
        <p className={styles.eyebrow}>{english ? "TAMV PULSE · LIVE RECORDS" : "PULSO TAMV · REGISTROS VIVOS"}</p>
        <h3 id="hcu-pulse-title">{english ? "What is moving in TAMV and in your project" : "Lo que se mueve en TAMV y en tu proyecto"}</h3>
      </div>
      <label className={styles.switch}>
        <input type="checkbox" checked={props.enabled} onChange={(event) => props.onEnabled(event.target.checked)} />
        <span>{english ? "Show on map" : "Mostrar en el mapa"}</span>
      </label>
    </header>

    <div className={styles.controls}>
      <div className={styles.segment} role="group" aria-label={english ? "Pulse scope" : "Ámbito del pulso"}>
        <button type="button" aria-pressed={mode === "tamv"} className={mode === "tamv" ? styles.active : ""} onClick={() => props.onMode("tamv")}>
          <i style={{ background: PULSE_COLORS.tamv }} />{english ? "TAMV" : "TAMV"}
        </button>
        <button type="button" aria-pressed={mode === "project"} className={mode === "project" ? styles.active : ""} disabled={!loggedIn} onClick={() => props.onMode("project")} title={loggedIn ? undefined : (english ? "Sign in to follow your project" : "Inicia sesión para seguir tu proyecto")}>
          <i style={{ background: PULSE_COLORS.project }} />{english ? "My project" : "Mi proyecto"}
        </button>
      </div>
      <div className={styles.segment} role="group" aria-label={english ? "Time window" : "Ventana de tiempo"}>
        {HCU_WINDOWS.map((item) => <button type="button" key={item.id} aria-pressed={windowId === item.id} className={windowId === item.id ? styles.active : ""} onClick={() => props.onWindow(item.id)}>{english ? item.en : item.es}</button>)}
      </div>
    </div>

    {!loggedIn && <p className={styles.note}>
      <Link href="/sign-in?next=/hcu">{english ? "Sign in" : "Inicia sesión"}</Link> {english ? "to light up the map with your own proposals, simulations and shocks." : "para encender el mapa con tus propias propuestas, simulaciones y choques."}
    </p>}

    {mode === "project" && <div className={styles.project}>
      <label>
        <span>{english ? "Project" : "Proyecto"}</span>
        <select value={projectId} onChange={(event) => props.onProject(event.target.value)}>
          <option value="">{english ? "All my work" : "Todo mi trabajo"}</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
        </select>
      </label>
      <button type="button" className={styles.ghost} disabled={!props.selectedNodeId} onClick={props.onAnchorSelected}>
        {selectedAnchored ? (english ? "Selected node is anchored" : "El nodo seleccionado ya está anclado") : (english ? "Anchor selected node to project" : "Anclar nodo seleccionado al proyecto")}
      </button>
      {props.manualAnchors.length > 0 && <ul className={styles.chips} aria-label={english ? "Manual anchors" : "Anclas manuales"}>
        {props.manualAnchors.map((id) => <li key={id}><span>{props.anchorLabels.get(id) ?? id}</span><button type="button" onClick={() => props.onRemoveAnchor(id)} aria-label={(english ? "Remove anchor " : "Quitar ancla ") + (props.anchorLabels.get(id) ?? id)}>×</button></li>)}
      </ul>}
      {projects.length === 0 && <p className={styles.note}>{english ? "You have no proposals yet. Register one in the portal and its lifecycle will light up here." : "Aún no tienes propuestas. Registra una en el portal y su ciclo se encenderá aquí."}</p>}
    </div>}

    <div className={styles.timeline}>
      <svg viewBox="0 0 360 64" preserveAspectRatio="none" role="img" aria-label={english ? "Activity histogram for the selected window" : "Histograma de actividad de la ventana seleccionada"}>
        {buckets.map((bucket, index) => {
          const x = index * 10
          const tamvHeight = (bucket.tamv / peak) * 54
          const projectHeight = (bucket.project / peak) * 54
          const past = bucket.endMs <= cursorMs + 1
          return <g key={index} opacity={past ? 1 : 0.32}>
            <rect x={x + 1} y={62 - tamvHeight} width={8} height={tamvHeight} rx={1.5} fill={PULSE_COLORS.tamv} />
            <rect x={x + 1} y={62 - tamvHeight - projectHeight} width={8} height={projectHeight} rx={1.5} fill={PULSE_COLORS.project} />
          </g>
        })}
        <line x1={cursor * 360} x2={cursor * 360} y1={0} y2={64} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={1.2} />
      </svg>
      <div className={styles.scrub}>
        <button type="button" className={styles.play} onClick={props.onReplay} aria-pressed={props.replaying}>{props.replaying ? (english ? "Pause" : "Pausar") : (english ? "Replay" : "Reproducir")}</button>
        <input type="range" min={0} max={1000} value={Math.round(cursor * 1000)} onChange={(event) => props.onCursor(Number(event.target.value) / 1000)} aria-label={english ? "Timeline position" : "Posición en la línea de tiempo"} aria-valuetext={cursorLabel} />
        <button type="button" className={styles.ghost} onClick={() => props.onCursor(1)}>{cursorLabel}</button>
      </div>
    </div>

    <dl className={styles.stats}>
      <div><dt>{english ? "Events in window" : "Eventos en la ventana"}</dt><dd>{inWindow.length}</dd></div>
      <div><dt>{english ? "Explicit anchor" : "Ancla explícita"}</dt><dd>{counts.explicit}</dd></div>
      <div><dt>{english ? "Keyword anchor" : "Ancla léxica"}</dt><dd>{counts.keyword}</dd></div>
      <div><dt>{english ? "Not on map" : "Sin ancla en el mapa"}</dt><dd>{counts.none}</dd></div>
    </dl>

    {feed.length > 0 ? <ol className={styles.feed} aria-label={english ? "Recent events up to the timeline position" : "Eventos recientes hasta la posición de la línea de tiempo"}>
      {feed.map((event) => <li key={event.id}>
        <button type="button" onClick={() => props.onFocusEvent(event)} disabled={event.anchor === "none"} title={event.anchor === "none" ? (english ? "No node matches this event" : "Ningún nodo coincide con este evento") : undefined}>
          <i style={{ background: event.source === "project" ? PULSE_COLORS.project : PULSE_COLORS.tamv }} aria-hidden="true" />
          <span className={styles.what}>
            <strong>{english ? event.titleEn : event.titleEs}</strong>
            <small>{english ? KIND_LABEL[event.kind]?.en : KIND_LABEL[event.kind]?.es} · {relative(cursorMs - event.timeMs, english)}</small>
          </span>
          <em className={styles[`anchor_${event.anchor}`]}>{event.anchor === "explicit" ? (english ? "explicit" : "explícito") : event.anchor === "keyword" ? (english ? "keyword" : "léxico") : (english ? "no node" : "sin nodo")}</em>
        </button>
        {event.href && <Link href={event.href} className={styles.open}>{english ? "Open" : "Abrir"}</Link>}
      </li>)}
    </ol> : <p className={styles.empty}>{english ? "No recorded events in this window yet. The map stays quiet rather than inventing activity." : "Aún no hay eventos registrados en esta ventana. El mapa permanece en calma en lugar de inventar actividad."}</p>}

    <p className={styles.caveat}>{english
      ? "Pulses show recorded activity. “Explicit” means the record names the node; “keyword” is a lexical match and may be wrong. Brightness reflects recency, not impact, causation or independent verification."
      : "Los pulsos muestran actividad registrada. «Explícito» significa que el registro nombra el nodo; «léxico» es una coincidencia de palabras y puede equivocarse. El brillo refleja recencia, no impacto, causalidad ni verificación independiente."}</p>
  </section>
}