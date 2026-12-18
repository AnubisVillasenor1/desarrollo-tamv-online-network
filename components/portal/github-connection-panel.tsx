"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"

export function GitHubConnectionPanel({ linked, emailVerified }: { linked: boolean; emailVerified: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function linkGitHub() {
    if (busy || linked || !emailVerified) return
    setError(null)
    setBusy(true)
    try {
      const result = await authClient.linkSocial({
        provider: "github",
        callbackURL: `${window.location.origin}/portal/perfil?github=linked`,
      })
      if (result.error) {
        setError("No fue posible vincular GitHub. Verifica que el correo de tu cuenta TAMV esté confirmado e inténtalo de nuevo.")
      }
    } catch {
      setError("El vínculo con GitHub no está disponible ahora. Inténtalo de nuevo más tarde.")
    } finally {
      setBusy(false)
    }
  }

  return <section className="portal-content-card" aria-labelledby="github-link-heading">
    <p className="eyebrow">GITHUB · ACCESO DE CUENTA</p>
    <h3 id="github-link-heading">Cuenta GitHub</h3>
    <p>Vincula GitHub desde tu sesión TAMV verificada. Esto no cambia tu perfil público ni comparte tus datos privados.</p>
    {linked ? (
      <p className="form-status" role="status">Tu cuenta GitHub está vinculada a esta cuenta TAMV. No se muestran ni se exponen tokens.</p>
    ) : !emailVerified ? (
      <p className="form-note" role="status">Verifica el correo de tu cuenta TAMV antes de vincular GitHub.</p>
    ) : (
      <button className="button button-secondary" type="button" onClick={() => void linkGitHub()} disabled={busy}>
        {busy ? "Abriendo GitHub…" : "Vincular cuenta GitHub"}
      </button>
    )}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>
}
