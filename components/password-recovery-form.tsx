"use client"

import { useState } from "react"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import { PortalField, PortalFieldGroup } from "@/components/shared/portal-form-fields"
import { authClient } from "@/lib/auth-client"
import type { Locale } from "@/lib/i18n"

export function PasswordRecoveryForm({ locale, token, invalidToken = false }: { locale: Locale; token?: string; invalidToken?: boolean }) {
  const english = locale === "en"
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const resetting = Boolean(token)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(false)
    if (resetting && password !== confirmPassword) {
      setError(english ? "The passwords do not match." : "Las contraseñas no coinciden.")
      return
    }
    if (resetting && password.length < 8) {
      setError(english ? "Use at least 8 characters." : "Usa al menos 8 caracteres.")
      return
    }

    setPending(true)
    try {
      if (resetting && token) {
        const result = await authClient.resetPassword({ newPassword: password, token })
        if (result.error) {
          setError(english ? "The link is invalid or expired. Request a new reset link." : "El enlace no es válido o ha caducado. Solicita uno nuevo.")
          return
        }
        setSuccess(true)
        return
      }

      const result = await authClient.requestPasswordReset({
        email: email.trim().toLowerCase(),
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (result.error) {
        setError(english ? "We could not process the request. Check the address or try again later." : "No pudimos procesar la solicitud. Revisa la dirección o inténtalo más tarde.")
        return
      }
      // Use the same confirmation regardless of whether the account exists.
      setSuccess(true)
    } catch {
      setError(english ? "The account service is temporarily unavailable. Please retry." : "El servicio de cuentas no está disponible temporalmente. Inténtalo de nuevo.")
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="password-recovery-title">
      <p className="eyebrow">{english ? "ACCOUNT SECURITY" : "SEGURIDAD DE LA CUENTA"}</p>
      <h1 id="password-recovery-title">{resetting ? (english ? "Choose a new password." : "Elige una contraseña nueva.") : (english ? "Recover your account." : "Recupera tu cuenta.")}</h1>
      <p className="auth-description">{resetting ? (english ? "Use a unique password of at least 8 characters. The reset token is single-use and time-limited." : "Usa una contraseña única de al menos 8 caracteres. El token de restablecimiento es de un solo uso y tiene caducidad.") : (english ? "We will send instructions if an account is associated with that address. The response does not reveal whether an account exists." : "Enviaremos instrucciones si existe una cuenta asociada a esa dirección. La respuesta no revela si la cuenta existe.")}</p>
      {invalidToken && !resetting && <p className="form-error" role="alert">{english ? "This reset link is invalid or expired. Request another link below." : "Este enlace de restablecimiento no es válido o ha caducado. Solicita otro a continuación."}</p>}
      {success ? (
        <div role="status" className="form-success">
          <p>{resetting ? (english ? "Your password was updated. Sign in with the new password." : "Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.") : (english ? "If the address matches an account, reset instructions have been sent. Check your inbox and spam folder." : "Si la dirección corresponde a una cuenta, se enviaron instrucciones. Revisa tu bandeja de entrada y correo no deseado.")}</p>
          <Link className="button button-copper" href="/sign-in">{english ? "Continue to sign in" : "Continuar al inicio de sesión"}</Link>
        </div>
      ) : (
        <form className="portal-form" onSubmit={handleSubmit}>
          <PortalFieldGroup>
            {resetting ? (
              <>
                <PortalField id="new-password" label={english ? "New password" : "Nueva contraseña"}><Input id="new-password" value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></PortalField>
                <PortalField id="confirm-new-password" label={english ? "Confirm new password" : "Confirmar contraseña nueva"}><Input id="confirm-new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></PortalField>
              </>
            ) : (
              <PortalField id="recovery-email" label={english ? "Email address" : "Correo electrónico"}><Input id="recovery-email" value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" maxLength={254} required /></PortalField>
            )}
          </PortalFieldGroup>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-copper" type="submit" disabled={pending || (resetting && !token)}>{pending ? (english ? "Processing…" : "Procesando…") : resetting ? (english ? "Update password" : "Actualizar contraseña") : (english ? "Send recovery instructions" : "Enviar instrucciones")}</button>
        </form>
      )}
      <p className="auth-switch"><Link href="/sign-in">{english ? "Return to sign in" : "Volver al inicio de sesión"}</Link></p>
    </section>
  )
}
