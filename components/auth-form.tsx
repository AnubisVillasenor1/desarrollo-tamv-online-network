"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Input } from "@/components/ui/input"
import { PortalCheckboxField, PortalField, PortalFieldGroup } from "@/components/shared/portal-form-fields"
import { authClient } from "@/lib/auth-client"
import type { Locale } from "@/lib/i18n"
import { ACCOUNT_POLICY_VERSION } from "@/lib/account-policy"

export function AuthForm({ mode, locale = "es", redirectTo = "/portal", githubEnabled = false }: { mode: "sign-in" | "sign-up"; locale?: Locale; redirectTo?: string; githubEnabled?: boolean }) {
  const router = useRouter()
  const english = locale === "en"
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [acceptedPolicy, setAcceptedPolicy] = useState(false)
  const [verificationSent, setVerificationSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === "sign-up"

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
    try {
      let callbackURL: string | undefined
      if (isSignUp) {
        const proofResponse = await fetch("/api/account/consent/proof", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ accepted: true, email: normalizedEmail, policyVersion: ACCOUNT_POLICY_VERSION }),
        })
        const proofPayload = await proofResponse.json().catch(() => ({})) as { proof?: string }
        if (!proofResponse.ok || !proofPayload.proof) {
          throw new Error("consent_proof_unavailable")
        }
        const verificationCallback = new URL("/portal/consent", window.location.origin)
        verificationCallback.searchParams.set("proof", proofPayload.proof)
        verificationCallback.searchParams.set("next", redirectTo)
        callbackURL = verificationCallback.toString()
      }

      const result = isSignUp
        ? await authClient.signUp.email({ email: normalizedEmail, password, name: normalizedName, callbackURL })
        : await authClient.signIn.email({ email: normalizedEmail, password })
      if (result.error) {
        setError(isSignUp
          ? (english ? "We could not create the account. Check the details or try signing in if you already registered." : "No pudimos crear la cuenta. Revisa los datos o inicia sesión si ya te registraste.")
          : (english ? "We could not sign in. Check your details and try again." : "No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo."))
        return
      }

      if (isSignUp) {
        setVerificationSent(true)
        return
      }

      router.push(redirectTo)
      router.refresh()
    } catch {
      setError(english ? "We could not connect to the account service. Please try again." : "No fue posible conectar con el servicio de cuentas. Inténtalo de nuevo.")
    } finally {
      setLoading(false)
    }
  }

  async function startGitHubSignUp() {
    if (!githubEnabled || !isSignUp || loading) return
    setError(null)
    if (!acceptedPolicy) {
      setError(english ? "Accept the privacy and participation policy to continue." : "Acepta la política de privacidad y participación para continuar.")
      return
    }

    const emailInput = document.getElementById("account-email") as HTMLInputElement | null
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail || !emailInput?.checkValidity()) {
      emailInput?.reportValidity()
      setError(english ? "Enter the same email address that GitHub verifies." : "Escribe el mismo correo electrónico que GitHub tiene verificado.")
      return
    }

    setLoading(true)
    try {
      const proofResponse = await fetch("/api/account/consent/proof", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ accepted: true, email: normalizedEmail, policyVersion: ACCOUNT_POLICY_VERSION }),
      })
      const proofPayload = await proofResponse.json().catch(() => ({})) as { proof?: string }
      if (!proofResponse.ok || !proofPayload.proof) throw new Error("consent_proof_unavailable")

      const callbackURL = new URL("/portal/consent", window.location.origin)
      callbackURL.searchParams.set("proof", proofPayload.proof)
      callbackURL.searchParams.set("next", redirectTo)
      const result = await authClient.signIn.social({ provider: "github", callbackURL: callbackURL.toString() })
      if (result.error) {
        setError(english ? "GitHub sign-up could not be started. Check the email and try again." : "No se pudo iniciar el registro con GitHub. Revisa el correo e inténtalo de nuevo.")
      }
    } catch {
      setError(english ? "GitHub sign-up is unavailable right now. Please try again." : "El registro con GitHub no está disponible ahora. Inténtalo de nuevo.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <p className="eyebrow">{english ? "RESEARCH PORTAL" : "PORTAL DE INVESTIGACIÓN"}</p>
      <h1 id="auth-title">{verificationSent ? (english ? "Check your email." : "Revisa tu correo.") : isSignUp ? (english ? "Create your research space." : "Crea tu espacio de investigación.") : (english ? "Continue your work." : "Continúa tu trabajo.")}</h1>
      <p className="auth-description" role={verificationSent ? "status" : undefined}>{verificationSent ? (english ? "We sent a verification link. Open it to verify your address, then confirm your policy acceptance to continue." : "Enviamos un enlace de verificación. Ábrelo para verificar tu correo y después confirmar la aceptación de la política.") : isSignUp ? (english ? "Save proposals, evidence, and simulations in your own profile." : "Guarda propuestas, evidencia y simulaciones bajo tu propio perfil.") : (english ? "Access your proposals, researcher identity, and HCU runs." : "Accede a tus propuestas, identidad de investigación y ejecuciones HCU.")}</p>
      {verificationSent ? (
        <p className="auth-switch"><Link href="/sign-in">{english ? "Continue to sign in" : "Continuar al inicio de sesión"}</Link></p>
      ) : (
        <>
          <form className="portal-form" onSubmit={handleSubmit}>
            <PortalFieldGroup>
              {isSignUp && <PortalField id="account-name" label={english ? "Account name" : "Nombre de cuenta"}><Input id="account-name" value={name} onChange={(event) => setName(event.target.value)} name="name" autoComplete="name" minLength={2} maxLength={100} required /></PortalField>}
              <PortalField id="account-email" label={english ? "Email address" : "Correo electrónico"}><Input id="account-email" value={email} onChange={(event) => setEmail(event.target.value)} name="email" type="email" autoComplete="email" maxLength={254} required /></PortalField>
              <PortalField id="account-password" label={english ? "Password" : "Contraseña"} description={isSignUp ? (english ? "Use at least 8 characters. Do not reuse a password from another service." : "Usa al menos 8 caracteres. No reutilices una contraseña de otro servicio.") : undefined}><Input id="account-password" value={password} onChange={(event) => setPassword(event.target.value)} name="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} minLength={8} maxLength={128} required /></PortalField>
              {isSignUp && <PortalField id="account-confirm-password" label={english ? "Confirm password" : "Confirmar contraseña"}><Input id="account-confirm-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></PortalField>}
            </PortalFieldGroup>
            {isSignUp && <PortalCheckboxField id="privacy-policy" checked={acceptedPolicy} onCheckedChange={setAcceptedPolicy} required label={english ? "I accept the privacy and participation policy." : "Acepto la política de privacidad y participación."} description={<Link href={english ? "/privacidad?lang=en" : "/privacidad"} target="_blank" rel="noopener noreferrer">{english ? "Read the privacy policy" : "Consultar política de privacidad"}</Link>} />}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-copper" type="submit" disabled={loading || (isSignUp && !acceptedPolicy)}>{loading ? (english ? "Processing…" : "Procesando…") : isSignUp ? (english ? "Create account" : "Crear cuenta") : (english ? "Sign in" : "Iniciar sesión")}</button>
          </form>
          {isSignUp && githubEnabled && <div className="auth-social-entry">
            <p className="auth-description">{english ? "Use the same email address that GitHub has verified. Your privacy acceptance is recorded after sign-in." : "Usa el mismo correo que GitHub tiene verificado. La aceptación de privacidad se registra después del acceso."}</p>
            <button className="button button-secondary" type="button" onClick={() => void startGitHubSignUp()} disabled={loading || !acceptedPolicy || !email.trim()}>
              {loading ? (english ? "Connecting to GitHub…" : "Conectando con GitHub…") : (english ? "Continue with GitHub" : "Continuar con GitHub")}
            </button>
          </div>}
          <p className="auth-switch">{isSignUp ? (english ? "Already have an account? " : "¿Ya tienes cuenta? ") : (english ? "New to the portal? " : "¿Aún no tienes cuenta? ")}<Link href={(isSignUp ? "/sign-in" : "/sign-up") + (english ? "?lang=en&callbackURL=" : "?callbackURL=") + encodeURIComponent(redirectTo)}>{isSignUp ? (english ? "Sign in" : "Inicia sesión") : (english ? "Create an account" : "Crea una cuenta")}</Link></p>
          {!isSignUp && <p className="auth-switch"><Link href={english ? "/forgot-password?lang=en" : "/forgot-password"}>{english ? "Forgot your password?" : "¿Olvidaste tu contraseña?"}</Link></p>}
          <p className="auth-privacy">{english ? "An account does not verify academic identity. Private data stays in your portal and authorized workflows." : "La cuenta no acredita identidad académica. Los datos privados solo aparecen en tu portal y en funciones autorizadas."}</p>
        </>
      )}
    </section>
  )
}
