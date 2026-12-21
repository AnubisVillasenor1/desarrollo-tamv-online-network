"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Activity, ArrowUpRight, Network, RefreshCw } from "lucide-react"
import type { Locale } from "@/lib/i18n"
import { KnowledgeGraph3D } from "@/components/knowledge/knowledge-graph-3d"
import type { KnowledgeGraphNode, KnowledgeGraphRelation } from "@/lib/knowledge/graph-3d"

type PublicGraph = {
  snapshotDate?: string | null
  nodeCount: number
  relationCount: number
  "@graph": KnowledgeGraphNode[]
}

export function KnowledgeConstellation({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [graph, setGraph] = useState<PublicGraph | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selectedId, setSelectedId] = useState("")
  const [reload, setReload] = useState(0)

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
      setError(english ? "The public knowledge graph could not be loaded. The deployment or its source registers may not be available yet." : "No fue posible cargar el grafo público de conocimiento. El despliegue o sus registros fuente pueden no estar disponibles todavía.")
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [english])

  useEffect(() => {
    const controller = new AbortController()
    void loadGraph(controller.signal)
    return () => controller.abort()
  }, [loadGraph, reload])

  const nodes = graph ? graph["@graph"].filter((node) => node["@type"] !== "tamv:KnowledgeRelation") : []
  const relations = graph ? graph["@graph"].filter((node) => node["@type"] === "tamv:KnowledgeRelation") as KnowledgeGraphRelation[] : []

  return <div className="knowledge-constellation">
    <div className="knowledge-constellation__head">
      <div>
        <p className="eyebrow"><Network size={15} aria-hidden="true" /> {english ? "KNOWLEDGE CONSTELLATION · 3D" : "CONSTELACIÓN DE CONOCIMIENTO · 3D"}</p>
        <h3>{english ? "The public graph, seen as a field." : "El grafo público, visto como un campo."}</h3>
        <p>{english ? "Every node is a versioned public record and every line is an explicit relation from the JSON-LD graph. Clusters group records by type; geometry is a reading aid, not a measurement." : "Cada nodo es un registro público versionado y cada línea es una relación explícita del grafo JSON-LD. Los cúmulos agrupan registros por tipo; la geometría es una ayuda de lectura, no una medición."}</p>
      </div>
      <div className="knowledge-constellation__metrics" aria-live="polite">
        <div><span>{english ? "Nodes" : "Nodos"}</span><strong>{graph ? graph.nodeCount.toLocaleString(english ? "en-US" : "es-MX") : "—"}</strong></div>
        <div><span>{english ? "Relations" : "Relaciones"}</span><strong>{graph ? graph.relationCount.toLocaleString(english ? "en-US" : "es-MX") : "—"}</strong></div>
        <div><span>{english ? "Cutoff" : "Corte"}</span><strong>{graph?.snapshotDate ?? "—"}</strong></div>
      </div>
    </div>
    {loading && <p className="knowledge-state-message"><Activity size={17} aria-hidden="true" /> {english ? "Loading the public knowledge graph…" : "Cargando el grafo público de conocimiento…"}</p>}
    {!loading && error && <div className="knowledge-state-message knowledge-state-message--error">
      <p>{error}</p>
      <button type="button" className="knowledge-action knowledge-action--dark" onClick={() => setReload((value) => value + 1)}><RefreshCw size={15} aria-hidden="true" /> {english ? "Try again" : "Reintentar"}</button>
    </div>}
    {!loading && !error && graph && <KnowledgeGraph3D nodes={nodes} relations={relations} selectedId={selectedId} onSelect={setSelectedId} locale={locale} compact height={460} />}
    <div className="knowledge-constellation__foot">
      <p>{english ? "Read-only projection of versioned repository registers. Catalogued does not mean audited; the HCU federation seed is synthetic and provisional." : "Proyección de solo lectura de registros versionados del repositorio. Estar catalogado no significa estar auditado; la semilla HCU federativa es sintética y provisional."}</p>
      <Link className="text-link" href={`/multiverso?lang=${locale}`}>{english ? "Open the full knowledge explorer" : "Abrir el explorador completo de conocimiento"} <ArrowUpRight aria-hidden="true" /></Link>
    </div>
  </div>
}
