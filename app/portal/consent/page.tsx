import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ConsentConfirmation } from "@/components/portal/consent-confirmation"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { requireUser } from "@/lib/auth-helpers"
import { verifyAccountPolicyProof } from "@/lib/account-policy-proof"
import { resolveInternalRedirect } from "@/lib/safe-redirect"
import { ACCOUNT_POLICY_VERSION } from "@/lib/account-policy"

export const metadata: Metadata = { title: "Confirmar política de cuenta", robots: { index: false } }
export const dynamic = "force-dynamic"

type SearchParams = Promise<{ proof?: string; next?: string }>

export default async function AccountConsentPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const proof = typeof params.proof === "string" ? params.proof : ""
  const nextPath = resolveInternalRedirect(params.next)
  const callbackPath = `/portal/consent?proof=${encodeURIComponent(proof)}&next=${encodeURIComponent(nextPath)}`
  const account = await requireUser(callbackPath)

  if (!account.emailVerified) {
    redirect(`/sign-in?next=${encodeURIComponent(callbackPath)}`)
  }

  if (!proof || !verifyAccountPolicyProof(proof, account.email)) {
    return (
      <TamvAppShell>
        <main className="auth-section container">
          <section className="auth-card" aria-labelledby="consent-error-title">
            <p className="eyebrow">ENLACE NO VÁLIDO</p>
            <h1 id="consent-error-title">No pudimos confirmar el registro.</h1>
            <p className="auth-description" role="alert">Este enlace venció o no corresponde a la cuenta verificada. Vuelve a iniciar el registro.</p>
          </section>
        </main>
      </TamvAppShell>
    )
  }

  return (
    <TamvAppShell>
      <main className="auth-section container">
        <ConsentConfirmation proof={proof} nextPath={nextPath} policyVersion={ACCOUNT_POLICY_VERSION} />
      </main>
    </TamvAppShell>
  )
}
