"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowUpRight, Compass, Menu, Search, UserRound, X } from "lucide-react"
import { useEffect, useState } from "react"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { TamvDonationCTA } from "@/components/shared/tamv-donation-cta"
import { authClient } from "@/lib/auth-client"
import { localizedPath, type Locale } from "@/lib/i18n"
import { discoveryNavigation, isNavigationPathActive, navigationLabel, primaryNavigation } from "@/lib/navigation"
import { TamvAssistant } from "@/components/tamv-assistant"
import { TamvRouteCompass } from "@/components/tamv-route-compass"
import { notifyTamvInteraction, TamvSoundControl } from "@/components/shared/tamv-sound-control"

export function TamvSiteHeader({ locale = "es" }: { locale?: Locale }) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { data: session } = authClient.useSession()
  const account = session?.user
  const english = locale === "en"
  const homeHash = pathname === "/" ? "#inicio" : `${localizedPath("/", locale)}#inicio`
  const contactHash = pathname === "/" ? "#contacto" : `${localizedPath("/", locale)}#contacto`
  const signInHref = `${localizedPath("/sign-in", locale)}&next=${encodeURIComponent(pathname || "/portal")}`
  const signUpHref = `${localizedPath("/sign-up", locale)}&next=${encodeURIComponent(pathname || "/portal")}`

  useEffect(() => { setMenuOpen(false) }, [pathname])
  function closeMenu() { setMenuOpen(false) }

  async function signOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      const result = await authClient.signOut()
      if (result.error) return
      closeMenu()
      router.push("/")
      router.refresh()
    } catch {
      // Keep the current session visible; the next navigation retries the request.
    } finally {
      setSigningOut(false)
    }
  }

  return <>
    <header className="site-header" lang={locale}>
      <div className="utility-bar"><div className="container utility-inner"><span>{english ? "RESEARCH · TECHNOLOGY · LIVING MEMORY" : "INVESTIGACIÓN · TECNOLOGÍA · MEMORIA VIVA"}</span><div className="utility-actions"><span>{english ? "MINERAL DEL MONTE · HIDALGO · MEXICO" : "MINERAL DEL MONTE · HIDALGO · MÉXICO"}</span><TamvSoundControl locale={locale} /></div></div></div>
      <div className="container header-inner">
        <Link className="brand-lockup" href={homeHash} aria-label={english ? "TAMV Online Network, home" : "TAMV Online Network, inicio"} onClick={closeMenu}><img className="brand-mark" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Designer%20%282%29-PAOVju6OuDpAL74SbPrvSP3K7mV3bT.png" alt="" aria-hidden="true" /><span className="brand-type"><strong>TAMV</strong><small>ONLINE NETWORK</small></span></Link>
        <form className="header-search" action={`${localizedPath("/investigacion", locale)}#buscador-federado`} method="get" role="search" onSubmit={() => notifyTamvInteraction()}><label className="sr-only" htmlFor="tamv-global-search">{english ? "Search public research metadata" : "Buscar metadatos públicos de investigación"}</label><Search aria-hidden="true" /><input type="hidden" name="lang" value={locale} /><input id="tamv-global-search" type="search" name="q" minLength={3} maxLength={180} required autoComplete="off" placeholder={english ? "Search research…" : "Buscar investigación…"} /><button type="submit" aria-label={english ? "Submit search" : "Enviar búsqueda"}>{english ? "Search" : "Buscar"}</button></form>
        <nav className={`primary-navigation${menuOpen ? " is-open" : ""}`} id="primary-navigation" aria-label={english ? "Main navigation" : "Navegación principal"}>
          <div className="nav-links">
            {primaryNavigation.map((link) => <Link key={link.href} href={localizedPath(link.href, locale)} aria-current={isNavigationPathActive(pathname, link.href) ? "page" : undefined} onClick={closeMenu}>{navigationLabel(link, locale)}</Link>)}
            <details className="nav-discovery" key={pathname}><summary>{english ? "Explore more" : "Más secciones"} <span aria-hidden="true">+</span></summary><div className="nav-discovery-panel">{discoveryNavigation.map((link) => <Link key={link.href} href={localizedPath(link.href, locale)} aria-current={isNavigationPathActive(pathname, link.href) ? "page" : undefined} onClick={closeMenu}>{navigationLabel(link, locale)}</Link>)}</div></details>
          </div>
          <div className="nav-actions">
            {!pathname.startsWith("/portal") && <LanguageSwitch pathname={pathname} locale={locale} />}
            {account ? <>
              <Link className="nav-profile nav-profile-account" href={localizedPath("/portal", locale)} aria-label={english ? "Open my portal" : "Abrir mi portal"} onClick={closeMenu}><UserRound aria-hidden="true" /><span className="nav-profile-name">{account.name || account.email}</span></Link>
              <button className="nav-sign-out" type="button" onClick={() => void signOut()} disabled={signingOut}>{signingOut ? (english ? "Signing out…" : "Saliendo…") : (english ? "Sign out" : "Cerrar sesión")}</button>
            </> : <>
              <Link className="nav-profile" href={signInHref} aria-label={english ? "Sign in to my profile" : "Iniciar sesión en mi perfil"} onClick={closeMenu}><UserRound aria-hidden="true" /><span>{english ? "Sign in" : "Iniciar sesión"}</span></Link>
              <Link className="nav-portal" href={signUpHref} onClick={closeMenu}>{english ? "Create account" : "Crear cuenta"} <ArrowUpRight aria-hidden="true" /></Link>
            </>}
            <Link className="nav-portal nav-portal-primary" href={localizedPath("/portal", locale)} onClick={closeMenu}>{english ? "Portal" : "Portal"} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
          <div className="nav-secondary">
            <TamvDonationCTA locale={locale} variant="compact" />
            <Link className="nav-help" href={localizedPath("/guia", locale)} onClick={closeMenu}><Compass aria-hidden="true" />{english ? "Guided tour" : "Recorrido guiado"}</Link>
            <Link className="nav-contact" href={contactHash} onClick={closeMenu}>{english ? "Contact" : "Contacto"} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </nav>
        <button className="menu-toggle" type="button" aria-label={menuOpen ? (english ? "Close navigation" : "Cerrar navegación") : (english ? "Open navigation" : "Abrir navegación")} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen((isOpen) => !isOpen)}>{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      </div>
      <TamvRouteCompass locale={locale} />
    </header>
    <TamvAssistant locale={locale} />
  </>
}
