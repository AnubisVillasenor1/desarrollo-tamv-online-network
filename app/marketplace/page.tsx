import type { Metadata } from "next"
import { desc, eq } from "drizzle-orm"
import { ArrowRight, CircleDollarSign, ShieldCheck, Store } from "lucide-react"
import Link from "next/link"
import { PageIntro } from "@/components/shared/page-intro"
import { MarketplaceCatalog, type MarketplaceItem } from "@/components/marketplace-catalog"
import { MarketplaceCreatorListings } from "@/components/marketplace-creator-listings"
import { db } from "@/lib/db"
import { creatorMarketplaceProducts } from "@/lib/db/schema"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale, type Locale } from "@/lib/i18n"
import { ISABELLA_API_GROUPS, ISABELLA_MODULES } from "@/services/isabella/src/isabella/library"
import { CUSTOMIZATION_CATALOG } from "@/services/isabella/src/customization/catalog"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "Marketplace | TAMV", description: "Explore the documented tools, skills, APIs, application modules, and extensions in the TAMV ecosystem." }
    : { title: "Marketplace | TAMV", description: "Explora herramientas, skills, APIs, módulos de aplicaciones y extensiones documentados en el ecosistema TAMV." }
}

function buildMarketplaceItems(locale: Locale): MarketplaceItem[] {
  const english = locale === "en"
  const skills: MarketplaceItem[] = CUSTOMIZATION_CATALOG
    .filter((entry) => entry.kind === "skill")
    .map((entry) => ({
      id: entry.id,
      name: entry.displayName ?? entry.id,
      category: "skills",
      description: entry.description,
      version: entry.version,
      classification: entry.kind === "skill" ? entry.riskTier : undefined,
      details: entry.kind === "skill" ? [`Activation: ${entry.activation}`, `References: ${entry.references.length}`] : [],
      href: "/isabella",
    }))
  const tools: MarketplaceItem[] = CUSTOMIZATION_CATALOG
    .filter((entry) => entry.kind === "mcp-server")
    .flatMap((entry) => entry.kind === "mcp-server" ? entry.tools.map((tool) => ({
      id: `${entry.id}.${tool.name}`,
      name: tool.name,
      category: "tools" as const,
      description: tool.description,
      classification: `${entry.displayName ?? entry.id} · ${tool.readOnlyHint ? "read-only hint" : "may have effects"}`,
      details: [`Transport: ${entry.transport}`, `Read-only hint: ${tool.readOnlyHint ? "yes" : "no"}`],
      href: "/isabella",
    })) : [])
  const apis: MarketplaceItem[] = ISABELLA_API_GROUPS.map((group) => ({
    id: group.id,
    name: group.name,
    category: "apis",
    description: english ? "Documented endpoint group. Listing does not confirm deployment or operational availability." : "Grupo de endpoints documentado. Su inclusión no confirma despliegue ni disponibilidad operativa.",
    classification: `${group.endpoints.length} ${english ? "declared endpoints" : "endpoints declarados"}`,
    details: group.endpoints,
    href: "/desarrolladores",
  }))
  const modules: MarketplaceItem[] = Object.values(ISABELLA_MODULES).map((module) => ({
    id: module.id,
    name: module.name,
    category: "modules",
    description: module.description,
    classification: english ? "Documented module · deployment unverified" : "Módulo documentado · despliegue sin verificar",
    details: [...module.capabilities, ...module.dependencies.map((dependency) => `${english ? "Dependency" : "Dependencia"}: ${dependency}`)],
    href: "/isabella",
  }))
  const extensions: MarketplaceItem[] = CUSTOMIZATION_CATALOG
    .filter((entry) => entry.kind === "plugin" || entry.kind === "hook" || entry.kind === "rule")
    .map((entry) => ({
      id: entry.id,
      name: entry.displayName ?? entry.id,
      category: "extensions",
      description: entry.description,
      version: entry.version,
      classification: `${entry.kind} · ${entry.state}`,
      details: entry.kind === "plugin"
        ? [...entry.bundles.rules, ...entry.bundles.skills, ...entry.bundles.hooks, ...entry.bundles.mcpServers]
        : entry.kind === "hook"
          ? [`Event: ${entry.event}`, `Enabled in catalog: ${entry.enabled ? "yes" : "no"}`]
          : [`Path: ${entry.path}`, `Trigger: ${entry.trigger}`],
      href: "/isabella",
    }))
  return [...tools, ...skills, ...apis, ...modules, ...extensions]
}

export default async function MarketplacePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const items = buildMarketplaceItems(locale)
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
        ? "Explore the capabilities documented across TAMV: tools, skills, API groups, application modules, and native extensions. Every record distinguishes a catalog entry from a deployed or commercially available product."
        : "Explora capacidades documentadas en TAMV: herramientas, skills, grupos de API, módulos de aplicación y extensiones nativas. Cada ficha distingue un registro de catálogo de un producto desplegado o disponible comercialmente."}
      locale={locale}
    />

    <section className="section" aria-labelledby="marketplace-catalog-title">
      <div className="container">
        <div className="marketplace-intro-row">
          <div><p className="eyebrow">{english ? "CAPABILITY INDEX" : "ÍNDICE DE CAPACIDADES"}</p><h2 id="marketplace-catalog-title">{english ? "Explore the catalog." : "Explora el catálogo."}</h2></div>
          <p>{english ? "This inventory is assembled from the project's canonical technical catalogs. It does not execute tools, enable extensions, guarantee uptime, or grant a license." : "Este inventario se forma desde los catálogos técnicos canónicos del proyecto. No ejecuta herramientas, habilita extensiones, garantiza disponibilidad ni concede una licencia."}</p>
        </div>
        <MarketplaceCatalog items={items} locale={locale} />
      </div>
    </section>

    <MarketplaceCreatorListings products={creatorProducts} locale={locale} available={creatorListingsAvailable} />

    <section className="section marketplace-commerce" aria-labelledby="marketplace-commerce-title">
      <div className="container marketplace-commerce-grid">
        <div><p className="eyebrow">{english ? "CREATOR ECONOMY / CONNECT EXPRESS" : "ECONOMÍA CREADORA / CONNECT EXPRESS"}</p><h2 id="marketplace-commerce-title">{english ? <>Creators should own <em>their next step.</em></> : <>Que cada creador decida <em>su siguiente paso.</em></>}</h2><p>{english ? "Creators can start Stripe-hosted Express onboarding and submit products for review. The agreed revenue share is 75% to creators and 25% to TAMV on the contractually defined net base." : "Los creadores pueden iniciar el onboarding Express alojado por Stripe y proponer productos para revisión. El reparto acordado es 75% para el creador y 25% para TAMV sobre la base neta definida en contrato."}</p><Link className="button button-primary" href="/marketplace/creator">{english ? "Open creator workspace" : "Abrir espacio de creadores"}<ArrowRight aria-hidden="true" /></Link></div>
        <aside className="marketplace-commerce-card">
          <div className="marketplace-commerce-icon"><Store aria-hidden="true" /></div>
          <h3>{english ? "Sales remain gated" : "Las ventas siguen protegidas"}</h3>
          <ul>
            <li><ShieldCheck aria-hidden="true" /><span>{english ? "Express onboarding is server-verified" : "El onboarding Express se verifica en servidor"}</span></li>
            <li><CircleDollarSign aria-hidden="true" /><span>{english ? "75/25 split is recorded on each submission" : "El reparto 75/25 queda registrado en cada propuesta"}</span></li>
            <li><ArrowRight aria-hidden="true" /><span>{english ? "No checkout or payout until verified billing, refunds, and net-base terms are ready" : "Sin checkout ni liquidación hasta validar facturación, reembolsos y base neta"}</span></li>
          </ul>
        </aside>
      </div>
    </section>
  </TamvAppShell>
}
