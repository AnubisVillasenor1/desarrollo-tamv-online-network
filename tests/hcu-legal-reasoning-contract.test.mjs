import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

const seed = JSON.parse(await readFile(new URL("../data/seed/hcu-legal-reasoning-prototype.json", import.meta.url), "utf8"))

test("HCU legal reasoning seed keeps five distinct semantic sectors", () => {
  assert.equal(seed.schema, "tamv-hcu-legal-reasoning/v1")
  assert.equal(seed.status, "demonstration-template")
  assert.deepEqual(seed.groups.map((group) => group.id), ["resources", "evidence", "rules", "assessment", "decision"])
  assert.equal(new Set(seed.nodes.map((node) => node.id)).size, seed.nodes.length)
})

test("every legal reasoning relation points to existing nodes and has a typed direction", () => {
  const ids = new Set(seed.nodes.map((node) => node.id))
  assert.equal(new Set(seed.relations.map((relation) => relation.id)).size, seed.relations.length)
  for (const relation of seed.relations) {
    assert.ok(ids.has(relation.sourceId), `missing source node for ${relation.id}`)
    assert.ok(ids.has(relation.targetId), `missing target node for ${relation.id}`)
    assert.ok(relation.type.length > 0)
    assert.ok(relation.labelEs.length > 0)
    assert.ok(relation.source && relation.source.quote === null)
  }
})

test("template does not present itself as a verified case reconstruction", () => {
  assert.match(seed.descriptionEs, /No representa una sentencia real/)
  assert.ok(seed.nodes.every((node) => node.source.documentId === null))
  assert.ok(seed.relations.every((relation) => relation.status === "template" || relation.status === "hypothesis"))
  assert.ok(seed.methodologicalRules.some((rule) => rule.includes("no demuestra") || rule.includes("No inferir") || rule.includes("No generar")))
})
