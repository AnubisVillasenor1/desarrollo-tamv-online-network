import type { Metadata } from "next"
import { TamvInstitutionalSite } from "@/components/tamv-institutional-site"
import { resolveLocale } from "@/lib/i18n"
import { localizedMetadata } from "@/lib/seo"

export const dynamic = "force-dynamic"
type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return localizedMetadata("/", locale, english
    ? { title: "TAMV — Learn, research and create together", description: "Discover TAMV, create your profile, join community conversations and explore open research and technology at your own pace.", openGraph: { locale: "en_US", title: "TAMV — Learn, research and create together" } }
    : { title: "TAMV — Aprende, investiga y crea en comunidad", description: "Conoce TAMV, crea tu perfil, participa en conversaciones de la comunidad y explora investigación y tecnología abierta a tu ritmo.", openGraph: { locale: "es_MX", title: "TAMV — Aprende, investiga y crea en comunidad" } })
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  return <TamvInstitutionalSite locale={locale} />
}
