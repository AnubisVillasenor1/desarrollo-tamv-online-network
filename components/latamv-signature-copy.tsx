"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import type { Locale } from "@/lib/i18n"
import styles from "@/app/latamv/page.module.css"

export function LatamvSignatureCopy({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [copied, setCopied] = useState(false)
  const signature = english
    ? "LATAMV Governance System 2.0\nTAMV Online Network\nDeterministic local evaluator · DEFAULT = DENY\nEngineering specification; not a legal compliance certification."
    : "Sistema de Gobernanza LATAMV 2.0\nTAMV Online Network\nEvaluador local determinista · DEFAULT = DENY\nEspecificación de ingeniería; no es certificación de cumplimiento jurídico."

  async function copySignature() {
    try {
      await navigator.clipboard.writeText(signature)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={styles.signatureCard}>
      <div className={styles.signatureTopline}><span>{english ? "COPYABLE TEXT SIGNATURE" : "FIRMA DE TEXTO COPIABLE"}</span><span>LATAMV / 2.0</span></div>
      <div className={styles.signaturePreview}>
        <strong>{english ? "LATAMV Governance System 2.0" : "Sistema de Gobernanza LATAMV 2.0"}</strong>
        <span>TAMV Online Network</span>
        <span>{english ? "Deterministic local evaluator · DEFAULT = DENY" : "Evaluador local determinista · DEFAULT = DENY"}</span>
        <small>{english ? "Engineering specification · not a legal compliance certification" : "Especificación de ingeniería · no es certificación de cumplimiento jurídico"}</small>
      </div>
      <button className={styles.copyButton} type="button" onClick={copySignature}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? (english ? "Copied" : "Copiada") : (english ? "Copy signature" : "Copiar firma")}
      </button>
      <p className={styles.copyStatus} role="status" aria-live="polite">{copied ? (english ? "Signature copied to clipboard." : "Firma copiada al portapapeles.") : ""}</p>
    </div>
  )
}
