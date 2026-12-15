import type { Metadata } from "next"
import { PasswordRecoveryForm } from "@/components/password-recovery-form"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string; token?: string; error?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return { title: english ? "Reset password" : "Restablecer contraseña", robots: { index: false } }
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const locale = resolveLocale(params.lang)
  return <TamvAppShell locale={locale}><section className="auth-section container"><PasswordRecoveryForm locale={locale} token={params.token} invalidToken={params.error === "INVALID_TOKEN"} /></section></TamvAppShell>
}
