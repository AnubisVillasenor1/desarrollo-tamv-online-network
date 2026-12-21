import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"
import {
  buildKnowledgeGraph3DLayout,
  clampGraph3DZoom,
  cycleGraph3DNodeId,
  knowledgeTypeColor,
  pickGraph3DNode,
  projectGraph3DPoint,
} from "../lib/knowledge/graph-3d.ts"

const root = process.cwd()
const read = (path) => readFileSync(resolve(root, path), "utf8")

const nodes = [
  { "@id": "claim:1", "@type": "tamv:Claim", name: "Claim one" },
  { "@id": "claim:2", "@type": "tamv:Claim", name: "Claim two" },
  { "@id": "source:1", "@type": "tamv:InternalSource", name: "Source one" },
  { "@id": "repo:1", "@type": "tamv:RepositoryRecord", name: "Repo one" },
]
const relations = [
  { "@id": "rel:1", "@type": "tamv:KnowledgeRelation", subject: "claim:1", predicate: "tamv:supportedBy", object: "source:1" },
  { "@id": "rel:2", "@type": "tamv:KnowledgeRelation", subject: "claim:2", predicate: "tamv:cataloguedBy", object: "repo:1" },
  { "@id": "rel:3", "@type": "tamv:KnowledgeRelation", subject: "claim:1", predicate: "tamv:supportedBy", object: "missing:node" },
]

test("layout groups records by type into clusters and keeps only resolvable relations", () => {
  const layout = buildKnowledgeGraph3DLayout(nodes, relations)
  assert.equal(layout.nodes.length, 4)
  assert.equal(layout.edges.length, 2)
  assert.equal(layout.truncated, 0)
  assert.deepEqual(layout.clusters.map((cluster) => cluster.type), ["tamv:Claim", "tamv:RepositoryRecord", "tamv:InternalSource"])
  assert.equal(layout.clusters.find((cluster) => cluster.type === "tamv:Claim").count, 2)
  assert.ok(layout.edges.every((edge) => edge.source && edge.target))
  assert.ok(layout.nodes.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z)))
  assert.ok(layout.nodes.every((node) => node.orbit > 0 && node.radius > 0))
})

test("layout is deterministic and caps oversized graphs with an explicit truncation count", () => {
  const first = buildKnowledgeGraph3DLayout(nodes, relations)
  const second = buildKnowledgeGraph3DLayout(nodes, relations)
  assert.deepEqual(first.nodes.map((node) => [node.id, node.x, node.y, node.z]), second.nodes.map((node) => [node.id, node.x, node.y, node.z]))
  const capped = buildKnowledgeGraph3DLayout(nodes, relations, { maxNodes: 2 })
  assert.equal(capped.nodes.length, 2)
  assert.equal(capped.truncated, 2)
  assert.ok(capped.edges.every((edge) => capped.nodes.some((node) => node.id === edge.source) && capped.nodes.some((node) => node.id === edge.target)))
})

test("capping a large graph keeps connected records so relations survive the cut", () => {
  const many = [
    ...Array.from({ length: 6 }, (_, index) => ({ "@id": `bib:${index}`, "@type": "tamv:BibliographicRecord", name: `Bib ${index}` })),
    { "@id": "claim:1", "@type": "tamv:Claim", name: "Claim one" },
    { "@id": "source:1", "@type": "tamv:InternalSource", name: "Source one" },
  ]
  const links = [{ "@id": "rel:1", "@type": "tamv:KnowledgeRelation", subject: "claim:1", predicate: "tamv:supportedBy", object: "source:1" }]
  const capped = buildKnowledgeGraph3DLayout(many, links, { maxNodes: 2 })
  assert.deepEqual(capped.nodes.map((node) => node.id).sort(), ["claim:1", "source:1"])
  assert.equal(capped.edges.length, 1)
  assert.equal(capped.truncated, 6)
})

test("projection centers the origin, scales with zoom and stays finite", () => {
  const camera = { rx: 0, ry: 0, zoom: 1 }
  const viewport = { width: 800, height: 600 }
  const center = projectGraph3DPoint(0, 0, 0, camera, viewport, 10)
  assert.equal(center.x, 400)
  assert.equal(center.y, 300)
  assert.ok(center.radius > 0)
  const zoomed = projectGraph3DPoint(100, 0, 0, { ...camera, zoom: 2 }, viewport, 10)
  const base = projectGraph3DPoint(100, 0, 0, camera, viewport, 10)
  assert.ok(Math.abs(zoomed.x - 400) > Math.abs(base.x - 400))
  assert.ok(Number.isFinite(zoomed.perspective))
})

test("picking selects the closest node inside its hit radius and ignores distant points", () => {
  const screenNodes = [
    { id: "a", sx: 100, sy: 100, screenRadius: 8, depth: 0 },
    { id: "b", sx: 200, sy: 100, screenRadius: 8, depth: 0 },
  ]
  assert.equal(pickGraph3DNode(screenNodes, { x: 103, y: 102 }), "a")
  assert.equal(pickGraph3DNode(screenNodes, { x: 197, y: 100 }), "b")
  assert.equal(pickGraph3DNode(screenNodes, { x: 500, y: 500 }), null)
})

test("zoom clamp and keyboard cycling stay bounded and wrap", () => {
  assert.equal(clampGraph3DZoom(0.1), 0.55)
  assert.equal(clampGraph3DZoom(9), 2.6)
  assert.equal(clampGraph3DZoom(1.4), 1.4)
  assert.equal(cycleGraph3DNodeId(["a", "b", "c"], "c", 1), "a")
  assert.equal(cycleGraph3DNodeId(["a", "b", "c"], "a", -1), "c")
  assert.equal(cycleGraph3DNodeId(["a", "b"], null, 1), "a")
  assert.equal(cycleGraph3DNodeId([], "a", 1), null)
  assert.match(knowledgeTypeColor("tamv:Claim"), /^#[0-9a-f]{6}$/i)
})

test("3D constellation component is accessible, motion-safe and cleans up its listeners", () => {
  const component = read("components/knowledge/knowledge-graph-3d.tsx")
  assert.match(component, /role="img"/)
  assert.match(component, /tabIndex=\{0\}/)
  assert.match(component, /aria-live="polite"/)
  assert.match(component, /prefers-reduced-motion: reduce/)
  assert.match(component, /IntersectionObserver/)
  assert.match(component, /ResizeObserver/)
  assert.match(component, /visibilitychange/)
  assert.match(component, /releasePointerCapture/)
  assert.match(component, /pointerleave/)
  assert.match(component, /removeEventListener\("pointerleave", onPointerLeave\)/)
  assert.match(component, /removeEventListener\("wheel", onWheel\)/)
  assert.match(component, /No expresan distancia física, fuerza causal, verificación independiente ni resultados previstos/)
})

test("explorer, atlas and encyclopedia wire the 3D constellation and chapter map", () => {
  const explorer = read("components/knowledge/public-knowledge-explorer.tsx")
  assert.match(explorer, /import \{ KnowledgeGraph3D \}/)
  assert.match(explorer, /view === "3d"/)
  assert.match(explorer, /view === "list"/)
  assert.match(explorer, /visibleRelations/)
  assert.match(explorer, /<KnowledgeGraph3D nodes=\{visibleNodes\} relations=\{visibleRelations\}/)

  const constellation = read("components/knowledge/knowledge-constellation.tsx")
  assert.match(constellation, /fetch\("\/api\/public\/knowledge-graph"/)
  assert.match(constellation, /AbortController/)
  assert.match(constellation, /<KnowledgeGraph3D/)

  const atlas = read("app/atlas/page.tsx")
  assert.match(atlas, /import \{ KnowledgeConstellation \}/)
  assert.match(atlas, /<KnowledgeConstellation locale=\{locale\} \/>/)
  assert.match(atlas, /id="constelacion"/)

  const encyclopedia = read("app/enciclopedia/page.tsx")
  assert.match(encyclopedia, /import \{ ChapterConstellation \}/)
  assert.match(encyclopedia, /<ChapterConstellation locale=\{locale\} \/>/)

  const chapterMap = read("components/encyclopedia/chapter-constellation.tsx")
  assert.match(chapterMap, /CHAPTER_SLUGS/)
  assert.match(chapterMap, /groups\.forEach/)
  assert.match(chapterMap, /aria-label=/)
  assert.match(chapterMap, /onFocus=\{\(\) => setActiveId\(chapter\.id\)\}/)

  const styles = read("app/pearl.css")
  assert.match(styles, /\.knowledge-3d-stage/)
  assert.match(styles, /\.knowledge-constellation__head/)
  assert.match(styles, /\.chapter-constellation__map/)
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{ \.chapter-constellation__ring \{ animation: none; \} \}/)
})
