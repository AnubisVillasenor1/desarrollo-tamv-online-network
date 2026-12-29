import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccountSettingsForm } from "@/components/account-settings-form"
import { PushNotificationsToggle } from "@/components/push/push-notifications-toggle"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { getServerSession } from "@/lib/auth-helpers"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return { title: english ? "Account settings" : "Ajustes de cuenta", robots: { index: false } }
}

export default async function AccountSettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const session = await getServerSession()
  if (!session?.user) redirect(locale === "en" ? "/sign-in?lang=en&callbackURL=%2Fajustes" : "/sign-in?callbackURL=%2Fajustes")
  return (
    <TamvAppShell locale={locale}>
      <section className="section container">
        <AccountSettingsForm locale={locale} initialName={session.user.name ?? ""} email={session.user.email} />
        <PushNotificationsToggle locale={locale} />
      </section>
    </TamvAppShell>
  )
}
