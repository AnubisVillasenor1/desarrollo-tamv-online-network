import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"
import {
  clampHcuZoom,
  cycleVisibleAtomId,
  motionAfterPreferenceChange,
  pinchZoomTarget,
} from "../lib/hcu/map-navigation.ts"

const root = process.cwd()
const canvas = readFileSync(resolve(root, "components/hcu/hcu-3d-canvas.tsx"), "utf8")
const graph = readFileSync(resolve(root, "components/hcu/hcu-graph.tsx"), "utf8")

test("pinch zoom scales from the gesture start and stays within camera bounds", () => {
  assert.equal(pinchZoomTarget(1, 100, 150), 1.5)
  assert.equal(pinchZoomTarget(1, 100, 50), 0.5)
  assert.equal(pinchZoomTarget(2, 100, 400), 2.5)
  assert.equal(pinchZoomTarget(1.2, 0, 100), 1.2)
  assert.equal(pinchZoomTarget(1.2, 100, 0), 1.2)
  assert.equal(clampHcuZoom(Number.NaN), 1)
})

test("keyboard cycling walks only visible atoms and wraps both ways", () => {
  const visible = ["a", "b", "c"]
  assert.equal(cycleVisibleAtomId(visible, "a", 1), "b")
  assert.equal(cycleVisibleAtomId(visible, "c", 1), "a")
  assert.equal(cycleVisibleAtomId(visible, "a", -1), "c")
  assert.equal(cycleVisibleAtomId(visible, null, 1), "a")
  assert.equal(cycleVisibleAtomId(visible, "filtered-out", -1), "c")
  assert.equal(cycleVisibleAtomId([], "a", 1), null)
})

test("motion never autoplays: reduced-motion pauses, clearing it does not restart", () => {
  assert.equal(motionAfterPreferenceChange(true, true), false)
  assert.equal(motionAfterPreferenceChange(false, true), false)
  assert.equal(motionAfterPreferenceChange(false, false), false)
  assert.equal(motionAfterPreferenceChange(true, false), true)
  assert.doesNotMatch(canvas, /initialPlaying/)
  assert.match(canvas, /motionAfterPreferenceChange\(playingRef\.current, preference\.matches\)/)
})

test("canvas wires pinch zoom and PageUp/PageDown node cycling", () => {
  assert.match(canvas, /activePointers\.size === 2/)
  assert.match(canvas, /pinchZoomTarget\(pinch\.startZoom, pinch\.startDistance/)
  assert.match(canvas, /event\.key === "PageDown" \|\| event\.key === "PageUp"/)
  assert.match(canvas, /cycleVisibleAtomId\(current\.visibleAtomIds/)
})

test("graph lazy-loads the heavy canvas and declares empty states", () => {
  assert.match(graph, /dynamic\(\(\) => import\("@\/components\/hcu\/hcu-3d-canvas"\)/)
  assert.match(graph, /visibleAtomIds=\{visibleAtomIdList\}/)
  assert.match(graph, /No HCU records are available|Aún no hay registros HCU/)
  assert.match(graph, /recordDomainCount === 0/)
})
