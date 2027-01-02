"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowUpRight, Orbit } from "lucide-react"
import type { Locale } from "@/lib/i18n"
import { CHAPTER_SLUGS, chapters, groups } from "@/components/encyclopedia/encyclopedia-library"

const COLLECTION_COLORS = ["#0c6a5f", "#2f6f9f", "#9a6a2f", "#6b4f9a"]
const CENTER = { x: 380, y: 300 }
const RING_RADII = [96, 156, 216, 276]

type PlacedChapter = {
  id: string
  title: string
  description: string
  slug: string
  groupIndex: number
  color: string
  x: number
  y: number
}

function placeChapters(): PlacedChapter[] {
  const placed: PlacedChapter[] = []
  groups.forEach((group, groupIndex) => {
    const ids = group.ids as readonly string[]
    const radius = RING_RADII[groupIndex] ?? RING_RADII[RING_RADII.length - 1]
    const start = -Math.PI / 2 + groupIndex * 0.55
    ids.forEach((id, index) => {
      const chapter = chapters.find((item) => item.id === id)
      if (!chapter) return
      const angle = start + (index / Math.max(1, ids.length)) * Math.PI * 2
      placed.push({
        id,
        title: chapter.title,
        description: chapter.description,
        slug: CHAPTER_SLUGS[id] ?? id,
        groupIndex,
        color: COLLECTION_COLORS[groupIndex % COLLECTION_COLORS.length],
        x: CENTER.x + Math.cos(angle) * radius,
        y: CENTER.y + Math.sin(angle) * radius * 0.86,
      })
    })
  })
  return placed
}

const PLACED = placeChapters()

export function ChapterConstellation({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [activeId, setActiveId] = useState<string>("00")
  const active = PLACED.find((chapter) => chapter.id === activeId) ?? PLACED[0]

  return <div className="chapter-constellation">
    <div className="chapter-constellation__head">
      <div>
        <p className="eyebrow"><Orbit size={15} aria-hidden="true" /> {english ? "CHAPTER CONSTELLATION" : "CONSTELACIÓN DE CAPÍTULOS"}</p>
        <h3>{english ? `${chapters.length} chapters, ${groups.length} orbits.` : `${chapters.length} capítulos, ${groups.length} órbitas.`}</h3>
        <p>{english ? "Each orbit is a thematic collection. Select a node to read its scope, or open it directly in the online reader." : "Cada órbita es una colección temática. Selecciona un nodo para leer su alcance o ábrelo directamente en el lector en línea."}</p>
      </div>
      <div className="chapter-constellation__legend" aria-label={english ? "Thematic collections" : "Colecciones temáticas"}>
        {groups.map((group, index) => <span key={group.id}>
          <i style={{ background: COLLECTION_COLORS[index % COLLECTION_COLORS.length] }} />
          {english ? group.titleEn : group.titleEs} <b>{group.ids.length}</b>
        </span>)}
      </div>
    </div>

    <div className="chapter-constellation__body">
      <svg className="chapter-constellation__map" viewBox="0 0 760 600" role="img" aria-label={english ? `Orbital map of the ${chapters.length} encyclopedia chapters grouped in ${groups.length} thematic collections` : `Mapa orbital de los ${chapters.length} capítulos de la enciclopedia agrupados en ${groups.length} colecciones temáticas`}>
        <defs>
          <radialGradient id="chapter-constellation-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0c6a5f" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0c6a5f" stopOpacity="0.15" />
          </radialGradient>
        </defs>
        {RING_RADII.map((radius, index) => <ellipse
          key={radius}
          className="chapter-constellation__ring"
          cx={CENTER.x}
          cy={CENTER.y}
          rx={radius}
          ry={radius * 0.86}
          fill="none"
          stroke={COLLECTION_COLORS[index % COLLECTION_COLORS.length]}
          strokeOpacity="0.34"
          strokeWidth="1.2"
          strokeDasharray="3 7"
        />)}
        <circle cx={CENTER.x} cy={CENTER.y} r="46" fill="url(#chapter-constellation-core)" />
        <circle cx={CENTER.x} cy={CENTER.y} r="46" fill="none" stroke="#0c6a5f" strokeOpacity="0.55" strokeWidth="1.4" />
        <text x={CENTER.x} y={CENTER.y - 4} textAnchor="middle" className="chapter-constellation__core-title">TAMV</text>
        <text x={CENTER.x} y={CENTER.y + 14} textAnchor="middle" className="chapter-constellation__core-sub">{english ? `${chapters.length} CHAPTERS` : `${chapters.length} CAPÍTULOS`}</text>
        {PLACED.map((chapter) => {
          const isActive = chapter.id === activeId
          return <a
            key={chapter.id}
            href={`/enciclopedia/${chapter.slug}?lang=${locale}`}
            className={"chapter-constellation__node" + (isActive ? " is-active" : "")}
            onMouseEnter={() => setActiveId(chapter.id)}
            onFocus={() => setActiveId(chapter.id)}
            aria-label={`${chapter.id} · ${chapter.title}`}
          >
            <circle cx={chapter.x} cy={chapter.y} r={isActive ? 19 : 15} fill={chapter.color} fillOpacity={isActive ? 0.95 : 0.78} stroke="#ffffff" strokeWidth={isActive ? 2.4 : 1.2} />
            <text x={chapter.x} y={chapter.y + 4} textAnchor="middle" className="chapter-constellation__node-label">{chapter.id}</text>
          </a>
        })}
      </svg>

      <aside className="chapter-constellation__caption" aria-live="polite">
        <p className="eyebrow">{english ? "CHAPTER" : "CAPÍTULO"} {active.id}</p>
        <h4>{active.title}</h4>
        <p>{active.description}</p>
        <Link className="text-link" href={`/enciclopedia/${active.slug}?lang=${locale}`}>{english ? "Read chapter online" : "Leer capítulo en línea"} <ArrowUpRight aria-hidden="true" /></Link>
        <p className="chapter-constellation__note">{english ? "The map is a reading aid: it groups the canonical chapters by the same thematic collections used by the library below." : "El mapa es una ayuda de lectura: agrupa los capítulos canónicos con las mismas colecciones temáticas que usa la biblioteca de abajo."}</p>
      </aside>
    </div>
  </div>
}
