import assert from "node:assert/strict"
import { existsSync, readFileSync, statSync } from "node:fs"
import { test } from "node:test"

import {
  SECTION_AUDIO_GUIDES,
  countRegisteredAudioGuides,
  findSectionAudioGuide,
} from "../lib/section-audio-guides.ts"

const root = new URL("../", import.meta.url)
const read = (path) => readFileSync(new URL(path, root), "utf8")
const exists = (path) => existsSync(new URL(path, root))

const routes = Object.keys(SECTION_AUDIO_GUIDES)

test("at least 30 different sections have an audio guide", () => {
  assert.ok(countRegisteredAudioGuides() >= 30, `only ${countRegisteredAudioGuides()} guides registered`)
  assert.equal(new Set(routes).size, routes.length)
})

test("every guide is complete in Spanish and English", () => {
  for (const [route, guide] of Object.entries(SECTION_AUDIO_GUIDES)) {
    assert.ok(route.startsWith("/"), `${route} must be an absolute path`)
    assert.ok(guide.label.es.trim() && guide.label.en.trim(), `${route} needs a label in both languages`)
    for (const locale of ["es", "en"]) {
      const text = guide[locale]
      assert.ok(text.trim().length >= 120, `${route} (${locale}) is too short to be a useful guide`)
      assert.ok(text.trim().length <= 700, `${route} (${locale}) is too long for a spoken guide`)
      assert.doesNotMatch(text, /\bTODO\b|lorem ipsum|\bxxx\b/, `${route} (${locale}) contains placeholder text`)
    }
    assert.match(guide.es, /^Guía /, `${route} (es) should open by naming the guide`)
    assert.match(guide.en.slice(0, 80), /guide/i, `${route} (en) should open by naming the guide`)
  }
})

test("every guide points at a real page that actually mounts it", () => {
  for (const route of routes) {
    const pagePath = `app${route === "/" ? "" : route}/page.tsx`
    assert.ok(exists(pagePath), `${route} has no ${pagePath}`)
    const page = read(pagePath)
    assert.ok(
      /<PageIntro\b/.test(page) || /registeredGuide/.test(page),
      `${pagePath} does not render PageIntro or a SectionAudioGuide with registeredGuide`,
    )
  }
})

test("PageIntro mounts the registered guide for every page that uses it", () => {
  const intro = read("components/shared/page-intro.tsx")
  assert.match(intro, /<SectionAudioGuide[^>]*registeredGuide/)
})

test("guide lookup tolerates trailing slashes, queries and dynamic routes", () => {
  assert.equal(findSectionAudioGuide("/guia"), SECTION_AUDIO_GUIDES["/guia"])
  assert.equal(findSectionAudioGuide("/guia/"), SECTION_AUDIO_GUIDES["/guia"])
  assert.equal(findSectionAudioGuide("/guia?lang=en"), SECTION_AUDIO_GUIDES["/guia"])
  assert.equal(findSectionAudioGuide("/investigacion/publicaciones"), SECTION_AUDIO_GUIDES["/investigacion/publicaciones"])
  assert.equal(findSectionAudioGuide("/proyectos/algun-proyecto")?.label.es, "Ficha de proyecto")
  assert.equal(findSectionAudioGuide("/investigacion/un-tema")?.label.es, "Tema de investigación")
  assert.equal(findSectionAudioGuide("/citemesh/rooms/abc")?.label.es, "Sala en tiempo real")
  assert.equal(findSectionAudioGuide("/ruta-que-no-existe"), null)
  assert.equal(findSectionAudioGuide(null), null)
  assert.equal(findSectionAudioGuide(undefined), null)
})

test("the audio guide component narrates in chunks and keeps one active narration", () => {
  const audio = read("components/shared/section-audio-guide.tsx")
  assert.match(audio, /splitNarration/)
  assert.match(audio, /findSectionAudioGuide\(pathname\)/)
  assert.match(audio, /variant === "image"|isImage/)
  assert.match(audio, /Stop audio|Detener audio/)
})

const brandImages = [
  { id: "IMG-22", file: "tamv-online-network-banner.webp", area: "who-we-are" },
  { id: "IMG-23", file: "tamv-tecnologia-con-historia.webp", area: "origins" },
  { id: "IMG-24", file: "tamv-creator-intelligence-skills.webp", area: "audit" },
  { id: "IMG-25", file: "tamv-digital-terrarium.webp", area: "architecture" },
]

test("brand images exist, are optimized and are published with bilingual alt text", () => {
  const media = read("components/tamv-section-media.tsx")
  for (const { id, file, area } of brandImages) {
    const path = `public/brand/${file}`
    assert.ok(exists(path), `${path} is missing`)
    assert.ok(statSync(new URL(path, root)).size < 1024 * 1024, `${path} should be under 1 MB`)
    assert.match(media, new RegExp(`id: "${id}", kind: "image", area: "${area}"`), `${id} slot missing or in the wrong area`)
    assert.match(media, new RegExp(`"${id}": \\{[\\s\\S]*?src: "/brand/${file}"[\\s\\S]*?altEs: "[^"]{80,}"[\\s\\S]*?altEn: "[^"]{80,}"`), `${id} asset missing alt text`)
  }
})

test("published images offer an audio description built from their alt text", () => {
  const media = read("components/tamv-section-media.tsx")
  assert.match(media, /import \{ SectionAudioGuide \}/)
  assert.match(media, /<SectionAudioGuide[\s\S]*?variant="image"[\s\S]*?asset\.altEn[\s\S]*?asset\.altEs/)
})

test("the poster does not present unverified figures as verified fact", () => {
  const media = read("components/tamv-section-media.tsx")
  assert.match(media, /esta página no las verifica/)
  assert.match(media, /this page does not verify them/)
})
