import type { Metadata } from "next"
import Link from "next/link"
import { desc, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { PageIntro } from "@/components/shared/page-intro"
import { MarketplaceCreatorPortal } from "@/components/marketplace-creator-portal"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { creatorMarketplaceProducts, creatorStripeAccounts } from "@/lib/db/schema"
import { resolveLocale } from "@/lib/i18n"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Creator marketplace | TAMV",
  description: "Onboard with Stripe Connect Express and submit creator products for review in TAMV.",
}

type SearchParams = Promise<{ lang?: string; connect?: string }>

export default async function CreatorMarketplacePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const locale = resolveLocale(params.lang)
  const english = locale === "en"
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return <TamvAppShell locale={locale}>
      <PageIntro number="11.1" eyebrow={english ? "CREATOR ECONOMY" : "ECONOMÍA CREADORA"} title={english ? "Creator workspace" : "Espacio de creadores"} accent={english ? "Sign in to continue." : "Inicia sesión para continuar."} description={english ? "Manage Stripe Connect onboarding and propose products for editorial review." : "Gestiona el onboarding de Stripe Connect y propone productos para revisión editorial."} locale={locale} />
      <section className="section"><div className="container"><Link className="button button-primary" href={`/sign-in?callbackURL=${encodeURIComponent("/marketplace/creator")}`}>{english ? "Sign in" : "Iniciar sesión"}</Link></div></section>
    </TamvAppShell>
  }

  const [account] = await db.select({
    country: creatorStripeAccounts.country,
    status: creatorStripeAccounts.onboardingStatus,
    chargesEnabled: creatorStripeAccounts.chargesEnabled,
    payoutsEnabled: creatorStripeAccounts.payoutsEnabled,
    detailsSubmitted: creatorStripeAccounts.detailsSubmitted,
  }).from(creatorStripeAccounts).where(eq(creatorStripeAccounts.userId, session.user.id)).limit(1)
  const products = await db.select({
    id: creatorMarketplaceProducts.id,
    title: creatorMarketplaceProducts.title,
    description: creatorMarketplaceProducts.description,
    priceMinor: creatorMarketplaceProducts.priceMinor,
    currency: creatorMarketplaceProducts.currency,
    status: creatorMarketplaceProducts.status,
    platformFeePercent: creatorMarketplaceProducts.platformFeePercent,
    createdAt: creatorMarketplaceProducts.createdAt,
  }).from(creatorMarketplaceProducts)
    .where(eq(creatorMarketplaceProducts.sellerUserId, session.user.id))
    .orderBy(desc(creatorMarketplaceProducts.createdAt)).limit(50)

  return <TamvAppShell locale={locale}>
    <PageIntro number="11.1" eyebrow={english ? "CREATOR ECONOMY" : "ECONOMÍA CREADORA"} title={english ? "Creator workspace" : "Espacio de creadores"} accent={english ? "Your work, your terms." : "Tu trabajo, con reglas claras."} description={english ? "Start Stripe-hosted Express onboarding, then submit products for review. This workspace does not accept payments or initiate payouts." : "Inicia el onboarding Express alojado por Stripe y después envía productos a revisión. Este espacio no acepta cobros ni ejecuta liquidaciones."} locale={locale} />
    <section className="section"><div className="container"><MarketplaceCreatorPortal locale={locale} initialAccount={account ? { ...account, country: account.country.trim() } : null} initialProducts={products.map((product) => ({ ...product, createdAt: product.createdAt.toISOString() }))} connectResult={params.connect ?? null} /></div></section>
  </TamvAppShell>
}
