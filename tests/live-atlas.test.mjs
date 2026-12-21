import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import { buildCanonReport, canonContentId, validateCanonReport } from "../lib/atlas/canon.ts"
import { classifyAtlasItem, repositoryRelationTags } from "../lib/atlas/classify.ts"
import { buildLiveAtlas, LIVE_ATLAS_SCHEMA, validateLiveAtlas } from "../lib/atlas/live-atlas.ts"
import { redactSecrets, redactValue, scanForSecrets } from "../lib/atlas/redact.ts"
import { ATLAS_EDGE_THRESHOLD, buildRelationGraph, validateRelationGraph } from "../lib/atlas/relate.ts"
import {
  ATLAS_CATEGORIES,
  VALID_FEDERATION_CODES as CANONICAL_FEDERATION_CODES_FOR_ATLAS,
  getAtlasCategory,
  validateAtlasTaxonomy,
} from "../lib/atlas/taxonomy.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const read = (path) => readFileSync(join(root, path), "utf8")
const catalog = JSON.parse(read("docs/encyclopedia/evidence/related-public-repositories.json"))
const archive = JSON.parse(read("data/archive/documentacion-total-tamv-online.v1.json"))

test("la taxonomía del atlas es coherente y mapea a federaciones canónicas", () => {
  assert.deepEqual(validateAtlasTaxonomy(), [])
  assert.ok(ATLAS_CATEGORIES.length >= 7)
  for (const category of ATLAS_CATEGORIES) {
    assert.ok(CANONICAL_FEDERATION_CODES_FOR_ATLAS.includes(category.federationCode), category.id)
    assert.ok(getAtlasCategory(category.id), category.id)
    assert.ok(category.keywords.length > 0, category.id)
  }
  const broken = ATLAS_CATEGORIES.map((category, index) =>
    index === 0 ? { ...category, federationCode: "F9" } : category,
  )
  assert.ok(validateAtlasTaxonomy(broken).some((error) => error.includes("federación desconocida")))
})

test("el clasificador determinista asigna categorías estables y con confianza acotada", () => {
  assert.equal(classifyAtlasItem({ name: "isabella engine" }).category, "sistemas-cognitivos")
  assert.equal(classifyAtlasItem({ name: "tamv core atlas" }).category, "conocimiento")
  assert.equal(classifyAtlasItem({ name: "heptafederate heart" }).category, "red-economia")
  assert.equal(classifyAtlasItem({ name: "tamvonline weboficial" }).category, "aplicaciones")

  const unknown = classifyAtlasItem({ name: "xyz" })
  assert.equal(unknown.category, "experimental")
  assert.equal(unknown.confidence, 0.3)
  assert.deepEqual(unknown.reasons, ["sin coincidencias"])

  const known = classifyAtlasItem({ name: "isabella engine" })
  assert.ok(known.confidence >= 0.4 && known.confidence <= 0.95)
  assert.equal(known.federationCode, "F5")
  assert.deepEqual(known, classifyAtlasItem({ name: "isabella engine" }))
  assert.ok(known.reasons.length > 0)
})

test("el grafo de relaciones usa umbral y es determinista", () => {
  const nodes = [
    { id: "a", label: "a", category: "conocimiento", tags: ["atlas", "docs"] },
    { id: "b", label: "b", category: "conocimiento", tags: ["atlas", "docs"] },
    { id: "c", label: "c", category: "aplicaciones", tags: ["other"] },
    { id: "d", label: "d", category: "red-economia", stack: ["next", "typescript"] },
    { id: "e", label: "e", category: "red-economia", stack: ["next", "typescript"] },
    { id: "f", label: "f", category: "red-economia", stack: ["next"] },
  ]
  const graph = buildRelationGraph(nodes)
  assert.equal(graph.threshold, ATLAS_EDGE_THRESHOLD)
  const ab = graph.edges.find((edge) => edge.from === "a" && edge.to === "b")
  assert.equal(ab?.weight, 4)
  assert.ok(ab.reasons.includes("tag:atlas"))
  assert.equal(graph.edges.some((edge) => edge.from === "a" && edge.to === "c"), false)
  assert.equal(graph.edges.find((edge) => edge.from === "d" && edge.to === "e")?.weight, 2)
  assert.equal(graph.edges.some((edge) => edge.from === "d" && edge.to === "f"), false, "una sola pila compartida no alcanza el umbral")
  assert.deepEqual(graph, buildRelationGraph(nodes))
  assert.deepEqual(validateRelationGraph(graph), [])

  const dangling = { ...graph, edges: [...graph.edges, { from: "a", to: "zz", type: "related", weight: 4, reasons: [] }] }
  assert.ok(validateRelationGraph(dangling).some((error) => error.includes("destino inexistente")))
  assert.deepEqual(repositoryRelationTags("OsoPanda1/tamv-core-atlas").includes("atlas"), true)
  assert.deepEqual(repositoryRelationTags("OsoPanda1/tamv-core-atlas").includes("tamv"), false)
})

test("la guarda de redacción detecta y neutraliza credenciales de forma idempotente", () => {
  const secret = `ghp_${"A".repeat(40)}`
  const text = `token=${secret}`
  const once = redactSecrets(text)
  assert.ok(once.total >= 1)
  assert.ok(once.hits["github-pat-classic"] >= 1)
  assert.equal(once.text.includes(secret), false)
  assert.ok(once.text.includes("[REDACTED:github-pat-classic]"))
  const twice = redactSecrets(once.text)
  assert.equal(twice.total, 0)
  assert.equal(twice.text, once.text)

  assert.equal(scanForSecrets({ a: secret }).hits, 1)
  assert.deepEqual(scanForSecrets({ a: secret }).kinds, ["github-pat-classic"])
  assert.equal(scanForSecrets({ a: "texto limpio" }).hits, 0)

  const redacted = redactValue({ name: "ok", nested: [secret] })
  assert.equal(redacted.hits, 1)
  assert.equal(JSON.stringify(redacted.value).includes(secret), false)
})

test("el reporte canónico detecta contradicciones y cúmulos sin elegir versión", () => {
  const documents = [
    { id: "a1", title: "Estatuto TAMV", textSha256: "a".repeat(64), textChars: 100, category: "gobernanza" },
    { id: "a2", title: "Estatuto TAMV", textSha256: "b".repeat(64), textChars: 200, category: "gobernanza" },
    { id: "b1", title: "Manual", textSha256: "c".repeat(64), textChars: 50, category: "formacion" },
    { id: "b2", title: "Manual", textSha256: "c".repeat(64), textChars: 50, category: "formacion" },
    { id: "c1", title: "Atlas único", textSha256: "d".repeat(64), textChars: 10, category: "conocimiento" },
  ]
  const report = buildCanonReport(documents, "2026-12-21T00:00:00.000Z")
  assert.equal(canonContentId("Estatuto TAMV · v2"), "estatuto-tamv")
  assert.equal(report.totalDocs, 5)
  assert.equal(report.totalTextChars, 410)
  assert.equal(report.contradictions.length, 1)
  assert.equal(report.contradictions[0].contentId, "estatuto-tamv")
  assert.equal(report.contradictions[0].entries.length, 2)
  assert.equal(report.clusters.some((cluster) => cluster.label === "formacion" && cluster.members.length === 2), true)
  assert.match(report.digest, /^sha256:[0-9a-f]{64}$/u)
  assert.deepEqual(validateCanonReport(report), [])
  assert.deepEqual(buildCanonReport(documents, "2026-12-21T00:00:00.000Z"), report)

  const broken = { ...report, totalDocs: report.totalDocs + 1 }
  assert.ok(validateCanonReport(broken).some((error) => error.startsWith("canon.totalDocs")))
})

test("el atlas vivo se construye sobre los registros reales y valida", () => {
  const build = () =>
    buildLiveAtlas({
      generatedAt: "2026-12-21T00:00:00.000Z",
      repositoryCatalog: catalog,
      archive,
      sources: {
        repositoryCatalog: "docs/encyclopedia/evidence/related-public-repositories.json",
        documentArchive: "data/archive/documentacion-total-tamv-online.v1.json",
        archiveRepository: archive.source.repository,
        archiveCommit: archive.source.commit,
      },
    })
  const atlas = build()
  assert.equal(atlas.schema, LIVE_ATLAS_SCHEMA)
  assert.deepEqual(validateLiveAtlas(atlas), [])
  assert.deepEqual(build(), atlas, "determinista para la misma entrada")

  assert.equal(atlas.summary.repositories, atlas.nodes.length)
  assert.equal(atlas.summary.formalRepositories, 8)
  assert.ok(atlas.summary.classifiedRepositories > 0)
  assert.ok(atlas.summary.edges > 0)
  assert.equal(atlas.summary.documents, archive.documents.length)
  assert.ok(atlas.summary.contradictions > 0)
  assert.equal(atlas.summary.secretHits, 0)
  assert.equal(new Set(atlas.nodes.map((node) => node.id)).size, atlas.nodes.length)
  for (const node of atlas.nodes) {
    assert.ok(getAtlasCategory(node.category), node.id)
    assert.equal(node.federationCode, getAtlasCategory(node.category).federationCode)
  }
  const atlasEdge = atlas.edges[0]
  assert.ok(atlasEdge.weight >= ATLAS_EDGE_THRESHOLD)
  assert.match(atlas.digest, /^sha256:[0-9a-f]{64}$/u)

  const tampered = { ...atlas, summary: { ...atlas.summary, repositories: atlas.summary.repositories + 1 } }
  assert.ok(validateLiveAtlas(tampered).some((error) => error.includes("summary.repositories")))
  const withSecret = {
    ...atlas,
    redaction: { scanned: 1, hits: 1, kinds: ["github-pat-classic"] },
    summary: { ...atlas.summary, secretHits: 1 },
  }
  assert.ok(validateLiveAtlas(withSecret).some((error) => error.includes("credencial")))
})

test("la ruta pública, la página y la guarda de publicación están cableadas", () => {
  assert.ok(existsSync(join(root, "app/api/public/atlas-live/route.ts")))
  assert.ok(existsSync(join(root, "lib/atlas/atlas-snapshot.ts")))
  assert.ok(existsSync(join(root, "components/knowledge/live-atlas-panel.tsx")))

  const route = read("app/api/public/atlas-live/route.ts")
  assert.match(route, /getLiveAtlasSnapshot/u)
  assert.match(route, /LIVE_ATLAS_INVALID/u)
  assert.match(route, /ETag/u)
  assert.match(route, /if-none-match/u)
  assert.match(route, /Access-Control-Allow-Origin/u)

  const snapshot = read("lib/atlas/atlas-snapshot.ts")
  assert.match(snapshot, /validateLiveAtlas/u)
  assert.match(snapshot, /archiveJson/u)

  const page = read("app/atlas/page.tsx")
  assert.match(page, /getLiveAtlasSnapshot/u)
  assert.match(page, /LiveAtlasPanel/u)
  assert.match(page, /id="atlas-vivo"/u)

  const panel = read("components/knowledge/live-atlas-panel.tsx")
  assert.match(panel, /aria-pressed/u)
  assert.match(panel, /No repository matches this filter/u)
})
