"use client"

import { Search, ArrowUpRight } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import type { Locale } from "@/lib/i18n"
import dynamic from "next/dynamic"
import { HcuAnalyticsOverview } from "@/components/hcu/hcu-analytics-overview"
import { HcuPulsePanel, type HcuProjectChoice, type HcuPulseMode } from "@/components/hcu/hcu-pulse-panel"
import type { PulseLayerData } from "@/components/hcu/hcu-pulse-draw"
import { anchorEvents, cursorToMs, HCU_WINDOWS, type HcuActivityEvent, type HcuAnchoredEvent, type HcuWindowId } from "@/lib/hcu/activity"
import { getHcuGateStatus, getHcuSecurityLevel, HCU_SECURITY_LEVELS } from "@/lib/hcu/security-state"

// El lienzo 3D (~66 KB de fuente) se carga en un chunk diferido con
// fallback declarado; el índice de registros sigue disponible sin él.
const Hcu3DCanvas = dynamic(() => import("@/components/hcu/hcu-3d-canvas").then((module) => module.Hcu3DCanvas), {
  loading: () => <p className="empty-state" role="status">Cargando campo 3D… / Loading 3D field…</p>,
})

type HcuDomain = { id: string; nameEs: string; nameEn: string; descriptionEs: string; descriptionEn: string; sortOrder: number }
type HcuAtom = { id: string; domainId: string; nameEs: string; nameEn: string; descriptionEs: string; descriptionEn: string; influenceX: number; riskY: number; evidenceZ: number; isProvisional: boolean; isQuarantined: boolean }
type HcuEdge = { id: string; sourceAtomIds: string[]; targetAtomIds: string[]; weight: number; sign: number; delayYears: number; tqafLevel: string | null; evidenceStatus: string; sourceTitle: string | null; sourceUrl: string | null }
export type HcuGraphData = { domains: HcuDomain[]; atoms: HcuAtom[]; edges: HcuEdge[] }
type Selection = { kind: "atom" | "domain" | "edge"; id: string }
type EvidenceFilter = "all" | "hypothesis" | "other"
type GraphView = "3d" | "records"
export type HcuActivityInput = { events: HcuActivityEvent[]; projects: HcuProjectChoice[]; nowMs: number }
const ANCHOR_STORAGE_KEY = "tamv.hcu.anchors.v1"

const DOMAIN_COLORS = ["#a56848", "#4d756d", "#52718a", "#857254", "#777194"]

function safeExternalUrl(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null
  } catch {
    return null
  }
}

function localized(valueEs: string, valueEn: string, english: boolean) {
  return english ? valueEn : valueEs
}

function localizedEvidenceStatus(status: string, english: boolean) {
  return status.toLowerCase().includes("hypoth") ? english ? "Hypothesis" : "Hipótesis" : status
}

function Meter({ label, value }: { label: string; value: number }) {
  const boundedValue = Math.min(100, Math.max(0, value))
  return <div className="hcu-meter-row">
    <div className="hcu-meter-label"><span>{label}</span><strong>{value.toFixed(1)}</strong></div>
    <div className="hcu-meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={boundedValue}>
      <span style={{ width: `${boundedValue}%` }} />
    </div>
  </div>
}

export function HcuGraph({ graph, locale = "es", onUseAtom, activity, loggedIn = false }: { graph: HcuGraphData; locale?: Locale; onUseAtom: (id: string) => void; activity?: HcuActivityInput; loggedIn?: boolean }) {
  const english = locale === "en"
  const [query, setQuery] = useState("")
  const [domainFilter, setDomainFilter] = useState("all")
  const [evidenceFilter, setEvidenceFilter] = useState<EvidenceFilter>("all")
  const [view, setView] = useState<GraphView>("3d")
  const [selection, setSelection] = useState<Selection | null>(() => graph.atoms[0] ? { kind: "atom", id: graph.atoms[0].id } : null)
  const [pulseOn, setPulseOn] = useState(true)
  const [pulseMode, setPulseMode] = useState<HcuPulseMode>("tamv")
  const [windowId, setWindowId] = useState<HcuWindowId>("90d")
  const [cursor, setCursor] = useState(1)
  const [replaying, setReplaying] = useState(false)
  const [projectId, setProjectId] = useState("")
  const [anchorsByProject, setAnchorsByProject] = useState<Record<string, string[]>>({})
  const cursorRef = useRef(1)
  cursorRef.current = cursor
  const normalizedQuery = query.trim().toLocaleLowerCase(english ? "en" : "es")
  const domainById = useMemo(() => new Map(graph.domains.map((domain) => [domain.id, domain])), [graph.domains])
  const atomById = useMemo(() => new Map(graph.atoms.map((atom) => [atom.id, atom])), [graph.atoms])
  const atomNames = useMemo(() => new Map(graph.atoms.map((atom) => [atom.id, localized(atom.nameEs, atom.nameEn, english)])), [graph.atoms, english])

  const matchingEdgeIds = useMemo(() => new Set(graph.edges.filter((edge) => {
    if (!normalizedQuery) return false
    const searchText = [edge.id, edge.evidenceStatus, localizedEvidenceStatus(edge.evidenceStatus, english), edge.sourceTitle ?? "", edge.sourceUrl ?? "", edge.tqafLevel ?? "", edge.id, ...edge.sourceAtomIds.map((id) => atomNames.get(id) ?? id), ...edge.targetAtomIds.map((id) => atomNames.get(id) ?? id)].join(" ").toLocaleLowerCase(english ? "en" : "es")
    return searchText.includes(normalizedQuery)
  }).map((edge) => edge.id)), [graph.edges, atomNames, english, normalizedQuery])
  const matchingEdgeAtomIds = useMemo(() => new Set(graph.edges.filter((edge) => matchingEdgeIds.has(edge.id)).flatMap((edge) => [...edge.sourceAtomIds, ...edge.targetAtomIds])), [graph.edges, matchingEdgeIds])

  const atomMatchesQuery = (atom: HcuAtom) => {
    if (!normalizedQuery) return true
    const domain = domainById.get(atom.domainId)
    const searchableText = [atom.id, atom.nameEs, atom.nameEn, atom.descriptionEs, atom.descriptionEn, domain?.nameEs ?? "", domain?.nameEn ?? "", domain?.descriptionEs ?? "", domain?.descriptionEn ?? "", atom.isProvisional ? "provisional" : "declared", atom.isQuarantined ? "quarantined cuarentena" : "", String(atom.influenceX), String(atom.riskY), String(atom.evidenceZ)].join(" ").toLocaleLowerCase(english ? "en" : "es")
    return searchableText.includes(normalizedQuery) || matchingEdgeAtomIds.has(atom.id)
  }
  const domainMatchesQuery = (domain: HcuDomain) => !normalizedQuery || [domain.nameEs, domain.nameEn, domain.descriptionEs, domain.descriptionEn].join(" ").toLocaleLowerCase(english ? "en" : "es").includes(normalizedQuery)
  const edgeMatchesEvidence = (edge: HcuEdge) => evidenceFilter === "all" || (evidenceFilter === "hypothesis" ? edge.evidenceStatus.toLowerCase().includes("hypoth") : !edge.evidenceStatus.toLowerCase().includes("hypoth"))
  // Memoizado: sin esto, cada tecla de búsqueda recreaba los arreglos de IDs
  // y forzaba un re-render del lienzo aunque el conjunto visible no cambiara.
  const { visibleAtoms, visibleAtomIdList, visibleEdges, visibleEdgeIdList } = useMemo(() => {
    const atoms = graph.atoms.filter((atom) => (domainFilter === "all" || atom.domainId === domainFilter) && atomMatchesQuery(atom))
    const atomIds = new Set(atoms.map((atom) => atom.id))
    const edges = graph.edges.filter((edge) => {
      const inDomain = domainFilter === "all" || [...edge.sourceAtomIds, ...edge.targetAtomIds].some((id) => atomById.get(id)?.domainId === domainFilter)
      const inSearch = !normalizedQuery || matchingEdgeIds.has(edge.id) || [...edge.sourceAtomIds, ...edge.targetAtomIds].some((id) => atomIds.has(id))
      return edgeMatchesEvidence(edge) && inDomain && inSearch
    })
    return { visibleAtoms: atoms, visibleAtomIdList: [...atomIds], visibleEdges: edges, visibleEdgeIdList: edges.map((edge) => edge.id) }
    // atomMatchesQuery/edgeMatchesEvidence cierran sobre los valores listados.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, domainFilter, evidenceFilter, normalizedQuery, matchingEdgeIds, matchingEdgeAtomIds, domainById, atomById, english])
  const selectedAtom = selection?.kind === "atom" ? atomById.get(selection.id) : undefined
  const selectedDomain = selection?.kind === "domain" ? domainById.get(selection.id) : undefined
  const selectedEdge = selection?.kind === "edge" ? graph.edges.find((edge) => edge.id === selection.id) : undefined
  const selectedDomainAtoms = selectedDomain ? graph.atoms.filter((atom) => atom.domainId === selectedDomain.id) : []
  const selectedAtomEdges = selectedAtom ? graph.edges.filter((edge) => edge.sourceAtomIds.includes(selectedAtom.id) || edge.targetAtomIds.includes(selectedAtom.id)) : []
  const hasActiveFilters = Boolean(normalizedQuery) || domainFilter !== "all" || evidenceFilter !== "all"
  const recordDomainCount = graph.domains.filter((domain) => {
    if (domainFilter !== "all" && domain.id !== domainFilter) return false
    if (!normalizedQuery) return true
    return domainMatchesQuery(domain) || graph.atoms.some((atom) => atom.domainId === domain.id && atomMatchesQuery(atom))
  }).length

  const pulseEvents = activity?.events
  const pulseNow = activity?.nowMs ?? 0
  const anchored: HcuAnchoredEvent[] = useMemo(() => (pulseEvents ? anchorEvents(pulseEvents, graph) : []), [pulseEvents, graph])
  const windowMs = (HCU_WINDOWS.find((item) => item.id === windowId) ?? HCU_WINDOWS[1]).days * 86_400_000
  const cursorMs = cursorToMs(cursor, pulseNow, windowMs)
  const manualAnchors = (anchorsByProject[projectId] ?? []).filter((id) => atomById.has(id) || domainById.has(id))
  const pulseLayer: PulseLayerData | undefined = useMemo(() => activity ? {
    enabled: pulseOn,
    events: anchored,
    cursorMs,
    windowMs,
    projectId,
    manualAnchors,
    mode: pulseMode,
    projectLabel: projectId ? activity.projects.find((project) => project.id === projectId)?.title : undefined,
  } : undefined, [activity, pulseOn, anchored, cursorMs, windowMs, projectId, manualAnchors.join("|"), pulseMode])
  const anchorLabels = useMemo(() => {
    const labels = new Map<string, string>()
    graph.domains.forEach((domain) => labels.set(domain.id, localized(domain.nameEs, domain.nameEn, english)))
    graph.atoms.forEach((atom) => labels.set(atom.id, localized(atom.nameEs, atom.nameEn, english)))
    return labels
  }, [graph, english])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ANCHOR_STORAGE_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === "object") {
        const clean: Record<string, string[]> = {}
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (Array.isArray(value)) clean[key.slice(0, 120)] = value.filter((item): item is string => typeof item === "string").slice(0, 24)
        }
        setAnchorsByProject(clean)
      }
    } catch { /* El almacenamiento puede no estar disponible; las anclas viven sólo en la sesión. */ }
  }, [])

  useEffect(() => {
    if (!replaying) return
    let frame = 0
    let last = performance.now()
    const step = (time: number) => {
      const next = cursorRef.current + (time - last) / 14_000
      last = time
      if (next >= 1) { setCursor(1); setReplaying(false); return }
      setCursor(next)
      frame = window.requestAnimationFrame(step)
    }
    frame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frame)
  }, [replaying])

  function persistAnchors(next: Record<string, string[]>) {
    setAnchorsByProject(next)
    try { window.localStorage.setItem(ANCHOR_STORAGE_KEY, JSON.stringify(next)) } catch { /* sólo sesión */ }
  }
  function toggleReplay() {
    if (replaying) { setReplaying(false); return }
    if (cursorRef.current >= 0.999) setCursor(0)
    setReplaying(true)
  }
  function anchorSelectedNode() {
    if (!selection || selection.kind === "edge") return
    const current = anchorsByProject[projectId] ?? []
    if (current.includes(selection.id)) return
    persistAnchors({ ...anchorsByProject, [projectId]: [...current, selection.id].slice(0, 24) })
  }
  function removeAnchor(id: string) {
    persistAnchors({ ...anchorsByProject, [projectId]: (anchorsByProject[projectId] ?? []).filter((item) => item !== id) })
  }
  function focusPulseEvent(event: HcuAnchoredEvent) {
    if (event.anchor === "none") return
    setView("3d")
    if (event.atomId) setSelection({ kind: "atom", id: event.atomId })
    else if (event.domainId) setSelection({ kind: "domain", id: event.domainId })
  }

  function resetFilters() {
    setQuery("")
    setDomainFilter("all")
    setEvidenceFilter("all")
  }

  function selectAccessibleRecord(nextSelection: Selection) {
    resetFilters()
    setView("3d")
    setSelection(nextSelection)
  }

  function relationshipName(edge: HcuEdge) {
    const sources = edge.sourceAtomIds.map((id) => atomNames.get(id) ?? id).join(" + ")
    const targets = edge.targetAtomIds.map((id) => atomNames.get(id) ?? id).join(" + ")
    return `${sources} ${edge.sign > 0 ? "→" : "⊣"} ${targets}`
  }

  return <div className="hcu-graph">
    <HcuAnalyticsOverview graph={graph} locale={locale} onSelectDomain={(id) => { setDomainFilter(id); setSelection({ kind: "domain", id }); setView("3d") }} />
    <div className="hcu-explorer-toolbar">
      <label className="hcu-search-field">
        <Search aria-hidden="true" />
        <span className="sr-only">{english ? "Search nodes and relationships" : "Buscar nodos y relaciones"}</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? "Search topics, nodes, sources…" : "Buscar temas, nodos o fuentes…"} />
      </label>
      <label className="hcu-evidence-select" htmlFor="hcu-evidence-filter">
        <span>{english ? "Relationship status" : "Estado de relaciones"}</span>
        <select id="hcu-evidence-filter" value={evidenceFilter} onChange={(event) => setEvidenceFilter(event.target.value as EvidenceFilter)}>
          <option value="all">{english ? "All statuses" : "Todos los estados"}</option>
          <option value="hypothesis">{english ? "Hypotheses" : "Hipótesis"}</option>
          <option value="other">{english ? "Other recorded statuses" : "Otros estados registrados"}</option>
        </select>
      </label>
      <div className="hcu-view-toggle" role="group" aria-label={english ? "Visualization mode" : "Modo de visualización"}>
        <button type="button" className={view === "3d" ? "is-active" : ""} aria-pressed={view === "3d"} onClick={() => setView("3d")}>{english ? "Unified 3D field" : "Campo 3D unificado"}</button>
        <button type="button" className={view === "records" ? "is-active" : ""} aria-pressed={view === "records"} onClick={() => setView("records")}>{english ? "Records" : "Registros"}</button>
      </div>
    </div>

    <div className="hcu-filter-row">
      <div className="hcu-domain-filters" role="group" aria-label={english ? "Filter by domain" : "Filtrar por dominio"}>
        <button type="button" className={domainFilter === "all" ? "hcu-filter-chip is-active" : "hcu-filter-chip"} aria-pressed={domainFilter === "all"} onClick={() => { setDomainFilter("all"); setSelection(graph.atoms[0] ? { kind: "atom", id: graph.atoms[0].id } : null) }}>{english ? "All domains" : "Todos los dominios"}</button>
        {graph.domains.map((domain, index) => <button type="button" key={domain.id} className={domainFilter === domain.id ? "hcu-filter-chip is-active" : "hcu-filter-chip"} style={{ "--domain-color": DOMAIN_COLORS[index % DOMAIN_COLORS.length] } as CSSProperties} aria-pressed={domainFilter === domain.id} onClick={() => { setDomainFilter(domain.id); setSelection({ kind: "domain", id: domain.id }); setView("3d") }}>{localized(domain.nameEs, domain.nameEn, english)}</button>)}
      </div>
      <div className="hcu-map-links">
        {hasActiveFilters && <button type="button" className="hcu-reset-button" onClick={resetFilters}>{english ? "Reset filters" : "Limpiar filtros"}</button>}
        <a href="/api/v1/hcu/graph" target="_blank" rel="noopener noreferrer">{english ? "Public source graph API" : "API del grafo público de origen"}<ArrowUpRight aria-hidden="true" /></a>
      </div>
    </div>

    <div className="hcu-map-status" aria-live="polite">
      <span><strong>{visibleAtoms.length}</strong> {english ? "of" : "de"} {graph.atoms.length} {english ? "nodes" : "nodos"}</span>
      <span><strong>{visibleEdges.length}</strong> {english ? "of" : "de"} {graph.edges.length} {english ? "relationships" : "relaciones"}</span>
      <span className="hcu-model-note">{english ? "Declared values · exploratory model" : "Valores declarados · modelo exploratorio"}</span>
    </div>

    <div className="hcu-explorer-grid">
      <div className="hcu-map-column">
        {graph.domains.length === 0 && graph.atoms.length === 0 ? <p className="empty-state" role="status">{english ? "No HCU records are available in this deployment yet. Nothing is shown in place of missing data." : "Aún no hay registros HCU disponibles en este despliegue. No se muestra nada en lugar de los datos faltantes."}</p> : view === "3d" ? <><Hcu3DCanvas graph={graph} visibleAtomIds={visibleAtomIdList} visibleEdgeIds={visibleEdgeIdList} domainFilter={domainFilter === "all" ? "" : domainFilter} selection={selection} locale={locale} onSelect={setSelection} onNavigateRecord={selectAccessibleRecord} pulse={pulseLayer} />{visibleAtoms.length === 0 && graph.atoms.length > 0 && <p className="empty-state" role="status">{english ? "No nodes match the active filters." : "Ningún nodo coincide con los filtros activos."} <button type="button" className="hcu-reset-button" onClick={resetFilters}>{english ? "Reset filters" : "Limpiar filtros"}</button></p>}</> : <div className="hcu-records-view">
          {graph.domains.map((domain, index) => {
            const atoms = graph.atoms.filter((atom) => atom.domainId === domain.id && (domainFilter === "all" || domainFilter === domain.id) && atomMatchesQuery(atom))
            if (!domainMatchesQuery(domain) && atoms.length === 0 && normalizedQuery) return null
            if (domainFilter !== "all" && domain.id !== domainFilter) return null
            return <article className="hcu-domain-card" key={domain.id} style={{ "--domain-color": DOMAIN_COLORS[index % DOMAIN_COLORS.length] } as CSSProperties}>
              <p className="eyebrow">{String(domain.sortOrder).padStart(2, "0")} / {english ? "DOMAIN" : "DOMINIO"}</p>
              <h3>{localized(domain.nameEs, domain.nameEn, english)}</h3>
              <p>{localized(domain.descriptionEs, domain.descriptionEn, english)}</p>
              {atoms.length ? <ul className="hcu-atom-list">{atoms.map((atom) => <li key={atom.id}>
                <button type="button" className="hcu-record-atom" onClick={() => { setSelection({ kind: "atom", id: atom.id }); setView("3d") }}>
                  <strong>{localized(atom.nameEs, atom.nameEn, english)}</strong><span>{localized(atom.descriptionEs, atom.descriptionEn, english)}</span>
                  <span className="hcu-record-scores">{english ? "Influence" : "Influencia"} {atom.influenceX} · {english ? "Risk" : "Riesgo"} {atom.riskY} · {english ? "Evidence" : "Evidencia"} {atom.evidenceZ}</span>
                </button>
              </li>)}</ul> : <p className="hcu-unmodeled-note">{english ? "Reference domain only; no modeled atoms or relationships yet." : "Dominio de referencia; aún no tiene átomos ni relaciones modeladas."}</p>}
            </article>
          })}
          {recordDomainCount === 0 && <p className="empty-state" role="status">{english ? "No records match the active filters." : "Ningún registro coincide con los filtros activos."} <button type="button" className="hcu-reset-button" onClick={resetFilters}>{english ? "Reset filters" : "Limpiar filtros"}</button></p>}
        </div>}
      </div>

      <aside className="hcu-inspector" aria-live="polite" aria-label={english ? "Selected map record" : "Registro seleccionado del mapa"}>
        <div className="hcu-inspector-topline"><span>{english ? "INSPECTOR" : "INSPECTOR"}</span><span>HCU / 01</span></div>
        {selectedAtom ? <>
          <p className="hcu-selection-kicker">{english ? "NODE · DECLARED INPUT" : "NODO · ENTRADA DECLARADA"}</p>
          <h3 className="hcu-inspector-title">{localized(selectedAtom.nameEs, selectedAtom.nameEn, english)}</h3>
          <p className="hcu-inspector-copy">{localized(selectedAtom.descriptionEs, selectedAtom.descriptionEn, english)}</p>
          {(() => { const level = getHcuSecurityLevel(selectedAtom); const state = HCU_SECURITY_LEVELS[level]; return <section className="hcu-inspector-security" style={{ "--hcu-state-color": state.color } as CSSProperties} aria-label={english ? "Security and gate status" : "Estado de seguridad y compuerta"}><div><span className="hcu-security-level">{level}</span><strong>{english ? state.labelEn : state.labelEs}</strong></div><p>{english ? "Isabella gate" : "Compuerta Isabella"}: {getHcuGateStatus(level, english)}</p><small>{selectedAtom.isProvisional ? (english ? "Provisional input · no verified source" : "Entrada provisional · sin fuente verificada") : (english ? "Declared record · provenance is not validation" : "Registro declarado · procedencia no equivale a validación")}</small></section> })()}
          <div className="hcu-status-row">
            <span className="hcu-status-tag">{selectedAtom.isProvisional ? english ? "Provisional" : "Provisional" : english ? "Declared" : "Declarado"}</span>
            {selectedAtom.isQuarantined && <span className="hcu-status-tag is-quarantined">{english ? "Quarantined" : "En cuarentena"}</span>}
            <span className="hcu-status-tag">{localized(domainById.get(selectedAtom.domainId)?.nameEs ?? "Dominio", domainById.get(selectedAtom.domainId)?.nameEn ?? "Domain", english)}</span>
          </div>
          <div className="hcu-meters">
            <Meter label={english ? "Influence" : "Influencia"} value={selectedAtom.influenceX} />
            <Meter label={english ? "Risk" : "Riesgo"} value={selectedAtom.riskY} />
            <Meter label={english ? "Declared evidence" : "Evidencia declarada"} value={selectedAtom.evidenceZ} />
          </div>
          <button type="button" className="button button-copper hcu-scenario-link" onClick={() => onUseAtom(selectedAtom.id)}>{english ? "Use as scenario input" : "Usar en el escenario"}<ArrowUpRight aria-hidden="true" /></button>
          <div className="hcu-related-list">
            <h4>{english ? "Related relationships" : "Relaciones relacionadas"}<span>{selectedAtomEdges.length}</span></h4>
            {selectedAtomEdges.length ? selectedAtomEdges.map((edge) => <button type="button" key={edge.id} className="hcu-related-link" onClick={() => setSelection({ kind: "edge", id: edge.id })}><span>{relationshipName(edge)}</span><small>{localizedEvidenceStatus(edge.evidenceStatus, english)}</small></button>) : <p>{english ? "No relationships are connected to this node yet." : "Aún no hay relaciones conectadas a este nodo."}</p>}
          </div>
        </> : selectedEdge ? <>
          <p className="hcu-selection-kicker">{english ? "RELATIONSHIP · HYPEREDGE" : "RELACIÓN · HIPERARISTA"}</p>
          <h3 className="hcu-inspector-title">{relationshipName(selectedEdge)}</h3>
          <p className="hcu-inspector-copy">{english ? "A declared relationship in the unified graph. Its source profile, direction and status do not establish causation or independent verification." : "Relación declarada en el grafo unificado. Su perfil de origen, dirección y estado no demuestran causalidad ni verificación independiente."}</p>
          <dl className="hcu-edge-detail-list">
            <div><dt>{english ? "Status" : "Estado"}</dt><dd>{localizedEvidenceStatus(selectedEdge.evidenceStatus, english)}</dd></div>
            <div><dt>{english ? "Weight" : "Peso"}</dt><dd>{selectedEdge.weight}</dd></div>
            <div><dt>{english ? "Direction" : "Dirección"}</dt><dd>{selectedEdge.sign > 0 ? english ? "Positive" : "Positiva" : english ? "Negative" : "Negativa"}</dd></div>
            <div><dt>{english ? "Delay" : "Rezago"}</dt><dd>{selectedEdge.delayYears} {english ? "years" : "años"}</dd></div>
            <div><dt>TQAF</dt><dd>{selectedEdge.tqafLevel ?? "—"}</dd></div>
          </dl>
          <div className="hcu-source-record"><span>{english ? "PROVENANCE" : "PROCEDENCIA"}</span><strong>{selectedEdge.sourceTitle ?? (english ? "No source title recorded" : "Sin título de fuente registrado")}</strong>
            {safeExternalUrl(selectedEdge.sourceUrl) ? <a href={safeExternalUrl(selectedEdge.sourceUrl) ?? undefined} target="_blank" rel="noopener noreferrer">{english ? "Open source" : "Abrir fuente"}<ArrowUpRight aria-hidden="true" /></a> : <p>{english ? "No public URL is recorded for this relationship." : "No se registró una URL pública para esta relación."}</p>}
          </div>
        </> : selectedDomain ? <>
          <p className="hcu-selection-kicker">{english ? "DOMAIN · REFERENCE AREA" : "DOMINIO · ÁREA DE REFERENCIA"}</p>
          <h3 className="hcu-inspector-title">{localized(selectedDomain.nameEs, selectedDomain.nameEn, english)}</h3>
          <p className="hcu-inspector-copy">{localized(selectedDomain.descriptionEs, selectedDomain.descriptionEn, english)}</p>
          <div className="hcu-domain-summary"><strong>{selectedDomainAtoms.length.toString().padStart(2, "0")}</strong><span>{english ? "modeled atoms" : "átomos modelados"}</span></div>
          {selectedDomainAtoms.length ? <div className="hcu-related-list"><h4>{english ? "Nodes in this domain" : "Nodos de este dominio"}</h4>{selectedDomainAtoms.map((atom) => <button type="button" key={atom.id} className="hcu-related-link" onClick={() => setSelection({ kind: "atom", id: atom.id })}><span>{localized(atom.nameEs, atom.nameEn, english)}</span><small>{english ? "Inspect node" : "Explorar nodo"}</small></button>)}</div> : <p className="hcu-unmodeled-note">{english ? "This is a documentary reference area. It has no quantified atoms or relationships and is excluded from the simulation." : "Es un área documental de referencia. No contiene átomos cuantificados ni relaciones, y está excluida de la simulación."}</p>}
        </> : <div className="hcu-inspector-empty"><span>HCU</span><p>{english ? "Select a domain, node, or relationship to inspect its definition and provenance." : "Selecciona un dominio, nodo o relación para explorar su definición y procedencia."}</p></div>}
      </aside>
    </div>

    {activity && <HcuPulsePanel
      locale={locale}
      loggedIn={loggedIn}
      anchored={anchored}
      nowMs={pulseNow}
      windowId={windowId}
      onWindow={setWindowId}
      cursor={cursor}
      onCursor={(value) => { setReplaying(false); setCursor(value) }}
      replaying={replaying}
      onReplay={toggleReplay}
      mode={pulseMode}
      onMode={setPulseMode}
      projects={activity.projects}
      projectId={projectId}
      onProject={setProjectId}
      manualAnchors={manualAnchors}
      anchorLabels={anchorLabels}
      selectedNodeId={selection && selection.kind !== "edge" ? selection.id : ""}
      onAnchorSelected={anchorSelectedNode}
      onRemoveAnchor={removeAnchor}
      onFocusEvent={focusPulseEvent}
      enabled={pulseOn}
      onEnabled={setPulseOn}
    />}

    <section className="hcu-edges" aria-labelledby="hcu-edges-title">
      <div className="hcu-section-heading hcu-relationships-heading"><div><p className="eyebrow">{english ? "RELATIONSHIP REGISTER" : "REGISTRO DE RELACIONES"}</p><h2 id="hcu-edges-title">{english ? "Trace the connections." : "Sigue cada conexión."}</h2></div><p>{english ? "Every edge retains its source profile, declared status, sign, weight, delay and provenance details." : "Cada arista conserva su perfil de origen, estado declarado, signo, peso, rezago y procedencia."}</p></div>
      {visibleEdges.length ? <div className="hcu-edge-list">{visibleEdges.map((edge) => <article className="hcu-edge-card" key={edge.id}>
        <button type="button" className="hcu-edge-select" onClick={() => { setSelection({ kind: "edge", id: edge.id }); setView("3d") }}><span>{relationshipName(edge)}</span><ArrowUpRight aria-hidden="true" /></button>
        <div className="hcu-edge-meta"><span>{english ? "Weight" : "Peso"} {edge.weight}</span><span>{english ? "Delay" : "Rezago"} {edge.delayYears} {english ? "years" : "años"}</span><span>{edge.tqafLevel ?? "TQAF —"}</span><span>{localizedEvidenceStatus(edge.evidenceStatus, english)}</span></div>
        <p>{english ? "Source" : "Fuente"}: {safeExternalUrl(edge.sourceUrl) ? <a href={safeExternalUrl(edge.sourceUrl) ?? undefined} target="_blank" rel="noopener noreferrer">{edge.sourceTitle ?? edge.sourceUrl}<ArrowUpRight aria-hidden="true" /></a> : edge.sourceTitle ?? (english ? "No source recorded" : "Sin fuente registrada")}</p>
      </article>)}</div> : <p className="empty-state">{english ? "No public relationships match these filters." : "Ninguna relación pública coincide con estos filtros."}</p>}
      <p className="hcu-trust-note">{english ? "Visible in the unified graph does not mean independently verified. Model values are declared inputs; synthetic federation links are hypotheses, and no score is a causal finding or impact measurement." : "Visible en el grafo unificado no significa verificado independientemente. Los valores son entradas declaradas; los vínculos federativos sintéticos son hipótesis, y ningún puntaje es un hallazgo causal ni una medición de impacto."}</p>
    </section>
  </div>
}
