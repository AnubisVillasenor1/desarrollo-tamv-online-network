import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"

const root = process.cwd()
const canvas = readFileSync(resolve(root, "components/hcu/hcu-3d-canvas.tsx"), "utf8")

test("HCU 3D canvas decides the cursor once so satellite help is not overwritten", () => {
  assert.match(canvas, /const nextCursor = nextShell \? "help" : hoverId \? "pointer" : "grab"/)
  assert.match(canvas, /if \(canvas\.style\.cursor !== nextCursor\) canvas\.style\.cursor = nextCursor/)
  assert.doesNotMatch(canvas, /canvas\.style\.cursor = nextShell \? "help" : "grab"/)
})

test("HCU 3D canvas clears hover state on pointer leave and releases pointer capture", () => {
  assert.match(canvas, /const onPointerLeave = \(\) => \{/)
  assert.match(canvas, /canvas\.addEventListener\("pointerleave", onPointerLeave\)/)
  assert.match(canvas, /canvas\.removeEventListener\("pointerleave", onPointerLeave\)/)
  assert.match(canvas, /canvas\.hasPointerCapture\?\.\(event\.pointerId\)/)
  assert.match(canvas, /canvas\.releasePointerCapture\(event\.pointerId\)/)
})

test("HCU 3D canvas re-renders after a window resize and reuses per-graph maps", () => {
  assert.match(canvas, /const onWindowResize = \(\) => \{\s*resize\(\)\s*requestRender\(\)\s*\}/)
  assert.match(canvas, /window\.addEventListener\("resize", onWindowResize\)/)
  assert.match(canvas, /window\.removeEventListener\("resize", onWindowResize\)/)
  assert.match(canvas, /domainById: new Map\(graph\.domains\.map/)
  assert.match(canvas, /atomById: new Map\(graph\.atoms\.map/)
  assert.match(canvas, /const domainById = currentLayout\.domainById/)
  assert.match(canvas, /const atomById = currentLayout\.atomById/)
  assert.doesNotMatch(canvas, /const domainById = new Map\(currentGraph\.domains\.map/)
})
