"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowUpRight, Compass, Menu, Search, UserRound, X } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { TamvDonationCTA } from "@/components/shared/tamv-donation-cta"
import { authClient } from "@/lib/auth-client"
import { localizedPath, type Locale } from "@/lib/i18n"
import { discoveryNavigation, isNavigationPathActive, navigationLabel, primaryNavigation } from "@/lib/navigation"
import { TamvAssistant } from "@/components/tamv-assistant"
import { TamvRouteCompass } from "@/components/tamv-route-compass"
import { notifyTamvInteraction, TamvSoundControl } from "@/components/shared/tamv-sound-control"

export function TamvSiteHeader({ locale = "es", verticalSwitch }: { locale?: Locale; verticalSwitch?: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const { data: session } = authClient.useSession()
  const account = session?.user
  const english = locale === "en"
  // The desktop bar keeps six top-level destinations in view; Marketplace and
  // Atlas stay one click away inside the Explore mega menu so the bar never
  // crowds the page or collides with the brand at mid-size viewports.
  const secondaryHrefs = new Set(["/marketplace", "/atlas"])
  const headerPrimary = primaryNavigation.filter((link) => !secondaryHrefs.has(link.href))
  const headerDiscovery = [
    ...primaryNavigation.filter((link) => secondaryHrefs.has(link.href)),
    ...discoveryNavigation,
  ]
  const homeHash = pathname === "/" ? "#inicio" : `${localizedPath("/", locale)}#inicio`
  const contactHash = pathname === "/" ? "#contacto" : `${localizedPath("/", locale)}#contacto`
  const signInHref = `${localizedPath("/sign-in", locale)}&next=${encodeURIComponent(pathname || "/portal")}`
  const signUpHref = `${localizedPath("/sign-up", locale)}&next=${encodeURIComponent(pathname || "/portal")}`

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!searchOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const focusFrame = requestAnimationFrame(() => searchInputRef.current?.focus())
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSearchOpen(false)
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      cancelAnimationFrame(focusFrame)
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [searchOpen])

  function closeMenu() {
    setMenuOpen(false)
  }

  function closeDiscovery(event: React.MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.closest("details")?.removeAttribute("open")
    closeMenu()
  }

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
      <div className="container header-inner">
        <Link className="brand-lockup" href={homeHash} aria-label={english ? "TAMV Online Network, home" : "TAMV Online Network, inicio"} onClick={closeMenu}>
          <img className="brand-mark" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Designer%20%282%29-PAOVju6OuDpAL74SbPrvSP3K7mV3bT.png" alt="" aria-hidden="true" />
          <span className="brand-type"><strong>TAMV</strong><small>ONLINE NETWORK</small></span>
        </Link>
        <nav className={`primary-navigation${menuOpen ? " is-open" : ""}`} id="primary-navigation" aria-label={english ? "Main navigation" : "Navegación principal"}>
          <div className="nav-links">
            {headerPrimary.map((link) => <Link key={link.href} href={localizedPath(link.href, locale)} aria-current={isNavigationPathActive(pathname, link.href) ? "page" : undefined} onClick={closeMenu}>{navigationLabel(link, locale)}</Link>)}
            <details className="nav-discovery" key={pathname}>
              <summary>{english ? "Explore" : "Explorar"} <span className="nav-discovery-plus" aria-hidden="true">+</span></summary>
              <div className="nav-discovery-panel">
                <div className="nav-discovery-intro">
                  <p className="nav-discovery-kicker">TAMV ONLINE NETWORK</p>
                  <p className="nav-discovery-note">{english ? "Research · Technology · Living memory · Mineral del Monte, Hidalgo" : "Investigación · Tecnología · Memoria viva · Mineral del Monte, Hidalgo"}</p>
                  <TamvSoundControl locale={locale} />
                </div>
                <div className="nav-discovery-grid">
                  {headerDiscovery.map((link) => (
                    <Link key={link.href} href={localizedPath(link.href, locale)} aria-current={isNavigationPathActive(pathname, link.href) ? "page" : undefined} onClick={closeDiscovery}>
                      <span>{navigationLabel(link, locale)}</span>
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                  ))}
                </div>
                <div className="nav-secondary">
                  <TamvDonationCTA locale={locale} variant="compact" />
                  <Link className="nav-help" href={localizedPath("/guia", locale)} onClick={closeDiscovery}><Compass aria-hidden="true" />{english ? "Guided tour" : "Recorrido guiado"}</Link>
                  <Link className="nav-help" href={localizedPath("/co-creacion", locale)} aria-current={isNavigationPathActive(pathname, "/co-creacion") ? "page" : undefined} onClick={closeDiscovery}>{english ? "Co-create" : "Co-crear"}</Link>
                  <Link className="nav-contact" href={contactHash} onClick={closeDiscovery}>{english ? "Contact" : "Contacto"} <ArrowUpRight aria-hidden="true" /></Link>
                  {!account ? <Link className="nav-signup" href={signUpHref} onClick={closeDiscovery}>{english ? "Create account" : "Crear cuenta"}</Link> : null}
                </div>
              </div>
            </details>
          </div>
          <div className="nav-actions">
            {verticalSwitch ? <div className="header-vertical-slot">{verticalSwitch}</div> : null}
            <button
              className="nav-search-toggle"
              type="button"
              aria-expanded={searchOpen}
              aria-controls="tamv-search-drawer"
              aria-label={english ? "Open public research search" : "Abrir búsqueda pública de investigación"}
              onClick={() => { closeMenu(); setSearchOpen(true) }}
            >
              <Search aria-hidden="true" />
            </button>
            {!pathname.startsWith("/portal") && <LanguageSwitch pathname={pathname} locale={locale} />}
            {account ? <>
              <Link className="nav-profile nav-profile-account" href={localizedPath("/portal", locale)} aria-label={english ? "Open my portal" : "Abrir mi portal"} onClick={closeMenu}><UserRound aria-hidden="true" /><span className="nav-profile-name">{account.name || account.email}</span></Link>
              <button className="nav-sign-out" type="button" onClick={() => void signOut()} disabled={signingOut}>{signingOut ? (english ? "Signing out…" : "Saliendo…") : (english ? "Sign out" : "Cerrar sesión")}</button>
            </> : <>
              <Link className="nav-profile" href={signInHref} aria-label={english ? "Sign in to my profile" : "Iniciar sesión en mi perfil"} onClick={closeMenu}><UserRound aria-hidden="true" /><span>{english ? "Sign in" : "Iniciar sesión"}</span></Link>
            </>}
            <Link className="nav-portal nav-portal-primary" href={localizedPath("/portal", locale)} onClick={closeMenu}>{english ? "Portal" : "Portal"} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </nav>
        <button className="menu-toggle" type="button" aria-label={menuOpen ? (english ? "Close navigation" : "Cerrar navegación") : (english ? "Open navigation" : "Abrir navegación")} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen((isOpen) => !isOpen)}>{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      </div>
      {searchOpen ? <>
        <button className="header-search-backdrop" type="button" tabIndex={-1} aria-hidden="true" onClick={() => setSearchOpen(false)} />
        <div className="header-search-drawer" id="tamv-search-drawer" role="search">
          <div className="container">
            <form className="header-search" action={`${localizedPath("/investigacion", locale)}#buscador-federado`} method="get" role="search" onSubmit={() => { notifyTamvInteraction(); window.setTimeout(() => setSearchOpen(false), 0) }}>
              <Search aria-hidden="true" />
              <label className="sr-only" htmlFor="tamv-global-search">{english ? "Search public research metadata" : "Buscar metadatos públicos de investigación"}</label>
              <input type="hidden" name="lang" value={locale} />
              <input ref={searchInputRef} id="tamv-global-search" type="search" name="q" minLength={3} maxLength={180} required autoComplete="off" placeholder={english ? "Search topics, records, sources…" : "Buscar temas, registros, fuentes…"} />
              <button type="submit" aria-label={english ? "Submit search" : "Enviar búsqueda"}>{english ? "Search" : "Buscar"}</button>
              <button className="header-search-close" type="button" aria-label={english ? "Close search" : "Cerrar búsqueda"} onClick={() => setSearchOpen(false)}><X aria-hidden="true" /></button>
            </form>
            <p className="header-search-hint">{english ? "Searches the federated public research catalogue. Press Esc to close." : "Busca en el catálogo público federado de investigación. Pulsa Esc para cerrar."}</p>
          </div>
        </div>
      </> : null}
      <TamvRouteCompass locale={locale} />
    </header>
    <TamvAssistant locale={locale} />
  </>
}
