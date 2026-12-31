import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const read = (path) => readFile(new URL(path, import.meta.url), "utf8")

test("encyclopedia exposes the dated implementation and CI record through the canonical chapter", async () => {
  const [registryText, chapter, encyclopediaIndex, docsIndex, library] = await Promise.all([
    read("../docs/encyclopedia/evidence/chapter-registry.json"),
    read("../docs/encyclopedia/18-registro-de-integracion-y-reconciliacion.md"),
    read("../docs/encyclopedia/README.md"),
    read("../docs/README.md"),
    read("../components/encyclopedia/encyclopedia-library.tsx"),
  ])
  const registry = JSON.parse(registryText)
  const chapter18 = registry.canonical.find((entry) => entry.number === "18")

  assert.equal(chapter18?.file, "18-registro-de-integracion-y-reconciliacion.md")
  assert.match(library, /id: "18", title: "Registro de integración y reconciliación",[^\n]*href: "18-registro-de-integracion-y-reconciliacion\.md"/)
  assert.match(chapter, /## 18\.5 Registro de implementación y CI/)
  assert.match(encyclopediaIndex, /Registro técnico de implementación y CI/)
  assert.match(docsIndex, /Implementation and CI record/)
  for (const pr of [129, 130, 131, 132, 133]) {
    assert.match(chapter, new RegExp("pull/" + pr + "\\)"))
  }
  assert.match(chapter, /Quarantine Guard/)
  assert.match(chapter, /No consta fusionado en este corte/)
  assert.match(chapter, /no hay en este registro una verificación de humo/)
  assert.match(chapter, /ESPECIFICADO ≠ IMPLEMENTADO ≠ VALIDADO/)
})
