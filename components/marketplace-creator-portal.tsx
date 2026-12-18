"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpRight, BadgeCheck, CircleAlert, ShieldCheck } from "lucide-react"
import styles from "./marketplace-creator-portal.module.css"

type Account = {
  country: string
  status: "pending" | "restricted" | "enabled" | "disabled"
  chargesEnabled: boolean
  payoutsEnabled: boolean
  detailsSubmitted: boolean
}

type Product = {
  id: string
  title: string
  description: string
  priceMinor: number
  currency: "usd" | "mxn"
  status: "pending_review" | "approved" | "rejected" | "archived"
  platformFeePercent: number
  createdAt: string
}

const copy = {
  es: {
    onboarding: "Alta de vendedor con Stripe",
    connectDescription: "Stripe Express recopila y verifica tus datos de identidad y cobro. TAMV solo recibe el estado de habilitación.",
    country: "País de la cuenta de cobro (ISO 3166-1)",
    countryHint: "Usa el país de residencia legal de la persona o entidad que recibirá los pagos.",
    start: "Continuar con Stripe Express",
    verified: "Estado confirmado por Stripe",
    refresh: "Actualizar estado desde Stripe",
    notStarted: "Aún no has iniciado el alta de vendedor.",
    status: { pending: "Alta pendiente", restricted: "Requiere atención en Stripe", enabled: "Cuenta habilitada", disabled: "Cuenta deshabilitada" },
    products: "Proponer un producto",
    title: "Nombre del producto",
    description: "Descripción",
    price: "Precio",
    currency: "Moneda",
    send: "Enviar a revisión",
    terms: "TAMV retiene el 25% de la base neta contractual y el creador recibe el 75%. La base neta debe definirse en los términos aceptados antes de habilitar ventas.",
    gated: "Las compras y las liquidaciones siguen desactivadas. Una publicación no implica aprobación, cobro ni pago.",
    submitted: "Tu producto fue enviado a revisión. Aún no es visible para compradores.",
    list: "Tus propuestas",
    noProducts: "Todavía no has enviado productos.",
    statusProduct: { pending_review: "En revisión", approved: "Aprobado · checkout aún desactivado", rejected: "Necesita cambios", archived: "Archivado" },
    failure: "No se pudo completar la operación. Revisa tu sesión e inténtalo de nuevo.",
    loading: "Procesando…",
    connectComplete: "Regresaste de Stripe. El estado se vuelve a comprobar al continuar con el onboarding.",
  },
  en: {
    onboarding: "Stripe seller onboarding",
    connectDescription: "Stripe Express collects and verifies identity and payout details. TAMV receives the account capability status only.",
    country: "Payout account country (ISO 3166-1)",
    countryHint: "Use the legal residence country of the person or entity receiving payouts.",
    start: "Continue with Stripe Express",
    verified: "Status confirmed by Stripe",
    refresh: "Refresh status from Stripe",
    notStarted: "You have not started seller onboarding yet.",
    status: { pending: "Onboarding pending", restricted: "Action required in Stripe", enabled: "Account enabled", disabled: "Account disabled" },
    products: "Propose a product",
    title: "Product name",
    description: "Description",
    price: "Price",
    currency: "Currency",
    send: "Submit for review",
    terms: "TAMV retains 25% of the contractually defined net base and the creator receives 75%. The net base must be defined in accepted terms before sales are enabled.",
    gated: "Purchases and payouts remain disabled. A submission does not imply approval, a charge, or a payout.",
    submitted: "Your product was submitted for review. It is not visible to buyers yet.",
    list: "Your submissions",
    noProducts: "You have not submitted any products yet.",
    statusProduct: { pending_review: "In review", approved: "Approved · checkout still disabled", rejected: "Changes requested", archived: "Archived" },
    failure: "The operation could not be completed. Check your session and try again.",
    loading: "Working…",
    connectComplete: "You returned from Stripe. The status is refreshed when you continue onboarding.",
  },
} as const

function formatPrice(priceMinor: number, currency: Product["currency"], locale: "es" | "en") {
  return new Intl.NumberFormat(locale === "es" ? "es-MX" : "en-US", { style: "currency", currency: currency.toUpperCase() }).format(priceMinor / 100)
}

export function MarketplaceCreatorPortal({
  locale,
  initialAccount,
  initialProducts,
  connectResult,
}: {
  locale: "es" | "en"
  initialAccount: Account | null
  initialProducts: Product[]
  connectResult: string | null
}) {
  const t = copy[locale]
  const router = useRouter()
  const [account, setAccount] = useState(initialAccount)
  const [country, setCountry] = useState(initialAccount?.country ?? "MX")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState<Product["currency"]>("usd")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [products, setProducts] = useState(initialProducts)

  async function refreshConnectStatus() {
    setBusy(true)
    setMessage("")
    try {
      const response = await fetch("/api/marketplace/connect", { cache: "no-store" })
      const result = await response.json() as { account?: Account | null }
      if (!response.ok || !result.account) throw new Error("status_unavailable")
      setAccount(result.account)
      setCountry(result.account.country)
    } catch {
      setMessage(t.failure)
    } finally {
      setBusy(false)
    }
  }

  async function startConnect() {
    setBusy(true)
    setMessage("")
    try {
      const response = await fetch("/api/marketplace/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country: country.trim().toUpperCase() }),
      })
      const result = await response.json() as { url?: string; error?: string }
      if (!response.ok || !result.url) throw new Error("connect_failed")
      window.location.assign(result.url)
    } catch {
      setMessage(t.failure)
      setBusy(false)
    }
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage("")
    const majorAmount = Number(price)
    if (!Number.isFinite(majorAmount) || majorAmount <= 0 || !Number.isSafeInteger(Math.round(majorAmount * 100))) {
      setMessage(t.failure)
      setBusy(false)
      return
    }
    try {
      const response = await fetch("/api/marketplace/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, priceMinor: Math.round(majorAmount * 100), currency }),
      })
      const result = await response.json() as { product?: Product }
      if (!response.ok || !result.product) throw new Error("submission_failed")
      setProducts((current) => [result.product!, ...current])
      setTitle("")
      setDescription("")
      setPrice("")
      setMessage(t.submitted)
      router.refresh()
    } catch {
      setMessage(t.failure)
    } finally {
      setBusy(false)
    }
  }

  return <div className={styles.portal}>
    <section className={styles.panel} aria-labelledby="connect-title">
      <div className={styles.panelHeading}><div><p className={styles.kicker}>STRIPE CONNECT EXPRESS</p><h2 id="connect-title">{t.onboarding}</h2></div><ShieldCheck aria-hidden="true" /></div>
      <p className={styles.description}>{t.connectDescription}</p>
      {account ? <><p className={styles.state}><BadgeCheck aria-hidden="true" />{t.verified}: <strong>{t.status[account.status]}</strong> · {account.country}</p><button className={styles.secondaryButton} type="button" onClick={refreshConnectStatus} disabled={busy}>{t.refresh}</button></> : <p className={styles.state}><CircleAlert aria-hidden="true" />{t.notStarted}</p>}
      <label className={styles.field}>{t.country}<input value={country} onChange={(event) => setCountry(event.target.value.toUpperCase().slice(0, 2))} maxLength={2} minLength={2} required autoComplete="country" disabled={Boolean(account)} /></label>
      <p className={styles.hint}>{t.countryHint}</p>
      <button className={styles.primaryButton} type="button" onClick={startConnect} disabled={busy || country.length !== 2}>{busy ? t.loading : t.start}<ArrowUpRight aria-hidden="true" /></button>
      {connectResult === "complete" && <p className={styles.notice} role="status">{t.connectComplete}</p>}
    </section>

    <section className={styles.panel} aria-labelledby="product-title">
      <div className={styles.panelHeading}><div><p className={styles.kicker}>75% CREATOR / 25% TAMV</p><h2 id="product-title">{t.products}</h2></div></div>
      <p className={styles.description}>{t.terms}</p>
      <p className={styles.warning}><CircleAlert aria-hidden="true" />{t.gated}</p>
      <form className={styles.form} onSubmit={submitProduct}>
        <label className={styles.field}>{t.title}<input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={100} required /></label>
        <label className={styles.field}>{t.description}<textarea value={description} onChange={(event) => setDescription(event.target.value)} minLength={20} maxLength={5_000} rows={4} required /></label>
        <div className={styles.priceRow}>
          <label className={styles.field}>{t.price}<input value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="1" max="1000000" step="0.01" inputMode="decimal" required /></label>
          <label className={styles.field}>{t.currency}<select value={currency} onChange={(event) => setCurrency(event.target.value as Product["currency"])}><option value="usd">USD</option><option value="mxn">MXN</option></select></label>
        </div>
        <button className={styles.primaryButton} type="submit" disabled={busy}>{busy ? t.loading : t.send}</button>
      </form>
      {message && <p className={styles.notice} role="status" aria-live="polite">{message}</p>}
    </section>

    <section className={styles.submissions} aria-labelledby="submissions-title">
      <h2 id="submissions-title">{t.list}</h2>
      {products.length ? <ul>{products.map((product) => <li key={product.id}><div><strong>{product.title}</strong><p>{formatPrice(product.priceMinor, product.currency, locale)} · {t.statusProduct[product.status]}</p></div><span>{product.platformFeePercent}%</span></li>)}</ul> : <p>{t.noProducts}</p>}
    </section>
  </div>
}
