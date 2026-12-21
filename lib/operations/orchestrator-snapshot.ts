/**
 * Instantánea del orquestador TAMV.
 *
 * Absorbe los contratos `AIStatus`, `EconomyBalance`, `BlockchainHeight` y
 * `OrchestratorSnapshot` de `heptafederate-heart` (`orchestrator/shared-types.ts`)
 * y los endurece para el runtime real: cada campo puede faltar (null) y se
 * reporta como desconocido en lugar de inventar un valor. La altura de cadena
 * se deriva de la secuencia de evidencia federada persistida; no es una
 * medición de una blockchain externa.
 */
import { domainDigest } from "../msr/v2/canonical.ts"

export const ORCHESTRATOR_SNAPSHOT_SCHEMA = "tamv-orchestrator-snapshot/v1" as const
export const ORCHESTRATOR_CHAIN_NETWORK = "tamv-heptafederation-evidence" as const
export const ORCHESTRATOR_ECONOMY_UNIT = "TAMV" as const

export type OrchestratorAIState = "configured" | "invalid-config" | "unknown"

export interface AIStatus {
  state: OrchestratorAIState
  /** Identificador provider/model vigente, si la configuración es válida. */
  model: string | null
  message: string
}

export interface EconomyBalance {
  balance: number | null
  unit: string
  /** `unmeasured` mientras no exista una fuente persistida de saldo. */
  source: "unmeasured" | "ledger"
}

export interface BlockchainHeight {
  height: number | null
  network: string | null
  source: "federation-evidence" | "unavailable"
}

export interface FederationLiveness {
  total: number
  live: number
  registered: number
  codes: string[]
}

export interface OrchestratorSnapshot {
  schema: typeof ORCHESTRATOR_SNAPSHOT_SCHEMA
  ai: AIStatus
  economy: EconomyBalance
  chain: BlockchainHeight
  federation: FederationLiveness
  capturedAt: string
  digest: string
}

export interface FederationStatusRow {
  code: string
  status: string
  liveNodes: number
  registeredNodes: number
  evidenceSequence: number
}

export interface BuildOrchestratorSnapshotInput {
  federationStatus: readonly FederationStatusRow[] | null
  modelConfigOk: boolean
  modelId: string | null
  capturedAt: string
}

function toCount(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0
}

/** Normaliza las filas de `readFederationRuntimeStatus` sin confiar en su forma. */
export function parseFederationStatusRows(rows: readonly Record<string, unknown>[] | null): FederationStatusRow[] | null {
  if (!Array.isArray(rows)) return null
  return rows.map((row) => ({
    code: typeof row.code === "string" ? row.code : "F?",
    status: typeof row.status === "string" ? row.status : "unknown",
    liveNodes: toCount(row.liveNodes),
    registeredNodes: toCount(row.registeredNodes),
    evidenceSequence: toCount(row.evidenceSequence),
  }))
}

export function buildOrchestratorSnapshot(input: BuildOrchestratorSnapshotInput): OrchestratorSnapshot {
  const rows = input.federationStatus

  const ai: AIStatus = input.modelConfigOk
    ? { state: "configured", model: input.modelId, message: "Configuración de modelo válida; no mide disponibilidad del proveedor." }
    : { state: input.modelId ? "invalid-config" : "unknown", model: null, message: "No hay configuración de modelo válida en este proceso." }

  const chain: BlockchainHeight = rows
    ? {
        height: rows.reduce((max, row) => Math.max(max, row.evidenceSequence), 0),
        network: ORCHESTRATOR_CHAIN_NETWORK,
        source: "federation-evidence",
      }
    : { height: null, network: null, source: "unavailable" }

  const federation: FederationLiveness = rows
    ? {
        total: rows.length,
        live: rows.filter((row) => row.liveNodes > 0).length,
        registered: rows.reduce((sum, row) => sum + row.registeredNodes, 0),
        codes: rows.map((row) => row.code).sort(),
      }
    : { total: 0, live: 0, registered: 0, codes: [] }

  const economy: EconomyBalance = { balance: null, unit: ORCHESTRATOR_ECONOMY_UNIT, source: "unmeasured" }

  const digest = domainDigest("orchestrator.snapshot", ORCHESTRATOR_SNAPSHOT_SCHEMA, {
    ai: { state: ai.state, model: ai.model },
    economy,
    chain,
    federation,
  })

  return {
    schema: ORCHESTRATOR_SNAPSHOT_SCHEMA,
    ai,
    economy,
    chain,
    federation,
    capturedAt: input.capturedAt,
    digest,
  }
}

/** Valida la coherencia interna; lista vacía = publicable. */
export function validateOrchestratorSnapshot(snapshot: OrchestratorSnapshot): string[] {
  const errors: string[] = []
  if (snapshot.schema !== ORCHESTRATOR_SNAPSHOT_SCHEMA) {
    errors.push(`orchestrator: schema inesperado (${String(snapshot.schema)}).`)
  }
  if (!["configured", "invalid-config", "unknown"].includes(snapshot.ai?.state)) {
    errors.push(`orchestrator.ai.state: estado desconocido (${String(snapshot.ai?.state)}).`)
  }
  if (snapshot.ai?.state === "configured" && !snapshot.ai.model) {
    errors.push("orchestrator.ai.model: falta el modelo con configuración válida.")
  }
  if (snapshot.chain?.height !== null && (!Number.isInteger(snapshot.chain.height) || snapshot.chain.height < 0)) {
    errors.push("orchestrator.chain.height: altura inválida.")
  }
  if (snapshot.federation.live > snapshot.federation.total && snapshot.federation.total > 0) {
    errors.push("orchestrator.federation.live: mayor que el total.")
  }
  if (snapshot.economy.balance !== null && !Number.isFinite(snapshot.economy.balance)) {
    errors.push("orchestrator.economy.balance: saldo no finito.")
  }
  if (!/^sha256:[0-9a-f]{64}$/u.test(snapshot.digest ?? "")) errors.push("orchestrator.digest: digest inválido.")
  return errors
}
