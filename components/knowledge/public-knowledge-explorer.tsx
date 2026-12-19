"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Activity, ArrowUpRight, BookOpen, Database, FileSearch, GitBranch, Layers3, Network, RefreshCw, Search, ShieldCheck } from "lucide-react"
import type { Locale } from "@/lib/i18n"
import { KnowledgeGraph3D } from "@/components/knowledge/knowledge-graph-3d"

type GraphNode = {
  "@id": string
  "@type": string
  name?: string
  description?: string
  url?: string
  status?: string
  limitation?: string
  [key: string]: unknown
}
type GraphRelation = GraphNode & { subject?: string; predicate?: string; object?: string }
type RelatedGraphRecord = { relation: GraphRelation; target: GraphNode; direction: "out" | "in" }
type PublicGraph = { snapshotDate?: string | null; nodeCount: number; relationCount: number; "@graph": GraphNode[] }
type Layer = { type: string; labelEs: string; labelEn: string; detailEs: string; detailEn: string }

const layers: Layer[] = [
  { type: "tamv:Claim", labelEs: "Afirmaciones", labelEn: "Claims", detailEs: "Estado, fuente y limitaciones", detailEn: "Status, source and limitations" },
  { type: "tamv:BibliographicRecord", labelEs: "Bibliografía", labelEn: "Bibliography", detailEs: "Metadatos de investigación", detailEn: "Research metadata" },
  { type: "tamv:RepositoryRecord", labelEs: "Repositorios", labelEn: "Repositories", detailEs: "Catálogo, no prueba de integración", detailEn: "Catalogue, not proof of integration" },
  { type: "tamv:ExternalDiscoveryRecord", labelEs: "Fuentes descubiertas", labelEn: "Discovered sources", detailEs: "Registros de descubrimiento público", detailEn: "Public discovery records" },
  { type: "tamv:HcuModel", labelEs: "Modelos HCU", labelEn: "HCU models", detailEs: "Semillas con estado explícito", detailEn: "Seeds with explicit status" },
  { type: "tamv:HcuAtom", labelEs: "Átomos HCU", labelEn: "HCU atoms", detailEs: "Hipótesis, no mediciones", detailEn: "Hypotheses, not measurements" },
  { type: "tamv:InternalSource", labelEs: "Fuentes internas", labelEn: "Internal sources", detailEs: "Documentación y procedencia", detailEn: "Documentation and provenance" },
  { type: "tamv:ExternalReference", labelEs: "Referencias externas", labelEn: "External references", detailEs: "Enlaces y metadatos citables", detailEn: "Citable links and metadata" },
]

const labels: Record<string, { es: string; en: string }> = {
  "tamv:Claim": { es: "Afirmación", en: "Claim" },
  "tamv:InternalSource": { es: "Fuente interna", en: "Internal source" },
  "tamv:ExternalReference": { es: "Referencia externa", en: "External reference" },
  "tamv:RepositoryRecord": { es: "Repositorio", en: "Repository" },
  "tamv:ExternalDiscoveryRecord": { es: "Fuente descubierta", en: "Discovered source" },
  "tamv:BibliographicRecord": { es: "Registro bibliográfico", en: "Bibliographic record" },
  "tamv:HcuModel": { es: "Modelo HCU", en: "HCU model" },
  "tamv:HcuDomain": { es: "Dominio HCU", en: "HCU domain" },
  "tamv:HcuAtom": { es: "Átomo HCU", en: "HCU atom" },
  "tamv:HcuHypothesisEdge": { es: "Relación HCU", en: "HCU relationship" },
}

function scalarText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value)
  if (Array.isArray(value)) return value.map(scalarText).join(" ")
  return ""
}
function displayType(type: string, english: boolean) {
  return labels[type]?.[english ? "en" : "es"] ?? type.replace("tamv:", "").replace(/([a-z])([A-Z])/g, "$1 $2")
}
function relationLabel(predicate: string | undefined, english: boolean) {
  const raw = predicate?.split("#").pop() ?? "relation"
  const map: Record<string, { es: string; en: string }> = {
    supportedBy: { es: "respaldada por", en: "supported by" },
    cataloguedBy: { es: "catalogada por", en: "catalogued by" },
    definedBy: { es: "definido por", en: "defined by" },
    partOfModel: { es: "parte del modelo", en: "part of model" },
    belongsToDomain: { es: "pertenece al dominio", en: "belongs to domain" },
    hasSourceAtom: { es: "átomo de origen", en: "source atom" },
    hasTargetAtom: { es: "átomo de destino", en: "target atom" },
  }
  return map[raw]?.[english ? "en" : "es"] ?? raw
}

export function PublicKnowledgeExplorer({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [graph, setGraph] = useState<PublicGraph | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [selectedId, setSelectedId] = useState("")
  const [reload, setReload] = useState(0)
  const [view, setView] = useState<"3d" | "list">("3d")

  const loadGraph = useCallback(async (signal: AbortSignal) => {
    setLoading(true)
    setError("")
    try {
      const response = await fetch("/api/public/knowledge-graph", { headers: { Accept: "application/ld+json" }, signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const payload = await response.json() as PublicGraph
      if (!Array.isArray(payload["@graph"]) || typeof payload.nodeCount !== "number" || typeof payload.relationCount !== "number") {
        throw new Error("Invalid graph response")
      }
      setGraph(payload)
      setSelectedId((current) => current && payload["@graph"].some((node) => node["@id"] === current) ? current : (payload["@graph"].find((node) => node["@type"] === "tamv:Claim")?.["@id"] ?? payload["@graph"][0]?.["@id"] ?? ""))
    } catch (cause) {
      if (signal.aborted || (cause instanceof Error && cause.name === "AbortError")) return
      setError(english ? "The public graph could not be loaded. The deployment or its source registers may not be available yet." : "No fue posible cargar el grafo público. El despliegue o sus registros fuente pueden no estar disponibles todavía.")
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [english])

  useEffect(() => {
    const controller = new AbortController()
    void loadGraph(controller.signal)
    return () => controller.abort()
  }, [loadGraph, reload])

  const graphNodes = useMemo(() => (graph?.["@graph"] ?? []).filter((node) => node["@type"] !== "tamv:KnowledgeRelation"), [graph])
  const relations = useMemo(() => (graph?.["@graph"] ?? []).filter((node) => node["@type"] === "tamv:KnowledgeRelation") as GraphRelation[], [graph])
  const nodeById = useMemo(() => new Map(graphNodes.map((node) => [node["@id"], node])), [graphNodes])
  const selected = selectedId ? nodeById.get(selectedId) : undefined
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(english ? "en" : "es")
    return graphNodes.filter((node) => {
      if (typeFilter !== "all" && node["@type"] !== typeFilter) return false
      if (!needle) return true
      return [node["@type"], ...Object.entries(node).filter(([key]) => !key.startsWith("@")).map(([, value]) => scalarText(value))]
        .join(" ").toLocaleLowerCase(english ? "en" : "es").includes(needle)
    })
  }, [graphNodes, query, typeFilter, english])
  const visibleNodes = filtered.slice(0, 120)
  const visibleRelations = useMemo(() => {
    const visibleIds = new Set(visibleNodes.map((node) => node["@id"]))
    return relations.filter((relation) => Boolean(relation.subject && relation.object && visibleIds.has(relation.subject) && visibleIds.has(relation.object)))
  }, [relations, visibleNodes])
  const related = useMemo(() => {
    if (!selected) return []
    return relations.flatMap<RelatedGraphRecord>((relation) => {
      if (relation.subject === selected["@id"] && relation.object) {
        const target = nodeById.get(relation.object)
        return target ? [{ relation, target, direction: "out" as const }] : []
      }
      if (relation.object === selected["@id"] && relation.subject) {
        const target = nodeById.get(relation.subject)
        return target ? [{ relation, target, direction: "in" as const }] : []
      }
      return []
    })
  }, [relations, selected, nodeById])

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const node of graphNodes) counts.set(node["@type"], (counts.get(node["@type"]) ?? 0) + 1)
    return counts
  }, [graphNodes])

  return <div className="knowledge-observatory">
    <section className="knowledge-observatory__hero" aria-labelledby="knowledge-observatory-title">
      <div className="knowledge-observatory__hero-copy">
        <p className="knowledge-observatory__eyebrow"><Network size={15} aria-hidden="true" /> {english ? "PUBLIC KNOWLEDGE INFRASTRUCTURE" : "INFRAESTRUCTURA PÚBLICA DE CONOCIMIENTO"}</p>
        <h2 id="knowledge-observatory-title">{english ? "Explore the connected knowledge layers" : "Explora las capas de conocimiento conectadas"}</h2>
        <p>{english ? "Search real, versioned public metadata and traverse explicit links between claims, sources, repositories, bibliography and HCU models." : "Busca metadatos públicos versionados y recorre relaciones explícitas entre afirmaciones, fuentes, repositorios, bibliografía y modelos HCU."}</p>
        <div className="knowledge-observatory__hero-actions">
          <a className="knowledge-action knowledge-action--light" href="/api/public/knowledge-graph" target="_blank" rel="noopener noreferrer">{english ? "Open JSON-LD API" : "Abrir API JSON-LD"} <ArrowUpRight size={15} aria-hidden="true" /></a>
          <Link className="knowledge-action knowledge-action--ghost" href="/enciclopedia">{english ? "Read the encyclopedia" : "Consultar la enciclopedia"} <BookOpen size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="knowledge-observatory__metrics" aria-live="polite">
        <div><span>{english ? "Nodes" : "Nodos"}</span><strong>{graph ? graph.nodeCount.toLocaleString(english ? "en-US" : "es-MX") : "—"}</strong></div>
        <div><span>{english ? "Relations" : "Relaciones"}</span><strong>{graph ? graph.relationCount.toLocaleString(english ? "en-US" : "es-MX") : "—"}</strong></div>
        <div><span>{english ? "Cutoff" : "Corte"}</span><strong>{graph?.snapshotDate ?? "—"}</strong></div>
      </div>
      <div className="knowledge-observatory__orb knowledge-observatory__orb--one" aria-hidden="true" />
      <div className="knowledge-observatory__orb knowledge-observatory__orb--two" aria-hidden="true" />
    </section>

    <div className="knowledge-observatory__integrity-note" role="note">
      <ShieldCheck size={19} aria-hidden="true" />
      <p>{english ? "Evidence boundary: catalogued does not mean audited; bibliographic metadata is not fully verified; the seven-domain HCU federation seed is synthetic/provisional and the legacy HCU seed is not applied to the database." : "Límite de evidencia: estar catalogado no significa estar auditado; los metadatos bibliográficos no están plenamente verificados; la semilla HCU de siete dominios es sintética/provisional y la semilla HCU histórica no está aplicada a la base de datos."}</p>
    </div>

    <section className="knowledge-observatory__layers" aria-label={english ? "Knowledge layers" : "Capas de conocimiento"}>
      {layers.map((layer) => {
        const count = typeCounts.get(layer.type) ?? 0
        return <button type="button" key={layer.type} className={typeFilter === layer.type ? "knowledge-layer-card is-active" : "knowledge-layer-card"} onClick={() => setTypeFilter((current) => current === layer.type ? "all" : layer.type)} aria-pressed={typeFilter === layer.type}>
          <span className="knowledge-layer-card__top"><Layers3 size={17} aria-hidden="true" /><strong>{count.toLocaleString(english ? "en-US" : "es-MX")}</strong></span>
          <span className="knowledge-layer-card__title">{english ? layer.labelEn : layer.labelEs}</span>
          <span className="knowledge-layer-card__detail">{english ? layer.detailEn : layer.detailEs}</span>
        </button>
      })}
    </section>

    <section className="knowledge-observatory__workspace" aria-label={english ? "Knowledge graph explorer" : "Explorador del grafo de conocimiento"}>
      <div className="knowledge-browser-panel">
        <div className="knowledge-browser-panel__heading">
          <div><p className="eyebrow">{english ? "INDEX / QUERY" : "ÍNDICE / CONSULTA"}</p><h3>{english ? "Browse graph records" : "Explorar registros del grafo"}</h3></div>
          <div className="knowledge-browser-panel__actions">
            <div className="knowledge-view-toggle" role="group" aria-label={english ? "Visualization mode" : "Modo de visualización"}>
              <button type="button" className={view === "3d" ? "is-active" : ""} aria-pressed={view === "3d"} onClick={() => setView("3d")}>{english ? "3D constellation" : "Constelación 3D"}</button>
              <button type="button" className={view === "list" ? "is-active" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>{english ? "List" : "Lista"}</button>
            </div>
            <button type="button" className="knowledge-icon-button" onClick={() => setReload((value) => value + 1)} disabled={loading} aria-label={english ? "Reload graph" : "Recargar grafo"} title={english ? "Reload graph" : "Recargar grafo"}><RefreshCw size={17} aria-hidden="true" /></button>
          </div>
        </div>
        <label className="knowledge-search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">{english ? "Search records" : "Buscar registros"}</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? "Search title, source, status, DOI, model…" : "Buscar título, fuente, estado, DOI, modelo…"} />
        </label>
        <label className="knowledge-filter">
          <span>{english ? "Record type" : "Tipo de registro"}</span>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">{english ? "All types" : "Todos los tipos"}</option>
            {Object.keys(labels).map((type) => <option key={type} value={type}>{displayType(type, english)}</option>)}
          </select>
        </label>
        <div className="knowledge-results-heading"><span>{english ? "Matching records" : "Registros coincidentes"}</span><strong>{filtered.length.toLocaleString(english ? "en-US" : "es-MX")}</strong></div>
        {loading && <p className="knowledge-state-message"><Activity size={17} aria-hidden="true" /> {english ? "Loading the public knowledge graph…" : "Cargando el grafo público de conocimiento…"}</p>}
        {!loading && error && <div className="knowledge-state-message knowledge-state-message--error"><p>{error}</p><button type="button" className="knowledge-action knowledge-action--dark" onClick={() => setReload((value) => value + 1)}>{english ? "Try again" : "Reintentar"}</button></div>}
        {!loading && !error && view === "3d" && <div className="knowledge-3d-panel">
          <KnowledgeGraph3D nodes={visibleNodes} relations={visibleRelations} selectedId={selectedId} onSelect={setSelectedId} locale={locale} />
          {filtered.length > visibleNodes.length && <p className="knowledge-list-cap">{english ? `The constellation shows the first 120 of ${filtered.length} results. Refine the search to narrow the field.` : `La constelación muestra los primeros 120 de ${filtered.length} resultados. Refina la búsqueda para reducir el campo.`}</p>}
          {filtered.length === 0 && <p className="knowledge-state-message">{english ? "No records match this query." : "Ningún registro coincide con la consulta."}</p>}
        </div>}
        {!loading && !error && view === "list" && <div className="knowledge-record-list">
          {visibleNodes.map((node) => <button type="button" key={node["@id"]} className={selectedId === node["@id"] ? "knowledge-record is-selected" : "knowledge-record"} onClick={() => setSelectedId(node["@id"])}>
            <span className="knowledge-record__type">{displayType(node["@type"], english)}</span>
            <strong>{node.name ?? node["@id"]}</strong>
            <span className="knowledge-record__meta">{node.status ? scalarText(node.status) : node["@type"]}</span>
            {node.limitation && <span className="knowledge-record__limitation">{scalarText(node.limitation)}</span>}
          </button>)}
          {filtered.length > visibleNodes.length && <p className="knowledge-list-cap">{english ? `Showing the first 120 of ${filtered.length} results. Refine the search to narrow the list.` : `Se muestran los primeros 120 de ${filtered.length} resultados. Refina la búsqueda para reducir la lista.`}</p>}
          {filtered.length === 0 && <p className="knowledge-state-message">{english ? "No records match this query." : "Ningún registro coincide con la consulta."}</p>}
        </div>}
      </div>

      <aside className="knowledge-inspector" aria-label={english ? "Selected record details" : "Detalles del registro seleccionado"}>
        {!selected ? <div className="knowledge-inspector__empty"><Database size={28} aria-hidden="true" /><h3>{english ? "Select a record" : "Selecciona un registro"}</h3><p>{english ? "Record metadata and explicit relationships will appear here." : "Aquí aparecerán los metadatos y las relaciones explícitas del registro."}</p></div> : <>
          <div className="knowledge-inspector__heading"><span className="knowledge-inspector__icon"><FileSearch size={19} aria-hidden="true" /></span><div><p className="eyebrow">{displayType(selected["@type"], english)}</p><h3>{selected.name ?? selected["@id"]}</h3></div></div>
          <p className="knowledge-inspector__id">{selected["@id"]}</p>
          {selected.description && <p className="knowledge-inspector__description">{scalarText(selected.description)}</p>}
          <dl className="knowledge-inspector__metadata">
            {Object.entries(selected).filter(([key, value]) => !key.startsWith("@") && !["name", "description", "url", "subject", "predicate", "object"].includes(key) && value !== null && value !== undefined && value !== "").slice(0, 16).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{scalarText(value)}</dd></div>)}
          </dl>
          {selected.url && <a className="knowledge-inspector__source-link" href={String(selected.url)} target="_blank" rel="noopener noreferrer">{english ? "Open source or repository" : "Abrir fuente o repositorio"} <ArrowUpRight size={15} aria-hidden="true" /></a>}
          {selected.limitation && <div className="knowledge-inspector__caveat"><ShieldCheck size={16} aria-hidden="true" /><p>{scalarText(selected.limitation)}</p></div>}
          <div className="knowledge-relations">
            <div className="knowledge-relations__heading"><div><p className="eyebrow">{english ? "CONNECTED RECORDS" : "REGISTROS CONECTADOS"}</p><h4>{english ? "Explicit relationships" : "Relaciones explícitas"}</h4></div><strong>{related.length}</strong></div>
            {related.length === 0 ? <p className="knowledge-relations__empty">{english ? "No explicit relations are registered for this record yet." : "Todavía no hay relaciones explícitas registradas para este elemento."}</p> : <ul>{related.slice(0, 80).map(({ relation, target, direction }) => <li key={relation["@id"]}><span>{direction === "out" ? relationLabel(relation.predicate, english) : english ? "linked from" : "vinculado desde"}</span><button type="button" onClick={() => setSelectedId(target["@id"])}>{target.name ?? target["@id"]} <ArrowUpRight size={13} aria-hidden="true" /></button></li>)}</ul>}
          </div>
        </>}
      </aside>
    </section>

    <div className="knowledge-observatory__footer-note"><GitBranch size={17} aria-hidden="true" /><p>{english ? "This view is a read-only projection of versioned repository registers. It does not assert that every listed system is connected in production, and it does not publish protected article full text." : "Esta vista es una proyección de solo lectura de registros versionados del repositorio. No afirma que todos los sistemas enumerados estén conectados en producción ni publica textos completos protegidos."}</p></div>
  </div>
}
