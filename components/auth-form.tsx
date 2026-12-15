"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Input } from "@/components/ui/input"
import { PortalCheckboxField, PortalField, PortalFieldGroup } from "@/components/shared/portal-form-fields"
import { authClient } from "@/lib/auth-client"
import type { Locale } from "@/lib/i18n"
import { ACCOUNT_POLICY_VERSION } from "@/lib/account-policy"

export function AuthForm({ mode, locale = "es", redirectTo = "/portal" }: { mode: "sign-in" | "sign-up"; locale?: Locale; redirectTo?: string }) {
  const router = useRouter()
  const english = locale === "en"
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [acceptedPolicy, setAcceptedPolicy] = useState(false)
  const [consentPending, setConsentPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === "sign-up"

  async function persistPolicyConsent() {
    const response = await fetch("/api/account/consent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ accepted: true, policyVersion: ACCOUNT_POLICY_VERSION }),
    })
    const payload = await response.json().catch(() => ({})) as { error?: string }
    if (!response.ok) throw new Error(payload.error || "policy_consent_persistence_failed")
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const normalizedEmail = email.trim().toLowerCase()
    const normalizedName = name.trim()

    if (isSignUp && normalizedName.length < 2) {
      setError(english ? "Enter a name with at least 2 characters." : "Escribe un nombre de al menos 2 caracteres.")
      return
    }
    if (isSignUp && password !== confirmPassword) {
      setError(english ? "The passwords do not match." : "Las contraseñas no coinciden.")
      return
    }
    if (isSignUp && !acceptedPolicy) {
      setError(english ? "Accept the privacy and participation policy to continue." : "Acepta la política de privacidad y participación para continuar.")
      return
    }

    setLoading(true)
    let accountCreated = false
    const retryingConsent = isSignUp && consentPending
    try {
      if (retryingConsent) {
        await persistPolicyConsent()
        setConsentPending(false)
        router.push(redirectTo)
        router.refresh()
        return
      }
      const result = isSignUp
        ? await authClient.signUp.email({ email: normalizedEmail, password, name: normalizedName })
        : await authClient.signIn.email({ email: normalizedEmail, password })
      if (result.error) {
        setError(isSignUp
          ? (english ? "We could not create the account. Check the details or try signing in if you already registered." : "No pudimos crear la cuenta. Revisa los datos o inicia sesión si ya te registraste.")
          : (english ? "We could not sign in. Check your details and try again." : "No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo."))
        return
      }
      if (isSignUp) {
        accountCreated = true
        setConsentPending(true)
        await persistPolicyConsent()
        setConsentPending(false)
      }
      router.push(redirectTo)
      router.refresh()
    } catch {
      setError(accountCreated || retryingConsent
        ? (english ? "Your account exists, but we could not save the policy acceptance. Submit again to retry this record; the account will not be created twice." : "La cuenta ya existe, pero no pudimos guardar la aceptación de la política. Envía de nuevo para reintentar el registro; no se creará otra cuenta.")
        : (english ? "We could not connect to the account service. Please try again." : "No fue posible conectar con el servicio de cuentas. Inténtalo de nuevo."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <p className="eyebrow">{english ? "RESEARCH PORTAL" : "PORTAL DE INVESTIGACIÓN"}</p>
      <h1 id="auth-title">{isSignUp ? (english ? "Create your research space." : "Crea tu espacio de investigación.") : (english ? "Continue your work." : "Continúa tu trabajo.")}</h1>
      <p className="auth-description">{isSignUp ? (english ? "Save proposals, evidence, and simulations in your own profile." : "Guarda propuestas, evidencia y simulaciones bajo tu propio perfil.") : (english ? "Access your proposals, researcher identity, and HCU runs." : "Accede a tus propuestas, identidad de investigación y ejecuciones HCU.")}</p>
      <form className="portal-form" onSubmit={handleSubmit}>
        <PortalFieldGroup>
          {isSignUp && <PortalField id="account-name" label={english ? "Account name" : "Nombre de cuenta"}><Input id="account-name" value={name} onChange={(event) => setName(event.target.value)} name="name" autoComplete="name" minLength={2} maxLength={100} required /></PortalField>}
          <PortalField id="account-email" label={english ? "Email address" : "Correo electrónico"}><Input id="account-email" value={email} onChange={(event) => setEmail(event.target.value)} name="email" type="email" autoComplete="email" maxLength={254} required /></PortalField>
          <PortalField id="account-password" label={english ? "Password" : "Contraseña"} description={isSignUp ? (english ? "Use at least 8 characters. Do not reuse a password from another service." : "Usa al menos 8 caracteres. No reutilices una contraseña de otro servicio.") : undefined}><Input id="account-password" value={password} onChange={(event) => setPassword(event.target.value)} name="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} minLength={8} maxLength={128} required /></PortalField>
          {isSignUp && <PortalField id="account-confirm-password" label={english ? "Confirm password" : "Confirmar contraseña"}><Input id="account-confirm-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></PortalField>}
        </PortalFieldGroup>
        {isSignUp && <PortalCheckboxField id="privacy-policy" checked={acceptedPolicy} onCheckedChange={setAcceptedPolicy} required label={english ? "I accept the privacy and participation policy." : "Acepto la política de privacidad y participación."} description={<Link href={english ? "/privacidad?lang=en" : "/privacidad"} target="_blank" rel="noopener noreferrer">{english ? "Read the privacy policy" : "Consultar política de privacidad"}</Link>} />}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-copper" type="submit" disabled={loading || (isSignUp && !acceptedPolicy)}>{loading ? (english ? "Processing…" : "Procesando…") : isSignUp ? (consentPending ? (english ? "Retry policy record" : "Reintentar registro de aceptación") : (english ? "Create account" : "Crear cuenta")) : (english ? "Sign in" : "Iniciar sesión")}</button>
      </form>
      <p className="auth-switch">{isSignUp ? (english ? "Already have an account? " : "¿Ya tienes cuenta? ") : (english ? "New to the portal? " : "¿Aún no tienes cuenta? ")}<Link href={(isSignUp ? "/sign-in" : "/sign-up") + (english ? "?lang=en&callbackURL=" : "?callbackURL=") + encodeURIComponent(redirectTo)}>{isSignUp ? (english ? "Sign in" : "Inicia sesión") : (english ? "Create an account" : "Crea una cuenta")}</Link></p>
      {!isSignUp && <p className="auth-switch"><Link href={english ? "/forgot-password?lang=en" : "/forgot-password"}>{english ? "Forgot your password?" : "¿Olvidaste tu contraseña?"}</Link></p>}
      <p className="auth-privacy">{english ? "An account does not verify academic identity. Private data stays in your portal and authorized workflows." : "La cuenta no acredita identidad académica. Los datos privados solo aparecen en tu portal y en funciones autorizadas."}</p>
    </section>
  )
}
