"use client"

import { useMemo, useState } from "react"
import { ArrowUpRight, Blocks, Code2, Layers3, Search, ShieldCheck, Wrench } from "lucide-react"
import styles from "./marketplace-catalog.module.css"

export type MarketplaceCategory = "all" | "tools" | "skills" | "apis" | "modules" | "extensions"

export type MarketplaceItem = {
  id: string
  name: string
  category: Exclude<MarketplaceCategory, "all">
  description: string
  version?: string
  classification?: string
  details: readonly string[]
  href?: string
}

const categoryMeta: Record<Exclude<MarketplaceCategory, "all">, { es: string; en: string; icon: typeof Wrench }> = {
  tools: { es: "Herramientas", en: "Tools", icon: Wrench },
  skills: { es: "Skills", en: "Skills", icon: Layers3 },
  apis: { es: "APIs", en: "APIs", icon: Code2 },
  modules: { es: "Apps y módulos", en: "Apps & modules", icon: Blocks },
  extensions: { es: "Extensiones", en: "Extensions", icon: Blocks },
}

const categories: MarketplaceCategory[] = ["all", "tools", "skills", "apis", "modules", "extensions"]

export function MarketplaceCatalog({ items, locale }: { items: MarketplaceItem[]; locale: "es" | "en" }) {
  const english = locale === "en"
  const [activeCategory, setActiveCategory] = useState<MarketplaceCategory>("all")
  const [query, setQuery] = useState("")
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(locale)
    return items.filter((item) => {
      const categoryMatches = activeCategory === "all" || item.category === activeCategory
      const searchable = [item.name, item.id, item.description, item.classification, ...item.details]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase(locale)
      return categoryMatches && (!normalizedQuery || searchable.includes(normalizedQuery))
    })
  }, [activeCategory, items, locale, query])

  return <div className={styles.catalog}>
    <div className={styles.controls}>
      <label className={styles.search}>
        <Search aria-hidden="true" />
        <span className="sr-only">{english ? "Search the catalog" : "Buscar en el catálogo"}</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" maxLength={120} placeholder={english ? "Search tools, APIs, modules…" : "Buscar herramientas, APIs, módulos…"} />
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
    </div>

    <p className={styles.resultCount} role="status" aria-live="polite">
      {english ? `${filteredItems.length} catalog entries` : `${filteredItems.length} elementos en el catálogo`}
    </p>

    {filteredItems.length ? <div className={styles.grid}>
      {filteredItems.map((item) => {
        const Icon = categoryMeta[item.category].icon
        return <article key={`${item.category}:${item.id}`} className={styles.card}>
          <div className={styles.cardTop}>
            <span className={styles.kind}><Icon aria-hidden="true" />{categoryMeta[item.category][locale]}</span>
            {item.version && <span className={styles.version}>v{item.version}</span>}
          </div>
          <h3>{item.name}</h3>
          <p className={styles.description}>{item.description}</p>
          <div className={styles.status}><ShieldCheck aria-hidden="true" /><span>{english ? "Catalogued · availability not confirmed" : "Catalogado · disponibilidad no confirmada"}</span></div>
          <details className={styles.details}>
            <summary>{english ? "View record details" : "Ver detalles del registro"}</summary>
            <dl>
              <div><dt>{english ? "Identifier" : "Identificador"}</dt><dd>{item.id}</dd></div>
              {item.classification && <div><dt>{english ? "Classification" : "Clasificación"}</dt><dd>{item.classification}</dd></div>}
              {item.details.map((detail) => <div key={detail}><dt>{english ? "Declared detail" : "Detalle declarado"}</dt><dd>{detail}</dd></div>)}
            </dl>
            {item.href && <a href={item.href}>{english ? "Open related section" : "Abrir sección relacionada"}<ArrowUpRight aria-hidden="true" /></a>}
          </details>
        </article>
      })}
    </div> : <div className={styles.empty}>
      <Search aria-hidden="true" />
      <p>{english ? "No entries match this search." : "No hay elementos que coincidan con la búsqueda."}</p>
      <button type="button" onClick={() => { setQuery(""); setActiveCategory("all") }}>{english ? "Clear filters" : "Quitar filtros"}</button>
    </div>}
  </div>
}
