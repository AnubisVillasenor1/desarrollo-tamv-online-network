import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import test from "node:test"

import {
  ACCEPTANCE_GATES,
  CRYPTO_INVENTORY,
  CRYPTO_INVENTORY_SCAN,
  CRYPTO_RULES,
  DEFENSE_PIPELINE,
  EVIDENCE_RULES,
  JURISDICTION_UPDATES,
  LIMITS,
  MODULE_DECISIONS,
  P0_BLOCKERS,
  PQC_ROUTE,
  QUANTUM_ASSESSMENT,
  QUANTUM_TECH,
  REFERENCES,
  TARGET_ARCHITECTURE,
  VERIFICATION_LEVELS,
  groverEffectivePreimageBits,
  moscaMigrationMargin,
  summarizeCryptoInventory,
} from "../lib/architecture/quantum-readiness.ts"

const read = (path) => readFileSync(path, "utf8")
const page = read("app/arquitectura/cuantica/page.tsx")
const css = read("app/arquitectura/cuantica/page.css")
const architecturePage = read("app/arquitectura/page.tsx")
const sitemap = read("app/sitemap.ts")
const navigation = read("lib/navigation.ts")

test("quantum assessment is a public draft with the five verification levels", () => {
  assert.equal(QUANTUM_ASSESSMENT.id, "TAMV-ARQ-PQC")
  assert.equal(QUANTUM_ASSESSMENT.status, "public-draft")
  assert.equal(QUANTUM_ASSESSMENT.reviewDate, "2026-11-28")
  assert.equal(VERIFICATION_LEVELS.length, 5)
  assert.deepEqual(
    VERIFICATION_LEVELS.map((level) => level.id),
    ["declared", "implemented", "tested", "deployed", "verified"],
  )
  for (const level of VERIFICATION_LEVELS) {
    assert.ok(level.evidence.es.length > 0 && level.evidence.en.length > 0)
    assert.ok(level.insufficient.es.length > 0 && level.insufficient.en.length > 0)
  }
})

test("module disposition, PQC route, blockers and gates keep their declared counts", () => {
  assert.equal(TARGET_ARCHITECTURE.length, 12)
  assert.equal(MODULE_DECISIONS.length, 11)
  assert.equal(CRYPTO_RULES.length, 6)
  assert.equal(PQC_ROUTE.length, 5)
  assert.equal(QUANTUM_TECH.length, 6)
  assert.equal(EVIDENCE_RULES.length, 4)
  assert.equal(DEFENSE_PIPELINE.length, 7)
  assert.equal(P0_BLOCKERS.length, 5)
  assert.equal(ACCEPTANCE_GATES.length, 7)
  assert.equal(JURISDICTION_UPDATES.length, 3)
  assert.equal(REFERENCES.length, 14)
})

test("PQC is separated from quantum computing and from mock implementations", () => {
  const corpus = JSON.stringify({
    QUANTUM_ASSESSMENT,
    PQC_ROUTE,
    QUANTUM_TECH,
    LIMITS,
    MODULE_DECISIONS,
  })
  assert.match(corpus, /ML-KEM/)
  assert.match(corpus, /ML-DSA/)
  assert.match(corpus, /SLH-DSA/)
  assert.match(corpus, /FIPS 203/)
  assert.match(corpus, /IR 8547/)
  assert.match(corpus, /hardware clásico|classical hardware/)
  assert.match(corpus, /MOCK/)
  assert.match(corpus, /simulador|simulator/)
  assert.doesNotMatch(corpus, /PQC implementada y certificada|production-ready PQC/i)
})

test("jurisdiction updates correct revoked or superseded sources", () => {
  const corpus = JSON.stringify(JURISDICTION_UPDATES)
  assert.match(corpus, /14110/)
  assert.match(corpus, /14148/)
  assert.match(corpus, /LFPDPPP/)
  assert.match(corpus, /2026\/1744/)
  assert.match(corpus, /27 de julio de 2026|27 July 2026/)
})

test("page renders the shell, locale switch, all sections and the report boundaries", () => {
  for (const token of [
    "TamvAppShell",
    "LanguageSwitch",
    "PageIntro",
    'id="niveles"',
    'id="destino"',
    'id="modulos"',
    'id="identidad"',
    'id="pqc"',
    'id="cuantica"',
    'id="evidencia"',
    'id="defensa"',
    'id="bloqueos"',
    'id="hoja-de-ruta"',
    'id="jurisdicciones"',
    'id="referencias"',
    'id="limites"',
    "no auditoría de código",
  ]) {
    assert.ok(page.includes(token), `missing page token: ${token}`)
  }
  assert.match(page, /href=\{localizedPath\("\/arquitectura", locale\)\}/)
  assert.ok(LIMITS.some((limit) => /No se ejecutó el código/.test(limit.es)))
  assert.ok(LIMITS.some((limit) => /MOCK/.test(limit.es)))
})

test("assessment is discoverable from the architecture register, navigation and the sitemap", () => {
  assert.match(architecturePage, /localizedPath\("\/arquitectura\/cuantica", locale\)/)
  assert.match(architecturePage, /PQC no es una computadora cuántica|PQC is not a quantum computer/)
  assert.match(navigation, /href: "\/arquitectura\/cuantica"/)
  assert.match(sitemap, /"\/arquitectura\/cuantica"/)
})

test("assessment styles cover narrow screens, focus and reduced motion", () => {
  for (const token of [
    ".quantum-status-card",
    ".quantum-levels",
    ".quantum-table",
    ".quantum-blockers",
    ":focus-visible",
    "@media (max-width: 900px)",
    "@media (max-width: 760px)",
    "@media (max-width: 520px)",
    "@media (max-width: 360px)",
    "@media (prefers-reduced-motion: reduce)",
  ]) {
    assert.ok(css.includes(token), `missing style token: ${token}`)
  }
})

test("crypto inventory is anchored to real repo files and declares the unmeasured", () => {
  assert.equal(CRYPTO_INVENTORY_SCAN.date, "2026-12-17")
  const byId = Object.fromEntries(CRYPTO_INVENTORY.map((entry) => [entry.id, entry]))
  // Firma clásica implementada y expuesta a Shor si existiera una CRQC.
  assert.equal(byId["ed25519"].status, "implemented")
  assert.equal(byId["ed25519"].exposure, "shor-broken-if-crqc")
  assert.equal(byId["rsa-rs256"].exposure, "shor-broken-if-crqc")
  // Ninguna PQC se declara implementada en la app principal.
  for (const entry of CRYPTO_INVENTORY) {
    if (/ML-KEM|ML-DSA|SLH-DSA/.test(entry.primitive)) {
      assert.notEqual(entry.status, "implemented", entry.id)
    }
  }
  assert.equal(byId["x25519-ecdh"].status, "not-detected-in-scan")
  assert.equal(byId["password-hashing"].status, "not-measured")
  assert.equal(byId["transport-tls"].status, "not-measured")
  // Evidencia real: cada ruta citada existe y alguna contiene el token.
  for (const entry of CRYPTO_INVENTORY) {
    for (const path of entry.evidencePaths) assert.ok(existsSync(path), `${entry.id}: ${path}`)
    if (entry.evidenceToken) {
      const found = entry.evidencePaths.some((path) =>
        readFileSync(path, "utf8").toLowerCase().includes(entry.evidenceToken.toLowerCase()),
      )
      assert.ok(found, `${entry.id}: token ${entry.evidenceToken} not in evidence files`)
    }
  }
  const summary = summarizeCryptoInventory()
  assert.equal(
    Object.values(summary).reduce((total, count) => total + count, 0),
    CRYPTO_INVENTORY.length,
  )
  assert.equal(summary["shor-broken-if-crqc"], 2)
  assert.equal(summary["not-measured"], 2)
  assert.match(page, /summarizeCryptoInventory\(\)/)
  assert.match(page, /CRYPTO_INVENTORY\.map/)
})

test("Grover bound and Mosca margin match known values and fail closed", () => {
  // Valores conocidos de la cota teórica n/2 (heurística declarada).
  assert.equal(groverEffectivePreimageBits(256), 128)
  assert.equal(groverEffectivePreimageBits(512), 256)
  assert.equal(groverEffectivePreimageBits(128), 64)
  assert.throws(() => groverEffectivePreimageBits(0), RangeError)
  assert.throws(() => groverEffectivePreimageBits(-256), RangeError)
  assert.throws(() => groverEffectivePreimageBits(256.5), RangeError)
  assert.throws(() => groverEffectivePreimageBits(Number.NaN), RangeError)

  // Mosca: margen = supuesto CRQC - (vida útil + migración).
  assert.deepEqual(
    moscaMigrationMargin({ dataShelfLifeYears: 10, migrationYears: 3, yearsUntilCrqcAssumption: 20 }),
    { marginYears: 7, atRisk: false, heuristic: true },
  )
  assert.deepEqual(
    moscaMigrationMargin({ dataShelfLifeYears: 15, migrationYears: 5, yearsUntilCrqcAssumption: 10 }),
    { marginYears: -10, atRisk: true, heuristic: true },
  )
  // Frontera exacta: margen 0 no es "tarde", pero tampoco certifica nada.
  assert.deepEqual(
    moscaMigrationMargin({ dataShelfLifeYears: 7, migrationYears: 3, yearsUntilCrqcAssumption: 10 }),
    { marginYears: 0, atRisk: false, heuristic: true },
  )
  assert.throws(
    () => moscaMigrationMargin({ dataShelfLifeYears: -1, migrationYears: 1, yearsUntilCrqcAssumption: 10 }),
    RangeError,
  )
  assert.throws(
    () => moscaMigrationMargin({ dataShelfLifeYears: 1, migrationYears: Number.POSITIVE_INFINITY, yearsUntilCrqcAssumption: 10 }),
    RangeError,
  )
  // La UI declara ambas como heurísticas y no predice fecha de CRQC.
  assert.match(page, /heurísticas de planificación|Planning heuristics/)
  assert.match(page, /no predice ninguna fecha de CRQC|predicts no CRQC date/)
})
