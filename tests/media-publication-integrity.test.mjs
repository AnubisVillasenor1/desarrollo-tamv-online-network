import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import test from "node:test"
import { resolve } from "node:path"

const root = process.cwd()
const source = readFileSync(resolve(root, "components/tamv-section-media.tsx"), "utf8")

test("all locally published media assets exist in public/", () => {
  const assetBlock = source.match(/const publishedAssets:[\s\S]*?= \{([\s\S]*?)\n\}\n\nconst areaLabels/u)?.[1]
  assert.ok(assetBlock, "publishedAssets registry must be present")
  const paths = [...assetBlock.matchAll(/src:\s*"(\/[^"]+)"/gu)].map(([, path]) => path)
  assert.ok(paths.length >= 10, "the contextual media registry should retain its locally published visual assets")
  for (const path of paths) {
    if (/^https?:\/\//u.test(path)) continue
    assert.ok(existsSync(resolve(root, "public", path.slice(1))), "published media path is missing: " + path)
  }
})

test("original cultural-memory and creator-community illustrations are published with accurate non-photographic alt text", () => {
  assert.match(source, /"IMG-03": \{[\s\S]*?living-memory-atlas\.svg/u)
  assert.match(source, /"IMG-09": \{[\s\S]*?creator-community-network\.svg/u)
  assert.match(source, /"IMG-10": \{[\s\S]*?isabella-terminus-concept\.svg/u)
  assert.match(source, /"IMG-15": \{[\s\S]*?persistent-identifiers\.svg/u)
  assert.match(source, /not a product screenshot and does not depict a robot/u)
  assert.doesNotMatch(source, /"IMG-06": \{/u, "do not present a conceptual graph as a live HCU graph image")
  assert.doesNotMatch(source, /"IMG-12": \{/u, "do not substitute a generic diagram for the canonical 4L method")
  assert.doesNotMatch(source, /"IMG-14": \{/u, "do not substitute a conceptual diagram for a real TPVA verification capture")
  assert.match(source, /no representa personas ni una colección documental real/u)
  assert.match(source, /no representa miembros reales ni afiliaciones verificadas/u)
  assert.ok(existsSync(resolve(root, "public/visuals/living-memory-atlas.svg")))
  assert.ok(existsSync(resolve(root, "public/visuals/creator-community-network.svg")))
})

test("media component supports accessible audio playback without inventing an episode URL", () => {
  assert.match(source, /type MediaKind = "image" \| "video" \| "audio"/u)
  assert.match(source, /audioSrc\?: string/u)
  assert.match(source, /<audio controls preload="none" aria-label=\{title\}/u)
  assert.match(source, /id: "AUD-01", kind: "audio", area: "who-we-are"/u)
  assert.match(source, /permanece pendiente hasta disponer de un archivo o feed oficial verificable/u)
  assert.doesNotMatch(source, /audioSrc:\s*"https?:/u, "do not invent or hardcode an unverified audio endpoint")
})
