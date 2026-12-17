"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { PortalField } from "@/components/shared/portal-form-fields"
import { authClient } from "@/lib/auth-client"
import type { Locale } from "@/lib/i18n"

export function AccountSettingsForm({ locale, initialName, email }: { locale: Locale; initialName: string; email: string }) {
  const english = locale === "en"
  const [name, setName] = useState(initialName)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(false)
    const normalizedName = name.trim()
    if (normalizedName.length < 2 || normalizedName.length > 100) {
      setError(english ? "The display name must contain 2–100 characters." : "El nombre visible debe tener entre 2 y 100 caracteres.")
      return
    }
    setPending(true)
    try {
      const result = await authClient.updateUser({ name: normalizedName })
      if (result.error) {
        setError(english ? "The profile could not be saved. Please retry." : "No fue posible guardar el perfil. Inténtalo de nuevo.")
        return
      }
      setName(normalizedName)
      setSuccess(true)
    } catch {
      setError(english ? "The account service is temporarily unavailable." : "El servicio de cuentas no está disponible temporalmente.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="auth-card" aria-labelledby="account-settings-title">
      <p className="eyebrow">{english ? "PERSONAL ACCOUNT" : "CUENTA PERSONAL"}</p>
      <h2 id="account-settings-title">{english ? "Profile settings" : "Ajustes del perfil"}</h2>
      <p className="auth-description">{english ? "Update your public-facing display name. Your email remains unchanged and is shown here for account identification." : "Actualiza tu nombre visible. Tu correo no se modifica y se muestra aquí para identificar la cuenta."}</p>
      <p><strong>{english ? "Account email" : "Correo de la cuenta"}:</strong> <span>{email}</span></p>
      <form className="portal-form" onSubmit={handleSubmit}>
        <PortalField id="profile-display-name" label={english ? "Display name" : "Nombre visible"}><Input id="profile-display-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={100} required /></PortalField>
        {error && <p className="form-error" role="alert">{error}</p>}
        {success && <p role="status" className="form-success">{english ? "Profile updated." : "Perfil actualizado."}</p>}
        <button className="button button-copper" type="submit" disabled={pending}>{pending ? (english ? "Saving…" : "Guardando…") : (english ? "Save profile" : "Guardar perfil")}</button>
      </form>
      <div className="governance-notice">
        <p>{english ? "Security: password recovery is available through the sign-in screen. Password reset invalidates existing sessions. Account erasure is not exposed until the repository's restrictive audit and collaboration references have a tested anonymization/retention migration." : "Seguridad: la recuperación de contraseña está disponible desde el inicio de sesión. El restablecimiento invalida las sesiones existentes. El borrado de cuenta no se habilita hasta disponer de una migración de anonimización/retención probada para las referencias restrictivas de auditoría y colaboración."}</p>
      </div>
    </div>
  )
}
