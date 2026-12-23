import type { Metadata } from "next"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale } from "@/lib/i18n"
import { AtlasCognitivoClient } from "@/components/knowledge/atlas-cognitivo-client"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return {
    title: english ? "Cognitive Atlas HCU" : "Atlas Cognitivo HCU",
    description: english
      ? "Interactive 3D hypergraph for exploring cognitive domains, directed relationships, scenario assumptions and evidence limits."
      : "Hipergrafo 3D interactivo para explorar dominios cognitivos, relaciones dirigidas, hipótesis de escenarios y límites de evidencia.",
  }
}

export default async function AtlasCognitivoPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  return (
    <TamvAppShell locale={locale}>
      <AtlasCognitivoClient locale={locale} />
    </TamvAppShell>
  )
}
