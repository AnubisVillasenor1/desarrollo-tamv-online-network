import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { canonicalChapters } from "../lib/encyclopedia/chapter-data.ts"

const read = (path) => readFile(new URL(path, import.meta.url), "utf8")
const chapterPath = "18-registro-de-integracion-y-reconciliacion.md"
const sectionAnchor = "#185-registro-de-implementación-y-ci--31-de-diciembre-de-2026"

test("encyclopedia publishes the dated implementation record through its actual reader catalog", async () => {
  const [registryText, chapter, encyclopediaIndex, docsIndex, library, readerRoute, sitemap] = await Promise.all([
    read("../docs/encyclopedia/evidence/chapter-registry.json"),
    read("../docs/encyclopedia/18-registro-de-integracion-y-reconciliacion.md"),
    read("../docs/encyclopedia/README.md"),
    read("../docs/README.md"),
    read("../components/encyclopedia/encyclopedia-library.tsx"),
    read("../app/enciclopedia/[slug]/page.tsx"),
    read("../app/sitemap.ts"),
  ])
  const registry = JSON.parse(registryText)
  const chapter18 = registry.canonical.find((entry) => entry.number === "18")

  assert.equal(chapter18?.file, chapterPath)
  assert.equal(canonicalChapters.length, registry.canonicalCount)
  assert.deepEqual(
    canonicalChapters.map(({ id, file, title }) => ({ number: id, file, title })),
    registry.canonical.map(({ number, file, title }) => ({ number, file, title })),
    "reader, library and sitemap metadata must derive IDs, files and Spanish titles from the canonical registry",
  )
  assert.equal(canonicalChapters.find((entry) => entry.id === "18")?.slug, "18-registro-integracion")
  assert.match(library, /canonicalChapters\\.map/)
  assert.match(readerRoute, /canonicalChapters as chapters/)
  assert.match(sitemap, /canonicalChapters\\.map/)
  assert.doesNotMatch(library, /export const chapters: Chapter\\[\\] = \\[/)
  assert.doesNotMatch(readerRoute, /const chapters: Chapter\\[\\] = \\[/)


  assert.match(chapter, /## 18.5 Registro de implementación y CI — 31 de diciembre de 2026/)
  assert.ok(docsIndex.includes(chapterPath + sectionAnchor), "docs index must point to the generated 18.5 anchor")
  assert.ok(encyclopediaIndex.includes(chapterPath + sectionAnchor), "encyclopedia index must point to the generated 18.5 anchor")
  assert.ok(encyclopediaIndex.includes("components/encyclopedia/encyclopedia-library.tsx"))
  assert.ok(encyclopediaIndex.includes("app/enciclopedia/[slug]/page.tsx"))
  assert.match(encyclopediaIndex, /fuente de verdad para el lector, el buscador y el sitemap/i)

  const historicalRows = chapter.split("### Cambios registrados")[1].split("### Evidencia de CI")[0]
  const historicalStatus = new Map([
    [129, "No consta fusionado en el corte histórico del 31 de diciembre de 2026."],
    [130, "No consta fusionado en el corte histórico del 31 de diciembre de 2026; Quarantine Guard"],
    [131, "No consta fusionado en el corte histórico del 31 de diciembre de 2026."],
    [132, "No consta fusionado en el corte histórico del 31 de diciembre de 2026; requiere validación"],
    [133, "No consta fusionado en el corte histórico del 31 de diciembre de 2026; puede solaparse"],
  ])
  for (const [pr, status] of historicalStatus) {
    const row = historicalRows.split("\n").find((line) => line.includes("/pull/" + pr + ")"))
    assert.ok(row, `missing historical row for PR #${pr}`)
    assert.ok(row.includes(status), `incorrect 31-Dec cutoff status for PR #${pr}`)
  }

  const integrationUpdate = chapter.split("### Actualización de integración — 1 de enero de 2027")[1]
  assert.ok(integrationUpdate, "current integration update must follow the historical cutoff")
  for (const pr of [129, 130, 131, 132, 133]) {
    const row = integrationUpdate.split("\n").find((line) => line.includes("/pull/" + pr + ")"))
    assert.ok(row, `missing current merge evidence for PR #${pr}`)
    assert.match(row, /2027-01-01/)
    assert.match(row, /[0-9a-f]{40}/)
  }
  assert.match(chapter, /Producción \(corte histórico del 31 de diciembre de 2026\)/)
  assert.match(chapter, /Dependencia Mem0 \(pendiente en el corte histórico\)/)
  assert.match(chapter, /Criterios para avanzar al corte histórico del 31 de diciembre de 2026/)
  assert.match(chapter, /Clasificación de madurez del corte histórico del 31 de diciembre/)
  assert.equal(chapter.includes("**Producción:** no hay en este registro una verificación de humo posterior al despliegue ni evidencia de que estos PR se hayan fusionado"), false, "obsolete production claim must not reappear");
  assert.equal(chapter.includes("**Dependencia Mem0:** la eliminación del SDK `mem0ai` se justificó por ausencia de referencias detectadas en el código inspeccionado y por el árbol de dependencia vulnerable observado. Antes de fusionar, revisar"), false, "obsolete Mem0 warning must not reappear without the historical cutoff label");
  assert.match(integrationUpdate, /api-deployments-free-per-day/)
  assert.match(integrationUpdate, /no se acredita un smoke test posterior al despliegue/)
  assert.match(chapter, /ESPECIFICADO ≠ IMPLEMENTADO ≠ VALIDADO ≠ INTEGRADO ≠ EN PRODUCCIÓN ≠ EXTERNO-VERIFICADO/)
})
