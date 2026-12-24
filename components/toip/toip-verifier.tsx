"use client"

import { useState } from "react"
import { AlertTriangle, Clock3, FileCheck2, Fingerprint, GitBranch, Loader2, Search, ShieldCheck } from "lucide-react"
import type { Locale } from "@/lib/i18n"

type LineageNode = {
  record_id: string
  depth: number
  classification: string | null
  authority: string | null
  issuer: string
  signature_valid: boolean
}

type Lineage = {
  status: string
  record_id: string
  roots?: string[]
  chain?: LineageNode[]
}

type Verification = {
  status: string
  explanation: string
  content_sha256: string
  record_id: string | null
  lineage?: Lineage
  candidate_primaries?: string[]
  note?: string
}

type QueryKind = "record" | "proof" | "lineage" | "checkpoint" | "integrity" | "health"

const STATUS_TONE: Record<string, "valid" | "warn" | "invalid"> = {
  VERIFIED_PRIMARY: "valid",
  VERIFIED_DERIVED: "valid",
  CONTESTED_ORIGIN: "warn",
  AUTHORITY_CLAIM_REJECTED: "warn",
  PROVENANCE_UNACCREDITED: "warn",
  INVALID_RECORD: "invalid",
  LINEAGE_VALID: "valid",
  LINEAGE_BROKEN: "invalid",
}

const STATUS_LABEL_EN: Record<string, string> = {
  VERIFIED_PRIMARY: "Verified primary source",
  VERIFIED_DERIVED: "Verified derived content",
  CONTESTED_ORIGIN: "Contested origin",
  AUTHORITY_CLAIM_REJECTED: "Origin authority claim rejected",
  PROVENANCE_UNACCREDITED: "Provenance not accredited",
  INVALID_RECORD: "Record fails verification",
  LINEAGE_VALID: "Valid lineage",
  LINEAGE_BROKEN: "Broken lineage",
  NOT_FOUND: "Record not found",
}

const STATUS_LABEL_ES: Record<string, string> = {
  VERIFIED_PRIMARY: "Fuente primaria verificada",
  VERIFIED_DERIVED: "Contenido derivado verificado",
  CONTESTED_ORIGIN: "Origen en disputa",
  AUTHORITY_CLAIM_REJECTED: "Autoridad de origen rechazada",
  PROVENANCE_UNACCREDITED: "Procedencia no acreditada",
  INVALID_RECORD: "El registro no supera la verificación",
  LINEAGE_VALID: "Linaje válido",
  LINEAGE_BROKEN: "Linaje roto",
  NOT_FOUND: "Registro no encontrado",
}

const QUERIES: Record<QueryKind, { path: (id: string) => string; needsId: boolean }> = {
  record: { path: (id) => `/api/v1/toip/records/${encodeURIComponent(id)}`, needsId: true },
  proof: { path: (id) => `/api/v1/toip/records/${encodeURIComponent(id)}/proof`, needsId: true },
  lineage: { path: (id) => `/api/v1/toip/lineage/${encodeURIComponent(id)}`, needsId: true },
  checkpoint: { path: () => "/api/v1/toip/log/checkpoint", needsId: false },
  integrity: { path: () => "/api/v1/toip/log/integrity", needsId: false },
  health: { path: () => "/api/v1/toip/health", needsId: false },
}

function toneClass(status: string) {
  const tone = STATUS_TONE[status] ?? "warn"
  return `toip-stamp toip-stamp-${tone}`
}

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2)
}

export function ToipVerifier({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [content, setContent] = useState("")
  const [claimed, setClaimed] = useState("")
  const [verification, setVerification] = useState<Verification | null>(null)
  const [recordId, setRecordId] = useState("")
  const [queryLabel, setQueryLabel] = useState<string>("")
  const [queryResult, setQueryResult] = useState<unknown>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  function label(status: string) {
    return (english ? STATUS_LABEL_EN : STATUS_LABEL_ES)[status] ?? status
  }

  async function readError(response: Response) {
    try {
      const body = (await response.json()) as { error?: unknown; code?: unknown }
      const code = typeof body.code === "string" ? `${body.code}: ` : ""
      const detail = typeof body.error === "string" ? body.error : `HTTP ${response.status}`
      return `${code}${detail}`
    } catch {
      return `HTTP ${response.status}`
    }
  }

  async function verify() {
    setError(null)
    setVerification(null)
    if (content.trim().length === 0) {
      setError(english ? "Paste some text to verify." : "Pega algún texto para verificar.")
      return
    }
    setPending("verify")
    try {
      const payload: Record<string, unknown> = { content }
      if (claimed) payload.claimed_classification = claimed
      const response = await fetch("/api/v1/toip/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
      })
      if (!response.ok) {
        setError(await readError(response))
        return
      }
      setVerification((await response.json()) as Verification)
    } catch {
      setError(english ? "The verification service did not respond." : "El servicio de verificación no respondió.")
    } finally {
      setPending(null)
    }
  }

  async function runQuery(kind: QueryKind, caption: string) {
    setError(null)
    setQueryResult(null)
    setQueryLabel("")
    const query = QUERIES[kind]
    if (query.needsId && recordId.trim().length === 0) {
      setError(english ? "Enter a record_id first." : "Introduce primero un record_id.")
      return
    }
    setPending(kind)
    try {
      const response = await fetch(query.path(recordId.trim()), { cache: "no-store" })
      if (!response.ok) {
        setError(await readError(response))
        return
      }
      setQueryLabel(caption)
      setQueryResult(await response.json())
    } catch {
      setError(english ? "The TOIP service did not respond." : "El servicio TOIP no respondió.")
    } finally {
      setPending(null)
    }
  }

  const lineage = verification?.lineage ?? (isLineage(queryResult) ? queryResult : null)

  return (
    <div className="toip-verifier">
      <article className="toip-panel">
        <div className="toip-panel-head">
          <div>
            <h3>{english ? "Verify content provenance" : "Verificar procedencia de un contenido"}</h3>
            <p>
              {english
                ? "The text is hashed locally by the service and compared with the entries in the TOIP log. Nothing is published."
                : "El servicio calcula el hash del texto y lo compara con las entradas del registro TOIP. Nada se publica."}
            </p>
          </div>
          <Fingerprint aria-hidden="true" />
        </div>
        <div className="toip-panel-body">
          <div className="toip-field">
            <label htmlFor="toip-content">{english ? "Content (text)" : "Contenido (texto)"}</label>
            <textarea
              id="toip-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder={english ? "Paste the text whose origin you want to check" : "Pega el texto cuya procedencia quieres consultar"}
              spellCheck={false}
            />
          </div>
          <div className="toip-field">
            <label htmlFor="toip-claim">{english ? "Claimed classification (optional)" : "Clasificación declarada (opcional)"}</label>
            <select id="toip-claim" value={claimed} onChange={(event) => setClaimed(event.target.value)}>
              <option value="">{english ? "No claim" : "Sin declaración"}</option>
              <option value="PRIMARY">{english ? "PRIMARY — original source" : "PRIMARY — fuente original"}</option>
              <option value="DERIVED">{english ? "DERIVED — adaptation" : "DERIVED — derivado"}</option>
            </select>
          </div>
          <div className="toip-actions">
            <button type="button" className="toip-button" onClick={verify} disabled={pending !== null}>
              {pending === "verify" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
              {english ? "Verify" : "Verificar"}
            </button>
          </div>
        </div>
      </article>

      {error && (
        <p className="toip-error" role="alert">
          <AlertTriangle aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {verification && (
        <div className="toip-result" aria-live="polite">
          <div className={toneClass(verification.status)}>
            <span>{english ? "Result" : "Resultado"}</span>
            <strong>{label(verification.status)}</strong>
            <p>{verification.explanation}</p>
            <code>SHA-256 {verification.content_sha256}</code>
            {verification.record_id && <code>record_id {verification.record_id}</code>}
            {verification.note && <p>{verification.note}</p>}
          </div>

          {verification.lineage?.chain && verification.lineage.chain.length > 0 && (
            <LineageList lineage={verification.lineage} english={english} label={label} />
          )}

          <details className="toip-json">
            <summary>{english ? "Full response (JSON)" : "Respuesta completa (JSON)"}</summary>
            <pre>{pretty(verification)}</pre>
          </details>
        </div>
      )}

      <article className="toip-panel">
        <div className="toip-panel-head">
          <div>
            <h3>{english ? "Inspect a record or the log" : "Consultar un registro o el log"}</h3>
            <p>
              {english
                ? "Record lookups require its record_id. Checkpoints, integrity and health describe the whole log."
                : "Las consultas de registro requieren su record_id. El punto de control, la integridad y la salud describen el log completo."}
            </p>
          </div>
          <Search aria-hidden="true" />
        </div>
        <div className="toip-panel-body">
          <div className="toip-field">
            <label htmlFor="toip-record">{english ? "record_id" : "record_id"}</label>
            <input
              id="toip-record"
              value={recordId}
              onChange={(event) => setRecordId(event.target.value)}
              placeholder="00000000-0000-4000-8000-000000000001"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
          <div className="toip-actions">
            <button
              type="button"
              className="toip-button toip-button-ghost"
              onClick={() => runQuery("record", english ? "Record" : "Registro")}
              disabled={pending !== null}
            >
              {pending === "record" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <FileCheck2 aria-hidden="true" />}
              {english ? "Record" : "Registro"}
            </button>
            <button
              type="button"
              className="toip-button toip-button-ghost"
              onClick={() => runQuery("proof", english ? "Inclusion proof" : "Prueba de inclusión")}
              disabled={pending !== null}
            >
              {pending === "proof" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <GitBranch aria-hidden="true" />}
              {english ? "Inclusion proof" : "Prueba de inclusión"}
            </button>
            <button
              type="button"
              className="toip-button toip-button-ghost"
              onClick={() => runQuery("lineage", english ? "Lineage" : "Linaje")}
              disabled={pending !== null}
            >
              {pending === "lineage" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <GitBranch aria-hidden="true" />}
              {english ? "Lineage" : "Linaje"}
            </button>
            <button
              type="button"
              className="toip-button"
              onClick={() => runQuery("checkpoint", english ? "Signed checkpoint" : "Punto de control firmado")}
              disabled={pending !== null}
            >
              {pending === "checkpoint" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
              {english ? "Signed checkpoint" : "Punto de control firmado"}
            </button>
            <button
              type="button"
              className="toip-button toip-button-ghost"
              onClick={() => runQuery("integrity", english ? "Log integrity" : "Integridad del log")}
              disabled={pending !== null}
            >
              {pending === "integrity" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
              {english ? "Log integrity" : "Integridad del log"}
            </button>
            <button
              type="button"
              className="toip-button toip-button-ghost"
              onClick={() => runQuery("health", english ? "Service status" : "Estado del servicio")}
              disabled={pending !== null}
            >
              {pending === "health" ? <Loader2 className="toip-spin" aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
              {english ? "Service status" : "Estado del servicio"}
            </button>
          </div>
        </div>
      </article>

      {queryResult !== null && (
        <div className="toip-result" aria-live="polite">
          <h3>{queryLabel}</h3>
          {lineage && lineage.chain && lineage.chain.length > 0 && (
            <LineageList lineage={lineage} english={english} label={label} />
          )}
          <details className="toip-json" open={!lineage}>
            <summary>{english ? "Response (JSON)" : "Respuesta (JSON)"}</summary>
            <pre>{pretty(queryResult)}</pre>
          </details>
        </div>
      )}
    </div>
  )
}

function isLineage(value: unknown): value is Lineage {
  if (typeof value !== "object" || value === null) return false
  return "status" in value && "record_id" in value && "chain" in value
}

function LineageList({
  lineage,
  english,
  label,
}: {
  lineage: Lineage
  english: boolean
  label: (status: string) => string
}) {
  const chain = lineage.chain ?? []
  return (
    <div className="toip-result">
      <div className={toneClass(lineage.status)}>
        <span>{english ? "Lineage" : "Linaje"}</span>
        <strong>{label(lineage.status)}</strong>
        <code>record_id {lineage.record_id}</code>
        {lineage.roots && lineage.roots.length > 0 && <code>{english ? "roots" : "raíces"} {lineage.roots.join(", ")}</code>}
      </div>
      <ol className="toip-chain">
        {chain.map((node) => (
          <li key={`${node.depth}-${node.record_id}`}>
            <span>
              {english ? "depth" : "profundidad"} {node.depth} · {node.classification ?? "—"} ·{" "}
              {node.signature_valid ? (english ? "valid signature" : "firma válida") : english ? "invalid signature" : "firma inválida"}
            </span>
            <code>{node.record_id}</code>
            <span>{node.issuer || (english ? "unknown issuer" : "emisor desconocido")}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
