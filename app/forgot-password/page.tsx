import type { Metadata } from "next"
import { PasswordRecoveryForm } from "@/components/password-recovery-form"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return { title: english ? "Recover account" : "Recuperar cuenta", robots: { index: false } }
}

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  return <TamvAppShell locale={locale}><section className="auth-section container"><PasswordRecoveryForm locale={locale} /></section></TamvAppShell>
}
