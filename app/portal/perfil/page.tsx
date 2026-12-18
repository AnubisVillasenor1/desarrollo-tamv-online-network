import type { Metadata } from "next"
import { OrcidConnectionPanel } from "@/components/portal/orcid-connection-panel"
import { GitHubConnectionPanel } from "@/components/portal/github-connection-panel"
import { ProfileForm, type ProfileFormValue } from "@/components/portal/profile-form"
import { PortalNav } from "@/components/portal/portal-nav"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { requireUser } from "@/lib/auth-helpers"
import { getOrcidConnectionView } from "@/lib/orcid/service"
import { getUserResearchProfile } from "@/lib/research/queries"
import { db } from "@/lib/db"
import { account as authAccount } from "@/lib/db/schema"
import { and, eq } from "drizzle-orm"

export const metadata: Metadata = { title: "Identidad de investigación", robots: { index: false } }
export const dynamic = "force-dynamic"

type SearchParams = Promise<{ orcid?: string | string[] }>

export default async function ResearcherProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const account = await requireUser("/portal/perfil")
  const [profile, connection, githubAccount, params] = await Promise.all([
    getUserResearchProfile(account.id),
    getOrcidConnectionView(account.id),
    db.select({ id: authAccount.id }).from(authAccount).where(and(eq(authAccount.userId, account.id), eq(authAccount.providerId, "github"))).limit(1),
    searchParams,
  ])
  const orcidOutcome = Array.isArray(params.orcid) ? params.orcid[0] : params.orcid
  const initialOrcidOutcome = orcidOutcome && ["linked", "cancelled", "failed", "conflict", "unavailable"].includes(orcidOutcome)
    ? orcidOutcome
    : null
  const initial: ProfileFormValue = profile ? {
    publicName: profile.publicName,
    affiliation: profile.affiliation,
    orcid: profile.orcid,
    isni: profile.isni,
    researchLines: profile.researchLines,
    isPublic: profile.isPublic,
    tri: profile.tri,
    verificationStatus: profile.verificationStatus,
  } : {
    publicName: account.name,
    affiliation: null,
    orcid: null,
    isni: null,
    researchLines: [],
    isPublic: false,
    tri: null,
    verificationStatus: "declared",
  }
  return <TamvAppShell><section className="portal-section container"><header className="portal-page-heading"><p className="eyebrow">IDENTIDAD DE INVESTIGACIÓN</p><h1>Una ficha bajo tu control.</h1><p>Completa datos de atribución y decide si quieres aparecer en el directorio público. El identificador TRI se asigna al guardar por primera vez.</p></header><PortalNav active="/portal/perfil" /><div className="portal-content-card profile-editor"><div><p className="eyebrow">PERFIL</p><h2>Información profesional</h2><p>El estado de verificación se conserva como declarado hasta una comprobación externa.</p></div><div className="profile-editor-main"><ProfileForm initial={initial} profileExists={profile !== null} canImportOrcid={connection?.status === "active"} /><GitHubConnectionPanel linked={githubAccount.length > 0} emailVerified={account.emailVerified} /><OrcidConnectionPanel initial={connection} initialOutcome={initialOrcidOutcome} declaredOrcid={initial.orcid} /></div></div></section></TamvAppShell>
}
