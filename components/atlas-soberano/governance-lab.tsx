"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Check, X } from "lucide-react"

import styles from "@/app/atlas-soberano/atlas-soberano.module.css"
import {
  createBookPiEntry,
  redactMexicanPii,
  validateMdX4Contract,
  verifyBookPiChain,
  type BookPiEntry,
  type ContractCheckResult,
} from "@/lib/atlas-soberano/governance"
import type { Locale } from "@/lib/i18n"

const SAMPLE_CONTRACT = JSON.stringify(
  {
    tenant: "rdm-real-del-monte",
    federation: "F3",
    action: "create_expediente",
    consentGranted: true,
    humanApproved: true,
    sovereigntyMode: "territorial-mx",
    expiresAt: "2030-01-01T00:00:00.000Z",
  },
  null,
  2,
)

const SAMPLE_PII =
  "Solicitud de Ana Ruiz, correo ana.ruiz@example.mx, teléfono 771 123 4567, CURP GODE561231HDFRRN09, CLABE 012180001234567890."

const EMPTY_FORM = { actor: "Operador RDM", federation: "F5", action: "expedientes:crear", payloadSummary: "Registro territorial de prueba" }

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`
}

export function GovernanceLab({ locale }: { locale: Locale }) {
  const english = locale === "en"

  const [contractInput, setContractInput] = useState(SAMPLE_CONTRACT)
  const [contractResult, setContractResult] = useState<ContractCheckResult | null>(null)

  const [entries, setEntries] = useState<BookPiEntry[]>([])
  const [chainResult, setChainResult] = useState<{ valid: boolean; reason: string } | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [busy, setBusy] = useState(false)

  const [piiInput, setPiiInput] = useState(SAMPLE_PII)
  const piiResult = useMemo(() => redactMexicanPii(piiInput), [piiInput])

  const seedChain = useCallback(async () => {
    const first = await createBookPiEntry(null, {
      actor: "Kernel TAMV",
      federation: "F1",
      action: "kernel_boot",
      payloadSummary: "Arranque del laboratorio local de gobernanza",
    })
    const second = await createBookPiEntry(first, {
      actor: "Operador RDM",
      federation: "F5",
      action: "expedientes:crear",
      payloadSummary: "Expediente de ejemplo en memoria de sesión",
    })
    setEntries([first, second])
    setChainResult(null)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const first = await createBookPiEntry(null, {
          actor: "Kernel TAMV",
          federation: "F1",
          action: "kernel_boot",
          payloadSummary: "Arranque del laboratorio local de gobernanza",
        })
        const second = await createBookPiEntry(first, {
          actor: "Operador RDM",
          federation: "F5",
          action: "expedientes:crear",
          payloadSummary: "Expediente de ejemplo en memoria de sesión",
        })
        if (!cancelled) setEntries([first, second])
      } catch {
        if (!cancelled) setEntries([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function evaluateContract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setContractResult(validateMdX4Contract(contractInput))
  }

  async function addEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    try {
      const last = entries.length > 0 ? entries[entries.length - 1] : null
      const entry = await createBookPiEntry(last, {
        actor: form.actor,
        federation: form.federation,
        action: form.action,
        payloadSummary: form.payloadSummary,
      })
      setEntries((current) => [...current, entry])
      setChainResult(null)
    } finally {
      setBusy(false)
    }
  }

  function tamperLast() {
    setEntries((current) => {
      if (current.length === 0) return current
      const copy = [...current]
      const last = copy[copy.length - 1]
      copy[copy.length - 1] = { ...last, payloadSummary: `${last.payloadSummary} (alterado)` }
      return copy
    })
    setChainResult(null)
  }

  async function verifyChain() {
    setBusy(true)
    try {
      setChainResult(await verifyBookPiChain(entries))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.labs}>
      <form className={styles.lab} onSubmit={evaluateContract}>
        <h3 className={styles.labTitle}>{english ? "1. MD-X4 contract" : "1. Contrato MD-X4"}</h3>
        <p className={styles.labHint}>
          {english
            ? "Evaluates tenant, federation, allowed action, consent, human approval, sovereignty mode and expiry. Anything missing is denied (fail-closed)."
            : "Evalúa tenant, federación, acción permitida, consentimiento, aprobación humana, modo soberano y vigencia. Lo que falte se deniega (fail-closed)."}
        </p>
        <label className={styles.fieldLabel} htmlFor="mdx4-contract">
          {english ? "Contract JSON" : "Contrato en JSON"}
        </label>
        <textarea
          id="mdx4-contract"
          className={styles.textarea}
          value={contractInput}
          onChange={(event) => setContractInput(event.target.value)}
          spellCheck={false}
        />
        <div className={styles.buttonRow}>
          <button type="submit" className={styles.button}>
            {english ? "Evaluate" : "Evaluar"}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.buttonGhost}`}
            onClick={() => {
              setContractInput(SAMPLE_CONTRACT)
              setContractResult(null)
            }}
          >
            {english ? "Restore example" : "Restaurar ejemplo"}
          </button>
        </div>
        {contractResult && (
          <div className={styles.result} role="status" aria-live="polite">
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>{contractResult.decision}</p>
            <ul className={styles.checks}>
              {contractResult.checks.map((check) => (
                <li key={check.id} className={styles.check}>
                  {check.pass ? (
                    <Check size={15} aria-hidden="true" className={styles.checkPass} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <X size={15} aria-hidden="true" className={styles.checkFail} style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <span>
                    <strong>{check.label}</strong>: {check.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      <div className={styles.lab}>
        <h3 className={styles.labTitle}>{english ? "2. BookPI chain" : "2. Cadena BookPI"}</h3>
        <p className={styles.labHint}>
          {english
            ? "Each receipt hashes its content with SHA-256 in canonical JSON and links to the previous one. Like the original app, it lives in session memory only."
            : "Cada recibo firma su contenido con SHA-256 sobre JSON canónico y enlaza con el anterior. Como en la app original, vive solo en la memoria de la sesión."}
        </p>
        <form onSubmit={addEntry} style={{ display: "grid", gap: 10 }}>
          <label className={styles.fieldLabel} htmlFor="bookpi-summary">
            {english ? "Receipt summary" : "Resumen del recibo"}
          </label>
          <input
            id="bookpi-summary"
            className={styles.input}
            value={form.payloadSummary}
            onChange={(event) => setForm({ ...form, payloadSummary: event.target.value })}
            maxLength={140}
            required
          />
          <div className={styles.buttonRow}>
            <button type="submit" className={styles.button} disabled={busy}>
              {english ? "Add receipt" : "Añadir recibo"}
            </button>
            <button type="button" className={`${styles.button} ${styles.buttonGhost}`} onClick={tamperLast} disabled={entries.length === 0}>
              {english ? "Tamper last" : "Alterar último"}
            </button>
            <button type="button" className={`${styles.button} ${styles.buttonSecondary}`} onClick={verifyChain} disabled={busy || entries.length === 0}>
              {english ? "Verify" : "Verificar"}
            </button>
            <button type="button" className={`${styles.button} ${styles.buttonGhost}`} onClick={() => void seedChain()} disabled={busy}>
              {english ? "Reset" : "Reiniciar"}
            </button>
          </div>
        </form>
        <ol className={styles.chainList}>
          {entries.map((entry) => (
            <li key={entry.hash} className={styles.chainItem}>
              <span>
                <strong>#{entry.index}</strong> {entry.action} · {entry.federation} · {entry.actor}
              </span>
              <span>{entry.payloadSummary}</span>
              <span className={styles.chainHash} title={entry.hash}>
                {shortHash(entry.hash)}
              </span>
            </li>
          ))}
        </ol>
        {chainResult && (
          <div className={styles.result} role="status" aria-live="polite">
            <strong>{chainResult.valid ? (english ? "VALID" : "VÁLIDA") : english ? "BROKEN" : "ROTA"}</strong>
            <br />
            {chainResult.reason}
          </div>
        )}
      </div>

      <div className={styles.lab}>
        <h3 className={styles.labTitle}>{english ? "3. Mexican PII redaction" : "3. Redacción de PII mexicana"}</h3>
        <p className={styles.labHint}>
          {english
            ? "Masks CURP, RFC, CLABE, email and Mexican phone numbers before text enters a proposal or receipt."
            : "Enmascara CURP, RFC, CLABE, correo y teléfono mexicano antes de que el texto entre a una propuesta o recibo."}
        </p>
        <label className={styles.fieldLabel} htmlFor="pii-input">
          {english ? "Text to redact" : "Texto a redactar"}
        </label>
        <textarea
          id="pii-input"
          className={styles.textarea}
          value={piiInput}
          onChange={(event) => setPiiInput(event.target.value)}
          spellCheck={false}
        />
        <div className={styles.result} role="status" aria-live="polite">
          <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
            {piiResult.findings.length === 0
              ? english
                ? "No PII patterns detected"
                : "Sin patrones de PII detectados"
              : piiResult.findings.map((f) => `${f.type} ×${f.count}`).join(" · ")}
          </p>
          {piiResult.redactedText}
        </div>
      </div>
    </div>
  )
}
