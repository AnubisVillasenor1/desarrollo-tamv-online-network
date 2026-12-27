"use client"

import { useMemo, useState } from "react"
import { ArrowUpRight, Blocks, Code2, Layers3, Package, Search, ShieldCheck, Wrench } from "lucide-react"
import type { MarketplaceCategory, MarketplaceEntry, MarketplaceStatus } from "@/lib/marketplace/catalog"
import styles from "./marketplace-catalog.module.css"

export type MarketplaceItem = MarketplaceEntry

const categoryMeta: Record<MarketplaceCategory, { es: string; en: string; icon: typeof Wrench }> = {
  skills: { es: "Skills", en: "Skills", icon: Layers3 },
  tools: { es: "Herramientas", en: "Tools", icon: Wrench },
  apis: { es: "APIs", en: "APIs", icon: Code2 },
  programs: { es: "Programas y servicios", en: "Programs & services", icon: Package },
  modules: { es: "Apps y módulos", en: "Apps & modules", icon: Blocks },
  extensions: { es: "Extensiones", en: "Extensions", icon: Blocks },
}

const statusMeta: Record<MarketplaceStatus, { es: string; en: string; hintEs: string; hintEn: string }> = {
  funcional: { es: "Funcional", en: "Functional", hintEs: "Código ejecutable en el repo con contrato y tests", hintEn: "Executable code in the repo with contract and tests" },
  parcial: { es: "Parcial", en: "Partial", hintEs: "Existe en el repo; despliegue o capacidades sin verificar por completo", hintEn: "Exists in the repo; deployment or capabilities not fully verified" },
  "fail-closed": { es: "Fail-closed", en: "Fail-closed", hintEs: "Bloqueado por diseño hasta cumplir condiciones; no vende", hintEn: "Blocked by design until conditions are met; not for sale" },
  declarado: { es: "Declarado", en: "Declared", hintEs: "Solo catalogado o documentado; sin ejecución verificada", hintEn: "Catalogued or documented only; no verified execution" },
}

const categories: Array<MarketplaceCategory | "all"> = ["all", "skills", "tools", "apis", "programs", "modules", "extensions"]
const statuses: Array<MarketplaceStatus | "all"> = ["all", "funcional", "parcial", "fail-closed", "declarado"]

export function MarketplaceCatalog({ items, locale }: { items: MarketplaceEntry[]; locale: "es" | "en" }) {
  const english = locale === "en"
  const [activeCategory, setActiveCategory] = useState<MarketplaceCategory | "all">("all")
  const [activeStatus, setActiveStatus] = useState<MarketplaceStatus | "all">("all")
  const [query, setQuery] = useState("")
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(locale)
    return items.filter((item) => {
      const categoryMatches = activeCategory === "all" || item.category === activeCategory
      const statusMatches = activeStatus === "all" || item.status === activeStatus
      const searchable = [
        item.name, item.id, item.descriptionEs, item.descriptionEn, item.classification,
        item.evidencePath, statusMeta[item.status][locale],
        item.price.kind === "defined" ? `${item.price.labelEs} ${item.price.labelEn}` : "",
        ...item.details,
      ].filter(Boolean).join(" ").toLocaleLowerCase(locale)
      return categoryMatches && statusMatches && (!normalizedQuery || searchable.includes(normalizedQuery))
    })
  }, [activeCategory, activeStatus, items, locale, query])

  return <div className={styles.catalog}>
    <div className={styles.controls}>
      <label className={styles.search}>
        <Search aria-hidden="true" />
        <span className="sr-only">{english ? "Search the catalog" : "Buscar en el catálogo"}</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" maxLength={120} placeholder={english ? "Search skills, tools, APIs, programs…" : "Buscar skills, herramientas, APIs, programas…"} />
      </label>
      <div className={styles.filters} role="group" aria-label={english ? "Filter by catalog category" : "Filtrar por categoría del catálogo"}>
        {categories.map((category) => {
          const label = category === "all" ? (english ? "Everything" : "Todo el catálogo") : categoryMeta[category][locale]
          const count = category === "all" ? items.length : items.filter((item) => item.category === category).length
          return <button key={category} type="button" className={activeCategory === category ? styles.filterActive : styles.filter} aria-pressed={activeCategory === category} onClick={() => setActiveCategory(category)}>
            {label}<span>{count}</span>
          </button>
        })}
      </div>
      <div className={styles.filters} role="group" aria-label={english ? "Filter by verified status" : "Filtrar por estado verificado"}>
        {statuses.map((status) => {
          const label = status === "all" ? (english ? "Any status" : "Cualquier estado") : statusMeta[status][locale]
          const count = status === "all" ? items.length : items.filter((item) => item.status === status).length
          return <button key={status} type="button" className={activeStatus === status ? styles.filterActive : styles.filter} aria-pressed={activeStatus === status} title={status === "all" ? undefined : statusMeta[status][english ? "hintEn" : "hintEs"]} onClick={() => setActiveStatus(status)}>
            {status !== "all" && <span className={`${styles.statusDot} ${styles[`status-${status}`]}`} aria-hidden="true" />}
            {label}<span>{count}</span>
          </button>
        })}
      </div>
    </div>

    <p className={styles.resultCount} role="status" aria-live="polite">
      {english ? `${filteredItems.length} catalog entries` : `${filteredItems.length} elementos en el catálogo`}
    </p>

    {filteredItems.length ? <div className={styles.grid}>
      {filteredItems.map((item) => {
        const Icon = categoryMeta[item.category].icon
        const priceLabel = item.price.kind === "defined"
          ? (english ? item.price.labelEn : item.price.labelEs)
          : (english ? "Price to be defined by Edwin" : "Precio por definir por Edwin")
        return <article key={item.id} className={styles.card}>
          <div className={styles.cardTop}>
            <span className={styles.kind}><Icon aria-hidden="true" />{categoryMeta[item.category][locale]}</span>
            {item.version && <span className={styles.version}>v{item.version}</span>}
          </div>
          <h3>{item.name}</h3>
          <p className={styles.description}>{english ? item.descriptionEn : item.descriptionEs}</p>
          <div className={styles.status}>
            <span className={`${styles.statusDot} ${styles[`status-${item.status}`]}`} aria-hidden="true" />
            <span><strong>{statusMeta[item.status][locale]}</strong> · {statusMeta[item.status][english ? "hintEn" : "hintEs"]}</span>
          </div>
          <p className={styles.price}><ShieldCheck aria-hidden="true" /><span>{priceLabel}</span></p>
          <details className={styles.details}>
            <summary>{english ? "View record details" : "Ver detalles del registro"}</summary>
            <dl>
              <div><dt>{english ? "Identifier" : "Identificador"}</dt><dd>{item.id}</dd></div>
              {item.classification && <div><dt>{english ? "Classification" : "Clasificación"}</dt><dd>{item.classification}</dd></div>}
              <div><dt>{english ? "Price" : "Precio"}</dt><dd>{priceLabel}{item.price.kind === "defined" ? ` · ${english ? "source" : "fuente"}: ${item.price.source}` : ""}</dd></div>
              <div><dt>{english ? "Monetization" : "Monetización"}</dt><dd>{english ? item.monetizationEn : item.monetizationEs}</dd></div>
              <div><dt>{english ? "Evidence in repo" : "Evidencia en el repo"}</dt><dd>{item.evidencePath}</dd></div>
              {item.details.map((detail) => <div key={detail}><dt>{english ? "Declared detail" : "Detalle declarado"}</dt><dd>{detail}</dd></div>)}
            </dl>
            <a href={item.href}>{english ? "Open related section" : "Abrir sección relacionada"}<ArrowUpRight aria-hidden="true" /></a>
          </details>
        </article>
      })}
    </div> : <div className={styles.empty}>
      <Search aria-hidden="true" />
      <p>{english ? "No entries match this search." : "No hay elementos que coincidan con la búsqueda."}</p>
      <button type="button" onClick={() => { setQuery(""); setActiveCategory("all"); setActiveStatus("all") }}>{english ? "Clear filters" : "Quitar filtros"}</button>
    </div>}
  </div>
}
