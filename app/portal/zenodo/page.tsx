import type { Metadata } from "next"
import { PortalNav } from "@/components/portal/portal-nav"
import { ZenodoConnectionPanel } from "@/components/portal/zenodo-connection-panel"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { requireUser } from "@/lib/auth-helpers"
import { getZenodoConnectionView } from "@/lib/zenodo/service"

export const metadata: Metadata = { title: "Vincular Zenodo", robots: { index: false } }
export const dynamic = "force-dynamic"

type SearchParams = Promise<{ zenodo?: string | string[] }>
const VALID_OUTCOMES = ["linked", "cancelled", "failed", "conflict", "unavailable"] as const

export default async function ZenodoAccountPage({ searchParams }: { searchParams: SearchParams }) {
  const account = await requireUser("/portal/zenodo")
  const [connection, params] = await Promise.all([getZenodoConnectionView(account.id), searchParams])
  const rawOutcome = Array.isArray(params.zenodo) ? params.zenodo[0] : params.zenodo
  const outcome = VALID_OUTCOMES.find((candidate) => candidate === rawOutcome) ?? null
  return <TamvAppShell><section className="portal-section container">
    <header className="portal-page-heading"><p className="eyebrow">CUENTA DE INVESTIGACIÓN</p><h1>Zenodo, bajo tu autorización.</h1><p>Vincula tu cuenta para preparar futuras funciones de depósito. Autorizar no crea depósitos, no sube archivos ni cambia la visibilidad de tus datos.</p></header>
    <PortalNav active="/portal/integraciones" />
    <div className="portal-content-card profile-editor"><ZenodoConnectionPanel initial={connection} initialOutcome={outcome} /></div>
  </section></TamvAppShell>
}
