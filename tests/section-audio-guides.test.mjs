import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { SECTION_AUDIO_GUIDES, countRegisteredAudioGuides, findSectionAudioGuide } from "../lib/section-audio-guides.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
test("registers at least 40 bilingual section guides without duplicate routes", () => {
  const routes = Object.keys(SECTION_AUDIO_GUIDES)
  assert.ok(countRegisteredAudioGuides() >= 40)
  assert.equal(new Set(routes).size, routes.length)
  for (const [route, guide] of Object.entries(SECTION_AUDIO_GUIDES)) {
    assert.ok(route.startsWith("/"))
    assert.ok(guide.label.es.trim() && guide.label.en.trim())
    assert.ok(guide.es.length >= 120 && guide.es.length <= 700)
    assert.ok(guide.en.length >= 120 && guide.en.length <= 700)
    assert.match(guide.es, /^Guía /)
    assert.match(guide.en.slice(0, 80), /guide/i)
  }
})
test("normalizes trailing slashes and query strings and resolves dynamic records", () => {
  assert.equal(findSectionAudioGuide("/guia/"), SECTION_AUDIO_GUIDES["/guia"])
  assert.equal(findSectionAudioGuide("/guia?lang=en"), SECTION_AUDIO_GUIDES["/guia"])
  assert.equal(findSectionAudioGuide("/proyectos/mi-proyecto")?.label.es, "Ficha de proyecto")
  assert.equal(findSectionAudioGuide("/investigacion/tema")?.label.es, "Tema de investigación")
  assert.equal(findSectionAudioGuide("/citemesh/rooms/abc")?.label.es, "Sala en tiempo real")
  assert.equal(findSectionAudioGuide("/ruta-inexistente"), null)
  assert.equal(findSectionAudioGuide(null), null)
})
test("section audio uses chunked speech, stop controls and image descriptions", () => {
  const component = read("components/shared/section-audio-guide.tsx")
  assert.match(component, /splitNarration/)
  assert.match(component, /findSectionAudioGuide\(pathname\)/)
  assert.match(component, /variant === "image"|isImage/)
  assert.match(component, /Stop audio|Detener audio/)
  const media = read("components/tamv-section-media.tsx")
  assert.match(media, /import \{ SectionAudioGuide \}/)
  assert.match(media, /variant="image"/)
  assert.match(media, /asset\.altEn/)
  assert.match(media, /asset\.altEs/)
})
test("key institutional pages expose the registered orientation guide", () => {
  for (const path of ["app/origenes/page.tsx", "app/quienes-somos/page.tsx", "app/latamv/page.tsx"]) {
    assert.ok(existsSync(new URL(`../${path}`, import.meta.url)))
    assert.match(read(path), /registeredGuide/)
  }
  assert.match(read("components/shared/page-intro.tsx"), /<SectionAudioGuide[^>]*registeredGuide/)
})
