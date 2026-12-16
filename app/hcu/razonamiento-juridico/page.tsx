import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HcuLegalReasoningMap } from "@/components/hcu/hcu-legal-reasoning-map"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { resolveLocale } from "@/lib/i18n"

export const metadata: Metadata = {
  title: "HCU · Mapa de razonamiento jurídico | TAMV",
  description: "Mapa circular e interactivo para explorar relaciones entre peticiones, pruebas, normas, valoraciones judiciales y decisión, con procedencia explícita y salvaguardas metodológicas.",
  robots: { index: false, follow: false },
}

type SearchParams = Promise<{ lang?: string }>

export default async function HcuLegalReasoningPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return <TamvAppShell locale={locale}>
    <PageIntro number="HCU / 04" eyebrow={english ? "LEGAL REASONING OBSERVATORY" : "OBSERVATORIO DE RAZONAMIENTO JURÍDICO"} title={english ? "Read the structure," : "Haz visible la estructura,"} accent={english ? "verify every link." : "verifica cada relación."} description={english ? "An HCU view for inspecting argument structure with explicit source provenance. The included graph is a neutral template; it is not a reconstruction of a specific judgment." : "Una vista HCU para inspeccionar la estructura argumental con procedencia explícita. El grafo incluido es una plantilla neutral; no reconstruye una sentencia concreta."} locale={locale} actions={<><LanguageSwitch pathname="/hcu/razonamiento-juridico" locale={locale} /><Link className="text-link" href="/hcu"><ArrowLeft size={16} /> {english ? "Back to HCU observatory" : "Volver al observatorio HCU"}</Link></>} />
    <HcuLegalReasoningMap locale={locale} />
  </TamvAppShell>
}
