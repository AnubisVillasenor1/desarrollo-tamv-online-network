import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8")

test("homepage progressive-reveal allowlist preserves the contextual media section", () => {
  const css = read("app/globals.css")
  const site = read("components/tamv-institutional-site.tsx")
  const media = read("components/tamv-section-media.tsx")
  const map = read("components/tamv-mind-map.tsx")

  assert.match(
    css,
    /main#contenido\s*>\s*:not\(\.tamv-onboarding\):not\(\.tamv-deep-dive\):not\(\.sovereign-hero\):not\(\.sovereign-workspace\):not\(\.tamv-hero-banner\):not\(\.home-extras-disclosure\):not\(\[data-tamv-mind-map="governance"\]\):not\(\[data-media-area="home"\]\):not\(\.tamv-briefing\):not\(\.tamv-principles\):not\(\.tamv-mcp-spotlight\):not\(\.tamv-vertical-selector\):not\(\.hcu-launch-section\):not\(\.tamv-sandbox\):not\(\[aria-labelledby="tamv-visual-systems-title"\]\)\s*\{\s*display:\s*none\s*!important;\s*\}/,
    "the homepage visibility selector must preserve the hero, manifesto bridge, opt-in disclosure, governance map, contextual media section and explicit entry sections",
  )
  assert.match(
    site,
    /<TamvMindMap\s+mapId="governance"\s+locale=\{locale\}\s*\/>/,
    "the institutional homepage must mount the governance map",
  )
  assert.match(
    map,
    /data-tamv-mind-map=\{mapId\}/,
    "each mind map must expose its stable map ID to the homepage visibility policy",
  )
  assert.match(
    site,
    /<TamvSectionMedia\s+area="home"\s+locale=\{locale\}\s*\/>/,
    "the institutional homepage must mount exactly its home-scoped media component",
  )
  assert.match(
    media,
    /data-media-area=\{area\}/,
    "each media section must expose its stable area for the visibility policy",
  )
})

test("homepage keeps one assigned image slot and one assigned video slot", () => {
  const media = read("components/tamv-section-media.tsx")
  const slotRecords = media.match(/\{ id: "(?:IMG|VID)-\d{2}", kind: "(?:image|video)", area: "[^"]+",[^}]*\}/g) ?? []
  const homeSlots = slotRecords.filter((slot) => /\barea: "home"/.test(slot))

  assert.equal(homeSlots.length, 2, "the homepage must retain exactly two assigned media slots")
  assert.ok(homeSlots.some((slot) => /id: "IMG-04"/.test(slot)), "the institutional homepage image slot must remain assigned")
  assert.ok(homeSlots.some((slot) => /id: "VID-01"/.test(slot)), "the institutional homepage video slot must remain assigned")
})

test("homepage media distinguishes verified assets from pending editorial resources", () => {
  const media = read("components/tamv-section-media.tsx")
  assert.match(media, /Verified assets appear beside the topic they support/)
  assert.match(media, /Los activos verificables aparecen junto al tema que ilustran/)
  assert.match(media, /remain marked as pending rather than being represented as real/)
  assert.match(media, /permanecen marcadas como pendientes/)
  assert.match(media, /Editorial status: pending asset and rights review/)
  assert.match(media, /Estado editorial: recurso pendiente y revisión de derechos/)
})

test("conceptual artwork is not labeled as a real record, screenshot, ORCID identity or verification result", () => {
  const media = read("components/tamv-section-media.tsx")
  assert.match(media, /Diagrama conceptual de investigación reproducible; no es una ficha ni una captura de datos reales/)
  assert.match(media, /Conceptual human-oversight diagram relevant to Isabella; it is not a product screenshot/)
  assert.match(media, /no sustituye la infografía del Método 4L/)
  assert.match(media, /no representa un resultado TPVA real ni un recibo firmado/)
  assert.match(media, /no representa registros ORCID reales/)
  assert.doesNotMatch(media, /Captura de ficha de investigación con referencias verificables/)
  assert.doesNotMatch(media, /Real verification screenshot; never fabricate statuses or results/)
})
