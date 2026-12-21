import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import {
  ORCHESTRATOR_SNAPSHOT_SCHEMA,
  buildOrchestratorSnapshot,
  parseFederationStatusRows,
  validateOrchestratorSnapshot,
} from "../lib/operations/orchestrator-snapshot.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const read = (path) => readFileSync(join(root, path), "utf8")

const rows = [
  { code: "F1", status: "active", liveNodes: 2, registeredNodes: 3, evidenceSequence: 12 },
  { code: "F5", status: "active", liveNodes: 0, registeredNodes: 1, evidenceSequence: 40 },
]

test("sin base de datos la instantánea es honesta: altura y saldo desconocidos", () => {
  const snapshot = buildOrchestratorSnapshot({
    federationStatus: null,
    modelConfigOk: false,
    modelId: null,
    capturedAt: "2026-12-21T00:00:00.000Z",
  })
  assert.equal(snapshot.schema, ORCHESTRATOR_SNAPSHOT_SCHEMA)
  assert.equal(snapshot.chain.height, null)
  assert.equal(snapshot.chain.source, "unavailable")
  assert.equal(snapshot.economy.balance, null)
  assert.equal(snapshot.federation.total, 0)
  assert.equal(snapshot.ai.state, "unknown")
  assert.deepEqual(validateOrchestratorSnapshot(snapshot), [])
  assert.match(snapshot.digest, /^sha256:[0-9a-f]{64}$/u)
})

test("con estado federado la altura es la secuencia máxima de evidencia", () => {
  const parsed = parseFederationStatusRows(rows)
  assert.equal(parsed?.length, 2)
  const snapshot = buildOrchestratorSnapshot({
    federationStatus: parsed,
    modelConfigOk: true,
    modelId: "openai/gpt-5.4-mini",
    capturedAt: "2026-12-21T00:00:00.000Z",
  })
  assert.equal(snapshot.chain.height, 40)
  assert.equal(snapshot.chain.source, "federation-evidence")
  assert.equal(snapshot.federation.total, 2)
  assert.equal(snapshot.federation.live, 1)
  assert.equal(snapshot.federation.registered, 4)
  assert.deepEqual(snapshot.federation.codes, ["F1", "F5"])
  assert.equal(snapshot.ai.state, "configured")
  assert.equal(snapshot.ai.model, "openai/gpt-5.4-mini")
  assert.deepEqual(validateOrchestratorSnapshot(snapshot), [])
  assert.deepEqual(
    buildOrchestratorSnapshot({
      federationStatus: parsed,
      modelConfigOk: true,
      modelId: "openai/gpt-5.4-mini",
      capturedAt: "2026-12-21T00:00:00.000Z",
    }),
    snapshot,
  )
})

test("parseFederationStatusRows no confía en la forma de las filas", () => {
  assert.equal(parseFederationStatusRows(null), null)
  const parsed = parseFederationStatusRows([{ code: 7, liveNodes: "nope", evidenceSequence: -3 }])
  assert.equal(parsed?.[0].code, "F?")
  assert.equal(parsed?.[0].liveNodes, 0)
  assert.equal(parsed?.[0].evidenceSequence, 0)
})

test("la validación falla cerrada ante una instantánea incoherente", () => {
  const base = buildOrchestratorSnapshot({
    federationStatus: rows,
    modelConfigOk: true,
    modelId: "openai/gpt-5.4-mini",
    capturedAt: "2026-12-21T00:00:00.000Z",
  })
  assert.ok(
    validateOrchestratorSnapshot({ ...base, ai: { state: "configured", model: null, message: "" } }).some((error) =>
      error.includes("ai.model"),
    ),
  )
  assert.ok(
    validateOrchestratorSnapshot({ ...base, chain: { ...base.chain, height: -1 } }).some((error) =>
      error.includes("chain.height"),
    ),
  )
  assert.ok(
    validateOrchestratorSnapshot({ ...base, federation: { ...base.federation, live: 9 } }).some((error) =>
      error.includes("federation.live"),
    ),
  )
  assert.ok(validateOrchestratorSnapshot({ ...base, digest: "nope" }).some((error) => error.includes("digest")))
})

test("la ruta operativa del orquestador está cableada y falla cerrada", () => {
  const path = "app/api/v1/observability/orchestrator/route.ts"
  assert.ok(existsSync(join(root, path)))
  const source = read(path)
  assert.match(source, /readFederationRuntimeStatus/u)
  assert.match(source, /loadModelConfig/u)
  assert.match(source, /buildOrchestratorSnapshot/u)
  assert.match(source, /validateOrchestratorSnapshot/u)
  assert.match(source, /ORCHESTRATOR_SNAPSHOT_INVALID/u)
  assert.match(source, /catch/u)
})
