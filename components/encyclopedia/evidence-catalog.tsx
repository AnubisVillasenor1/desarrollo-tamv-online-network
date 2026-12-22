"use client"

import { useState } from "react"
import type { Catalog } from "@/lib/encyclopedia/catalog"
import { filterRecords } from "@/lib/encyclopedia/search"
import styles from "./evidence.module.css"

const empty = { query: "", status: "", tier: "", license: "" }
const tamv = "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/4fcf6051881c9d4dd26deb0b50f8201481b07e97/"

export function EvidenceCatalog({ catalog, english }: { catalog: Catalog; english: boolean }) {
  const [filters, setFilters] = useState(empty)
  const [limit, setLimit] = useState(6)
  const { citation, records } = catalog
  const matches = filterRecords(records, filters)
  function update(change: Partial<typeof empty>) {
    setFilters({ ...filters, ...change })
    setLimit(6)
  }
  function download() {
    const data = JSON.stringify({ citation, upstream: "OsoPanda1", filters, records: matches }, null, 2)
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob([data], { type: "application/json" }))
    link.download = "tamv-" + citation.date + ".json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return <section className={styles.panel} aria-labelledby="catalog-title">
    <small>OsoPanda1 / {citation.date} · v{citation.revision}</small>
    <h2 id="catalog-title">{english ? "Trace the evidence" : "Rastrea la evidencia"}</h2>
    <p>{english ? "E1 identifies a pinned source. E0 has no revision. Tests apply only to the named adaptation. Repository licenses are inventory labels, not permission to reuse files." : "E1 identifica una fuente fijada. E0 carece de revisión. Las pruebas cubren solo la adaptación indicada. La licencia registrada no autoriza por sí sola la reutilización."}</p>
    <div className={styles.controls}>
      <label>{english ? "Repository, path or hash" : "Repositorio, ruta o hash"}
        <input type="search" maxLength={120} value={filters.query} onChange={e => update({ query: e.target.value })} />
      </label>
      {(["status", "tier", "license"] as const).map(key => <label key={key}>
        {{ status: english ? "Evidence" : "Evidencia", tier: "IKES", license: english ? "License" : "Licencia" }[key]}
        <select value={filters[key]} onChange={e => update({ [key]: e.target.value })}>
          <option value="">{english ? "All" : "Todas"}</option>
          {[...new Set(records.flatMap(r => r[key]))].sort().map(value => <option key={value}>{value}</option>)}
        </select>
      </label>)}
    </div>
    <div className={styles.actions}>
      <strong role="status">{matches.length} / {records.length} {english ? "records" : "registros"}</strong>
      <button type="button" onClick={() => update(empty)}>{english ? "Reset" : "Restablecer"}</button>
      <button type="button" disabled={!matches.length} onClick={download}>{english ? "Export results" : "Exportar resultados"} · JSON</button>
    </div>
    <div className={styles.cards}>
      {matches.slice(0, limit).map(r => <article key={r.url}>
        <small>{r.tier} · {r.license}{r.fork && " · Fork"}</small>
        <h3><a href={r.url}>{r.name}{r.path && " / " + r.path}</a></h3>
        <p>{r.status.join(" · ")}</p>
        {r.target && <>
          <p>{r.target.endsWith("kernel-input.ts")
            ? (english ? "Guardian thresholds: advice only, no execution." : "Umbrales Guardian: solo orientación, sin ejecución.")
            : (english ? "ORION: section integrity and IKES E0/E1 only." : "ORION: solo integridad de secciones e IKES E0/E1.")}</p>
          <a href={tamv + r.target}>{r.target}</a>
        </>}
        {r.name === "ISABELLA-VERSION-TERMINUS-V6" && <p>{english ? "Proprietary · written permission required" : "Propietario · requiere permiso escrito"}</p>}
        {r.name === "isabella-ai-tina" && <p>{english ? "Hybrid license · review pending" : "Licencia híbrida · revisión pendiente"}</p>}
        {r.commit && <details><summary>{english ? "Revision" : "Revisión"} · {r.commit.slice(0, 8)}</summary>
          <code>{r.commit}</code>{r.sha256 && <p>SHA-256: <code>{r.sha256}</code></p>}
        </details>}
      </article>)}
    </div>
    {limit < matches.length && <button type="button" onClick={() => setLimit(limit + 12)}>{english ? "Show more" : "Mostrar más"}</button>}
    <details><summary>{english ? "Cite the TAMV project" : "Citar el proyecto TAMV"}</summary>
      TAMV Online Network · {citation.author} · <a href={"https://orcid.org/" + citation.orcid}>ORCID {citation.orcid}</a>
      <p>{english ? "Inventory" : "Inventario"} v{citation.revision} · {citation.date} · SHA-256: <code>{citation.snapshotSha256}</code></p>
    </details>
  </section>
}
