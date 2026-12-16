"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export function ConsentConfirmation({ proof, nextPath, policyVersion }: { proof: string; nextPath: string; policyVersion: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirmAcceptance() {
    setPending(true)
    setError(null)
    try {
      const response = await fetch("/api/account/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          accepted: true,
          policyVersion,
          proof,
        }),
      })
      if (!response.ok) throw new Error("consent_confirmation_failed")
      router.replace(nextPath)
      router.refresh()
    } catch {
      setError("No pudimos registrar la aceptación. Vuelve a intentarlo.")
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="consent-title">
      <p className="eyebrow">CUENTA VERIFICADA</p>
      <h1 id="consent-title">Confirma la aceptación de la política.</h1>
      <p className="auth-description">Tu correo ya está verificado. Confirma para guardar la aceptación vinculada a tu cuenta y continuar a tu espacio privado.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-copper" type="button" onClick={confirmAcceptance} disabled={pending}>
        {pending ? "Guardando…" : "Confirmar y continuar"}
      </button>
    </section>
  )
}
