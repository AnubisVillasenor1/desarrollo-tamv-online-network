import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("navigation drawers are separated from the rail controller", () => {
  const rails = read("components/tamv-navigation-rails.tsx")
  const drawer = read("components/navigation/navigation-drawer.tsx")
  assert.match(rails, /import \{ NavigationDrawer \} from "@\/components\/navigation\/navigation-drawer"/)
  assert.doesNotMatch(rails, /function NavigationDrawer\(/)
  assert.match(drawer, /aria-modal=\{open \? true : undefined\}/)
  assert.match(drawer, /aria-expanded=\{expanded\}/)
})

test("the visual atlas renders a localized, strict Mermaid diagram with a text alternative", () => {
  const atlas = read("app/atlas/page.tsx")
  const diagram = read("components/visuals/mermaid-diagram.tsx")
  assert.match(atlas, /id="mermaid"/)
  assert.match(atlas, /<MermaidDiagram locale=\{locale\} \/>/)
  assert.match(diagram, /securityLevel: "strict"/)
  assert.match(diagram, /DIAGRAM\[locale\]/)
  assert.match(diagram, /role="img"/)
  assert.match(diagram, /mermaid-diagram-steps/)
  assert.match(diagram, /mermaid-diagram-source/)
})

test("atlas chart, Mermaid, and mind-map sections have narrations", () => {
  const atlas = read("app/atlas/page.tsx")
  assert.equal((atlas.match(/<SectionAudioGuide/g) ?? []).length, 3)
  assert.match(atlas, /title=\{es \? "Gráficas del atlas visual"/)
  assert.match(atlas, /title=\{es \? "Flujo Mermaid de evidencia y decisión"/)
  assert.match(atlas, /title=\{es \? "Mapas mentales del atlas"/)
})

test("section narration keeps one active browser speech utterance", () => {
  const audio = read("components/shared/section-audio-guide.tsx")
  assert.match(audio, /activeNarrationId/)
  assert.match(audio, /tamv:speech-start/)
  assert.match(audio, /window\.speechSynthesis\.cancel\(\)/)
  assert.match(audio, /role="status" aria-live="polite"/)
})
