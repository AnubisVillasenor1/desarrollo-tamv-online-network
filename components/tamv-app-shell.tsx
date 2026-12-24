import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TamvNavigationChrome } from "@/components/tamv-navigation-chrome";
import { TamvVerticalSwitch } from "@/components/shared/tamv-vertical-switch";
import { localizedPath, type Locale } from "@/lib/i18n";
import { TamvDonationCTA } from "@/components/shared/tamv-donation-cta";
import { PageVisualLayer } from "@/components/visuals/visual-layer";
import { TamvLatinAmericanPride } from "@/components/shared/tamv-latin-american-pride";

export function TamvAppShell({ children, locale = "es", vertical }: { children: React.ReactNode; locale?: Locale; vertical?: "study" | "community" }) {
  const english = locale === "en";
  return <>
    <TamvNavigationChrome locale={locale} verticalSwitch={<TamvVerticalSwitch locale={locale} vertical={vertical} />} />
    <main id="contenido" className="app-main" lang={locale}>{children}</main>
    <PageVisualLayer locale={locale} />
    <div className="container app-support-slot"><TamvDonationCTA locale={locale} variant="inline" /></div>
    <footer className="site-footer" lang={locale}>
      <div className="container footer-main">
        <Link className="footer-brand" href={localizedPath("/", locale)} aria-label={english ? "TAMV Online Network, home" : "TAMV Online Network, inicio"}><img className="brand-mark" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Designer%20%282%29-PAOVju6OuDpAL74SbPrvSP3K7mV3bT.png" alt="" aria-hidden="true" /><span><strong>TAMV</strong><small>ONLINE NETWORK</small></span></Link>
        <p>{english ? <>Research · Technology · Living memory<br />Independent initiative, originating in Hidalgo, Mexico.</> : <>Investigación · Tecnología · Memoria viva<br />Iniciativa independiente, con origen en Hidalgo, México.</>}</p>
        <nav className="footer-links" aria-label={english ? "Institutional links" : "Enlaces institucionales"}>
          <Link href={localizedPath("/estudio", locale)}>{english ? "Study & research" : "Estudio e investigación"}</Link>
          <Link href={localizedPath("/comunidad", locale)}>{english ? "Community Devs" : "Community Devs"}</Link>
          <Link href={localizedPath("/foro", locale)}>{english ? "Community forum" : "Foro comunitario"}</Link>
          <Link href={localizedPath("/sign-up", locale)}>{english ? "Create account" : "Crear cuenta"}</Link>
          <Link href={localizedPath("/sign-in", locale)}>{english ? "Sign in" : "Iniciar sesión"}</Link>
          <Link href={localizedPath("/ajustes", locale)}>{english ? "Account settings" : "Ajustes de cuenta"}</Link>
          <Link href={localizedPath("/origenes", locale)}>{english ? "Origins" : "Orígenes"}</Link>
          <Link href={localizedPath("/quienes-somos", locale)}>{english ? "Institutional identity" : "Identidad institucional"}</Link>
          <Link href={localizedPath("/investigacion", locale)}>{english ? "Research" : "Investigación"}</Link>
          <Link href={localizedPath("/guia", locale)}>{english ? "Practical guide" : "Guía práctica"}</Link>
          <Link href={localizedPath("/proyectos", locale)}>{english ? "Projects" : "Proyectos"}</Link>
          <Link href={localizedPath("/co-creacion", locale)}>{english ? "Co-create" : "Co-crear"}</Link>
          <Link href={localizedPath("/marketplace", locale)}>Marketplace</Link>
          <Link href={localizedPath("/hcu", locale)}>{english ? "HCU map" : "Mapa HCU"}</Link>
          <Link href={localizedPath("/fuentes", locale)}>{english ? "Sources" : "Fuentes"}</Link>
          <Link href={localizedPath("/enciclopedia", locale)}>{english ? "Knowledge encyclopedia" : "Enciclopedia de conocimiento"}</Link>
          <Link href={localizedPath("/gobernanza", locale)}>{english ? "Governance" : "Gobernanza"}</Link>
          <Link href={localizedPath("/soberania-digital", locale)}>{english ? "Digital sovereignty and AI" : "Soberanía digital e IA"}</Link>
          <Link href={localizedPath("/atlas", locale)}>{english ? "Visual atlas" : "Atlas visual"}</Link>
          <Link href={localizedPath("/logros", locale)}>{english ? "Achievements" : "Logros"}</Link>
          <Link href={localizedPath("/desarrolladores", locale)}>API <ArrowUpRight aria-hidden="true" /></Link>
          <Link href={localizedPath("/estandar", locale)}>{english ? "Open integrity standard" : "Estándar de integridad abierta"}</Link>
          <Link href={localizedPath("/ecosistema", locale)}>{english ? "Ecosystem metadata" : "Metadatos del ecosistema"}</Link>
        </nav>
      </div>
      <TamvLatinAmericanPride locale={locale} />
      <div className="container footer-bottom"><span>© {new Date().getFullYear()} TAMV Online Network</span><span>{english ? "Editorial statuses do not imply peer review, accreditation, or funding." : "Los estados editoriales no equivalen a revisión por pares, acreditación ni financiación."}</span><Link href={localizedPath("/portal", locale)}>{english ? "Research portal" : "Portal de investigación"}</Link></div>
    </footer>
  </>;
}
