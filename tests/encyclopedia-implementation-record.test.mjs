import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const read = (path) => readFile(new URL(path, import.meta.url), "utf8")
const chapterPath = "18-registro-de-integracion-y-reconciliacion.md"
const sectionAnchor = "#185-registro-de-implementación-y-ci--31-de-diciembre-de-2026"

test("encyclopedia publishes the dated implementation record through its actual reader catalog", async () => {
  const [registryText, chapter, encyclopediaIndex, docsIndex, library] = await Promise.all([
    read("../docs/encyclopedia/evidence/chapter-registry.json"),
    read("../docs/encyclopedia/18-registro-de-integracion-y-reconciliacion.md"),
    read("../docs/encyclopedia/README.md"),
    read("../docs/README.md"),
    read("../components/encyclopedia/encyclopedia-library.tsx"),
  ])
  const registry = JSON.parse(registryText)
  const chapter18 = registry.canonical.find((entry) => entry.number === "18")

  assert.equal(chapter18?.file, chapterPath)
  assert.match(library, /id: "18", title: "Registro de integración y reconciliación",[^
]*href: "18-registro-de-integracion-y-reconciliacion.md"/)
  assert.match(chapter, /## 18.5 Registro de implementación y CI — 31 de diciembre de 2026/)
  assert.ok(docsIndex.includes(chapterPath + sectionAnchor), "docs index must point to the generated 18.5 anchor")
  assert.ok(encyclopediaIndex.includes(chapterPath + sectionAnchor), "encyclopedia index must point to the generated 18.5 anchor")
  assert.match(encyclopediaIndex, /components/encyclopedia/encyclopedia-library.tsx/)
  assert.match(encyclopediaIndex, /app/enciclopedia/[slug]/page.tsx/)
  assert.doesNotMatch(encyclopediaIndex, /El lector de la enciclopedia obtiene el capítulo desde el registro canónico/)

  const historicalRows = chapter.split("### Cambios registrados")[1].split("### Evidencia de CI")[0]
  const historicalStatus = new Map([
    [129, /No consta fusionado en este corte./],
    [130, /No consta fusionado en este corte; Quarantine Guard/],
    [131, /No consta fusionado en este corte./],
    [132, /No consta fusionado en este corte; requiere validación/],
    [133, /No consta fusionado en este corte; puede solaparse/],
  ])
  for (const [pr, status] of historicalStatus) {
    const row = historicalRows.split("\n").find((line) => line.includes("/pull/" + pr + ")"))
    assert.ok(row, `missing historical row for PR #${pr}`)
    assert.match(row, status, `incorrect 31-Dec cutoff status for PR #${pr}`)
  }

  const integrationUpdate = chapter.split("### Actualización de integración — 1 de enero de 2027")[1]
  assert.ok(integrationUpdate, "current integration update must follow the historical cutoff")
  for (const pr of [129, 130, 131, 132, 133]) {
    const row = integrationUpdate.split("\n").find((line) => line.includes("/pull/" + pr + ")"))
    assert.ok(row, `missing current merge evidence for PR #${pr}`)
    assert.match(row, /2027-01-01/)
    assert.match(row, /[0-9a-f]{40}/)
  }
  assert.match(integrationUpdate, /api-deployments-free-per-day/)
  assert.match(integrationUpdate, /no se acredita un smoke test posterior al despliegue/)
  assert.match(chapter, /ESPECIFICADO ≠ IMPLEMENTADO ≠ VALIDADO ≠ INTEGRADO ≠ EN PRODUCCIÓN ≠ EXTERNO-VERIFICADO/)
})
