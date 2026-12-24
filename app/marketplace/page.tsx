import type { Metadata } from "next"
import { desc, eq } from "drizzle-orm"
import { ArrowRight, CircleDollarSign, ShieldCheck, Store } from "lucide-react"
import Link from "next/link"
import { PageIntro } from "@/components/shared/page-intro"
import { MarketplaceCatalog } from "@/components/marketplace-catalog"
import { MarketplaceCreatorListings } from "@/components/marketplace-creator-listings"
import { db } from "@/lib/db"
import { creatorMarketplaceProducts } from "@/lib/db/schema"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale } from "@/lib/i18n"
import { buildMarketplaceCatalog, catalogCounts, CREATOR_REVENUE_SHARE } from "@/lib/marketplace/catalog"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "Marketplace | TAMV", description: "Full TAMV catalog: creator and native skills, tools, API groups, programs, modules and extensions, each with verified status, evidence and honest pricing." }
    : { title: "Marketplace | TAMV", description: "Catálogo completo TAMV: skills de creador y nativas, herramientas, grupos de API, programas, módulos y extensiones, cada ficha con estado verificado, evidencia y precio honesto." }
}


export default async function MarketplacePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const items = buildMarketplaceCatalog()
  const counts = catalogCounts(items)
  let creatorProducts: Array<{
    id: string
    title: string
    description: string
    priceMinor: number
    currency: "usd" | "mxn"
  }> = []
  let creatorListingsAvailable = true
  try {
    creatorProducts = await db.select({
      id: creatorMarketplaceProducts.id,
      title: creatorMarketplaceProducts.title,
      description: creatorMarketplaceProducts.description,
      priceMinor: creatorMarketplaceProducts.priceMinor,
      currency: creatorMarketplaceProducts.currency,
    }).from(creatorMarketplaceProducts)
      .where(eq(creatorMarketplaceProducts.status, "approved"))
      .orderBy(desc(creatorMarketplaceProducts.createdAt))
      .limit(24)
  } catch {
    creatorListingsAvailable = false
  }

  return <TamvAppShell locale={locale}>
    <PageIntro
      number="11"
      eyebrow={english ? "DISCOVER / BUILD / SHARE" : "DESCUBRE / CONSTRUYE / COMPARTE"}
      title={english ? "A marketplace" : "Un marketplace"}
      accent={english ? "for useful capabilities." : "para capacidades con propósito."}
      description={english
        ? `The complete TAMV inventory in one place: ${counts.total} records — skills, tools, API groups, programs and services, modules and extensions. Every record states its verified status (functional, partial, fail-closed or declared), its evidence in the repo, and its price only when Edwin has defined one.`
        : `El inventario completo de TAMV en un solo lugar: ${counts.total} fichas — skills, herramientas, grupos de API, programas y servicios, módulos y extensiones. Cada ficha declara su estado verificado (funcional, parcial, fail-closed o declarado), su evidencia en el repo y su precio solo cuando Edwin lo ha definido.`}
      locale={locale}
    />

    <section className="section" aria-labelledby="marketplace-catalog-title">
      <div className="container">
        <div className="marketplace-intro-row">
          <div><p className="eyebrow">{english ? "CAPABILITY INDEX" : "ÍNDICE DE CAPACIDADES"}</p><h2 id="marketplace-catalog-title">{english ? "Explore the catalog." : "Explora el catálogo."}</h2></div>
          <p>{english ? `Assembled from traceable sources: creator skills in .agents/.claude (deduplicated), the native skill registry, real app/api route groups, Isabella catalogs, billing tiers and curated programs. ${counts.byStatus.funcional} functional · ${counts.byStatus.parcial} partial · ${counts.byStatus["fail-closed"]} fail-closed · ${counts.byStatus.declarado} declared. It does not execute tools, enable extensions, guarantee uptime, or grant a license.` : `Formado desde fuentes trazables: skills de creador en .agents/.claude (deduplicadas), registro nativo de skills, grupos reales de rutas app/api, catálogos Isabella, niveles de billing y programas curados. ${counts.byStatus.funcional} funcionales · ${counts.byStatus.parcial} parciales · ${counts.byStatus["fail-closed"]} fail-closed · ${counts.byStatus.declarado} declaradas. No ejecuta herramientas, habilita extensiones, garantiza disponibilidad ni concede una licencia.`}</p>
        </div>
        <MarketplaceCatalog items={items} locale={locale} />
      </div>
    </section>

    <MarketplaceCreatorListings products={creatorProducts} locale={locale} available={creatorListingsAvailable} />

    <section className="section marketplace-commerce" aria-labelledby="marketplace-commerce-title">
      <div className="container marketplace-commerce-grid">
        <div><p className="eyebrow">{english ? "CREATOR ECONOMY / CONNECT EXPRESS" : "ECONOMÍA CREADORA / CONNECT EXPRESS"}</p><h2 id="marketplace-commerce-title">{english ? <>Creators should own <em>their next step.</em></> : <>Que cada creador decida <em>su siguiente paso.</em></>}</h2><p>{english ? "Creators can start Stripe-hosted Express onboarding and submit products for review. The declared revenue share is 75% to creators and 25% to TAMV on the contractually defined net base, subject to legal and tax review." : "Los creadores pueden iniciar el onboarding Express alojado por Stripe y proponer productos para revisión. El reparto declarado es 75% para el creador y 25% para TAMV sobre la base neta definida en contrato, sujeto a revisión jurídica y fiscal."}</p><p><Link className="button button-primary" href="/marketplace/creator">{english ? "Open creator workspace" : "Abrir espacio de creadores"}<ArrowRight aria-hidden="true" /></Link>{" "}<Link className="button" href={english ? "/co-creacion?lang=en" : "/co-creacion"}>{english ? "Co-create with credit and receipt" : "Co-crear con crédito y recibo"}<ArrowRight aria-hidden="true" /></Link></p></div>
        <aside className="marketplace-commerce-card">
          <div className="marketplace-commerce-icon"><Store aria-hidden="true" /></div>
          <h3>{english ? "Sales remain gated" : "Las ventas siguen protegidas"}</h3>
          <ul>
            <li><ShieldCheck aria-hidden="true" /><span>{english ? "Express onboarding is server-verified" : "El onboarding Express se verifica en servidor"}</span></li>
            <li><CircleDollarSign aria-hidden="true" /><span>{english ? CREATOR_REVENUE_SHARE.noteEn : CREATOR_REVENUE_SHARE.noteEs}</span></li>
            <li><ArrowRight aria-hidden="true" /><span>{english ? "No checkout or payout until verified billing, refunds, and net-base terms are ready" : "Sin checkout ni liquidación hasta validar facturación, reembolsos y base neta"}</span></li>
          </ul>
        </aside>
      </div>
    </section>
  </TamvAppShell>
}
