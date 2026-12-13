"use client"

import { useMemo, useState } from "react"
import { ArrowUpRight, CircleHelp, FileSearch, Scale } from "lucide-react"
import model from "@/data/seed/hcu-legal-reasoning-prototype.json"

type NodeRecord = (typeof model.nodes)[number]
type RelationRecord = (typeof model.relations)[number]

const relationColors: Record<string, string> = {
  challenges: "#4776a8",
  "evaluated-as": "#2f8a80",
  "compared-with": "#9b7b36",
  "normative-ground": "#8768a8",
  "standard-applied": "#8768a8",
  "judicial-response": "#b45f72",
  "supports-hypothesis": "#a56b45",
  "requires-verification": "#64748b",
}

function externalUrl(value: string | null) {
  if (!value) return null
  try {
    const parsed = new URL(value)
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null
  } catch {
    return null
  }
}

export function HcuLegalReasoningMap({ locale = "es" }: { locale?: "es" | "en" }) {
  const english = locale === "en"
  const [selectedNodeId, setSelectedNodeId] = useState<string>(model.nodes[9]?.id ?? model.nodes[0]?.id ?? "")
  const [selectedRelationId, setSelectedRelationId] = useState<string | null>(null)
  const nodes = model.nodes as NodeRecord[]
  const relations = model.relations as RelationRecord[]
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes])
  const positions = useMemo(() => {
    const cx = 400, cy = 300, rx = 278, ry = 210
    return new Map(nodes.map((node, index) => {
      const angle = (-Math.PI / 2) + (index / nodes.length) * Math.PI * 2
      return [node.id, { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry }]
    }))
  }, [nodes])
  const selectedNode = nodeById.get(selectedNodeId)
  const selectedRelation = relations.find((relation) => relation.id === selectedRelationId) ?? null
  const activeNodeIds = new Set(selectedRelation ? [selectedRelation.sourceId, selectedRelation.targetId] : selectedNode ? [selectedNode.id] : [])
  const relatedRelations = selectedNode ? relations.filter((relation) => relation.sourceId === selectedNode.id || relation.targetId === selectedNode.id) : []
  const label = (node: NodeRecord) => english ? node.labelEn : node.labelEs

  return <section className="section" aria-labelledby="hcu-legal-map-title">
    <div className="container">
      <div className="hcu-legal-heading">
        <div>
          <p className="eyebrow">{english ? "HCU · ARGUMENT STRUCTURE" : "HCU · ESTRUCTURA ARGUMENTAL"}</p>
          <h2 id="hcu-legal-map-title">{english ? model.titleEn : model.titleEs}</h2>
          <p>{english ? model.descriptionEn : model.descriptionEs}</p>
        </div>
        <div className="hcu-legal-status"><Scale size={18} aria-hidden="true" /><span>{english ? "Template · no case facts verified" : "Plantilla · sin hechos de caso verificados"}</span></div>
      </div>

      <div className="hcu-legal-legend" aria-label={english ? "Graph groups" : "Sectores del grafo"}>
        {model.groups.map((group) => <span key={group.id}><i style={{ background: group.color }} />{english ? group.labelEn : group.labelEs}</span>)}
      </div>

      <div className="hcu-legal-layout">
        <div className="hcu-legal-canvas-wrap">
          <svg className="hcu-legal-canvas" viewBox="0 0 800 620" role="img" aria-label={english ? "Interactive circular legal reasoning graph. Select a node or relation to inspect its meaning and source status." : "Grafo circular interactivo de razonamiento jurídico. Selecciona un nodo o relación para revisar su significado y estado de fuente."}>
            <defs><marker id="hcu-legal-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L6,3 z" fill="#8491a0" /></marker></defs>
            <circle cx="400" cy="300" r="240" fill="none" stroke="currentColor" strokeOpacity=".12" strokeDasharray="3 8" />
            {relations.map((relation) => {
              const from = positions.get(relation.sourceId), to = positions.get(relation.targetId)
              if (!from || !to) return null
              const selected = selectedRelationId === relation.id
              const related = activeNodeIds.has(relation.sourceId) || activeNodeIds.has(relation.targetId)
              return <line key={relation.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={relationColors[relation.type] ?? "#8491a0"} strokeWidth={selected ? 3.5 : related ? 2.3 : 1.2} strokeOpacity={selected || related || (!selectedNode && !selectedRelation) ? .88 : .22} markerEnd="url(#hcu-legal-arrow)" />
            })}
            {nodes.map((node) => {
              const point = positions.get(node.id)!
              const group = model.groups.find((item) => item.id === node.groupId)!
              const selected = selectedNodeId === node.id && !selectedRelation
              const nodeRelated = selectedRelation ? activeNodeIds.has(node.id) : selectedNode ? relatedRelations.some((relation) => relation.sourceId === node.id || relation.targetId === node.id) : true
              return <g key={node.id} role="button" tabIndex={0} aria-label={label(node)} aria-pressed={selected} onClick={() => { setSelectedNodeId(node.id); setSelectedRelationId(null) }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedNodeId(node.id); setSelectedRelationId(null) } }} style={{ cursor: "pointer", outline: "none" }}>
                <circle cx={point.x} cy={point.y} r={selected ? 18 : 13} fill={group.color} fillOpacity={nodeRelated ? .98 : .4} stroke={selected ? "currentColor" : "white"} strokeWidth={selected ? 3 : 1.2} />
                <text x={point.x} y={point.y + 31} textAnchor="middle" fontSize="11" fill="currentColor" opacity={nodeRelated ? 1 : .5}>{label(node).length > 25 ? label(node).slice(0, 23) + "…" : label(node)}</text>
              </g>
            })}
            <text x="400" y="294" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">HCU</text>
            <text x="400" y="314" textAnchor="middle" fontSize="10" fill="currentColor" opacity=".7">{english ? "traceable reasoning" : "razonamiento trazable"}</text>
          </svg>
          <p className="hcu-legal-canvas-note">{english ? "Circular position organizes reading; it does not encode chronology, causality, evidentiary weight or legal correctness." : "La posición circular organiza la lectura; no codifica cronología, causalidad, fuerza probatoria ni corrección jurídica."}</p>
        </div>

        <aside className="hcu-legal-inspector" aria-live="polite">
          {selectedRelation ? <>
            <p className="eyebrow">{english ? "RELATION INSPECTOR" : "INSPECTOR DE RELACIÓN"}</p>
            <h3>{english ? selectedRelation.labelEn : selectedRelation.labelEs}</h3>
            <p>{english ? "Typed relationship" : "Relación tipada"}: <strong>{selectedRelation.type}</strong></p>
            <p>{label(nodeById.get(selectedRelation.sourceId)!)} → {label(nodeById.get(selectedRelation.targetId)!)}</p>
            <div className="hcu-legal-evidence-state"><CircleHelp size={16} />{english ? "Template relation — no source passage attached" : "Relación de plantilla — sin pasaje fuente adjunto"}</div>
            <p>{english ? "A relation is not evidence of correctness. Attach the exact passage and review its meaning before treating it as a claim about a judgment." : "Una relación no demuestra que la conclusión sea correcta. Adjunta el pasaje exacto y revisa su significado antes de tratarla como afirmación sobre una sentencia."}</p>
            <button className="button button-outline" type="button" onClick={() => setSelectedRelationId(null)}>{english ? "Back to node" : "Volver al nodo"}</button>
          </> : selectedNode ? <>
            <p className="eyebrow">{english ? "NODE INSPECTOR" : "INSPECTOR DE NODO"}</p>
            <h3>{label(selectedNode)}</h3>
            <p><strong>{english ? "Type" : "Tipo"}:</strong> {selectedNode.kind}</p>
            <p>{english ? selectedNode.noteEn : selectedNode.noteEs}</p>
            <div className="hcu-legal-evidence-state"><FileSearch size={16} />{english ? "No primary-source passage attached" : "Sin pasaje de fuente primaria adjunto"}</div>
            <dl className="hcu-legal-source">
              <dt>{english ? "Document" : "Documento"}</dt><dd>{selectedNode.source.documentId ?? (english ? "Not linked" : "No vinculado")}</dd>
              <dt>{english ? "Page / section" : "Página / apartado"}</dt><dd>{selectedNode.source.page ?? selectedNode.source.paragraph ?? "—"}</dd>
              <dt>{english ? "Quoted passage" : "Pasaje citado"}</dt><dd>{selectedNode.source.quote ?? (english ? "Awaiting source review" : "Pendiente de revisión de fuente")}</dd>
              <dt>{english ? "Status" : "Estado"}</dt><dd>{selectedNode.status}</dd>
            </dl>
            {externalUrl(selectedNode.source.url) && <a href={externalUrl(selectedNode.source.url)!} target="_blank" rel="noopener noreferrer">{english ? "Open source" : "Abrir fuente"} <ArrowUpRight size={14} /></a>}
            <h4>{english ? "Relations and source passages" : "Relaciones y pasajes fuente"}</h4>
            {relatedRelations.length ? <ul className="hcu-legal-relation-list">{relatedRelations.map((relation) => <li key={relation.id}><button type="button" onClick={() => setSelectedRelationId(relation.id)}><span>{english ? relation.labelEn : relation.labelEs}</span><small>{nodeById.get(relation.sourceId) ? label(nodeById.get(relation.sourceId)!) : relation.sourceId} → {nodeById.get(relation.targetId) ? label(nodeById.get(relation.targetId)!) : relation.targetId}</small></button></li>)}</ul> : <p>{english ? "No linked relations." : "Sin relaciones vinculadas."}</p>}
          </> : null}
        </aside>
      </div>
      <div className="detail-note hcu-gap-note"><strong>{english ? "Methodological safeguards" : "Salvaguardas metodológicas"}</strong><span>{(english ? model.methodologicalRulesEn : model.methodologicalRules).join(" ")}</span></div>
    </div>
    <style jsx>{`
      .hcu-legal-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;margin-bottom:24px}
      .hcu-legal-heading h2{font-size:clamp(1.8rem,3vw,2.8rem);margin:.2rem 0 .75rem}
      .hcu-legal-heading p{max-width:820px;line-height:1.7}
      .hcu-legal-status{display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid #c6b8a3;border-radius:999px;font-size:.85rem;white-space:nowrap}
      .hcu-legal-legend{display:flex;flex-wrap:wrap;gap:10px 18px;margin:18px 0}
      .hcu-legal-legend span{display:inline-flex;align-items:center;gap:7px;font-size:.82rem}
      .hcu-legal-legend i{width:10px;height:10px;border-radius:50%;display:inline-block}
      .hcu-legal-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(280px,.8fr);gap:20px;align-items:start}
      .hcu-legal-canvas-wrap,.hcu-legal-inspector{border:1px solid var(--border,#d8dce2);border-radius:18px;background:var(--surface,#fff);padding:16px;min-width:0}
      .hcu-legal-canvas{display:block;width:100%;height:auto;min-height:340px;color:var(--foreground,#1e293b)}
      .hcu-legal-canvas g:focus-visible circle{stroke:#111827;stroke-width:4}
      .hcu-legal-canvas-note{font-size:.8rem;line-height:1.6;opacity:.78}
      .hcu-legal-inspector h3{font-size:1.25rem;margin:.3rem 0 1rem}
      .hcu-legal-inspector p{line-height:1.65}
      .hcu-legal-evidence-state{display:flex;gap:8px;align-items:center;padding:10px;border-radius:10px;background:#f7f2e9;color:#604c2c;font-size:.85rem;margin:14px 0}
      .hcu-legal-source{display:grid;grid-template-columns:110px minmax(0,1fr);gap:8px;font-size:.86rem}
      .hcu-legal-source dt{font-weight:700}.hcu-legal-source dd{margin:0;overflow-wrap:anywhere}
      .hcu-legal-relation-list{padding-left:0;list-style:none;display:grid;gap:8px}
      .hcu-legal-relation-list button{width:100%;text-align:left;border:1px solid var(--border,#d8dce2);border-radius:10px;background:transparent;padding:10px;cursor:pointer;color:inherit}
      .hcu-legal-relation-list span,.hcu-legal-relation-list small{display:block}.hcu-legal-relation-list small{opacity:.7;margin-top:5px}
      @media(max-width:900px){.hcu-legal-heading{display:block}.hcu-legal-status{display:inline-flex;white-space:normal;margin-top:10px}.hcu-legal-layout{grid-template-columns:1fr}.hcu-legal-canvas{min-height:260px}}
    `}</style>
  </section>
}
