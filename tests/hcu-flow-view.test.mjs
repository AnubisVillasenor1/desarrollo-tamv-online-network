import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("public and federation profiles share one namespaced HCU field", () => {
  const experience = read("components/hcu/hcu-experience.tsx")
  assert.match(experience, /function mergeHcuGraphs\(/)
  assert.match(experience, /id: publicAtomId\(atom\.id\)/)
  assert.match(experience, /id: federationAtomId\(atom\.id\)/)
  assert.match(experience, /<HcuGraph graph=\{unifiedGraph\}/)
  assert.match(experience, /synthetic federation profile \(provisional hypothesis\)/)
})

test("the active 3D canvas respects reduced-motion preferences", () => {
  const canvas = read("components/hcu/hcu-3d-canvas.tsx")
  assert.match(canvas, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/)
  assert.match(canvas, /motionAfterPreferenceChange\(playingRef\.current, preference\.matches\)/)
  assert.match(canvas, /syncMotionPreference/)
  assert.match(canvas, /addEventListener\("change", syncMotionPreference\)/)
})

test("the canvas provides a DOM-readable record alternative", () => {
  const canvas = read("components/hcu/hcu-3d-canvas.tsx")
  assert.match(canvas, /Browse records without the canvas/)
  assert.match(canvas, /hcu-3d-record-index/)
  assert.match(canvas, /aria-label=/)
})

test("the active canvas distinguishes hypothesis and conflict links beyond color", () => {
  const canvas = read("components/hcu/hcu-3d-canvas.tsx")
  assert.match(canvas, /relationshipIsHypothesis\(edge\)/)
  assert.match(canvas, /ctx\.setLineDash\(relationshipIsHypothesis\(edge\)/)
})

test("listen control is only offered where speech synthesis exists and never ships audio files", () => {
  const button = read("components/shared/listen-button.tsx")
  assert.match(button, /"speechSynthesis" in window/)
  assert.match(button, /if \(!supported\) return null/)
  assert.doesNotMatch(button, /\.mp3|\.wav|\.ogg/)
})
