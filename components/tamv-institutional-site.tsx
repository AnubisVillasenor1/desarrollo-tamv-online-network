import { ArrowUpRight } from "lucide-react"
import { TamvNavigationChrome } from "@/components/tamv-navigation-chrome"
import { TamvDonationCTA } from "@/components/shared/tamv-donation-cta"
import { TamvBuildFingerprint, TamvSovereignConsole } from "./tamv-sovereign-console"
import { TamvSectionMedia } from "./tamv-section-media"
import { TamvMindMap } from "./tamv-mind-map"
import { TamvVisualSystems } from "./tamv-visual-systems"
import { localizedPath, type Locale } from "@/lib/i18n"
import { TamvLatinAmericanPride } from "@/components/shared/tamv-latin-american-pride"
import { ListenButton } from "@/components/shared/listen-button"
import { TamvHomeBriefing, TamvHomePillars } from "./tamv-home-briefing"
import { TamvPrinciplesBridge } from "./tamv-principles-bridge"
import { TamvMcpSpotlight } from "./tamv-mcp-spotlight"
import { TamvTerritorialSandbox } from "./tamv-territorial-sandbox"
import { TamvWelcomeJourney } from "@/components/tamv-welcome-journey"
import { CoCreationPaths } from "@/components/co-creation-paths"

export function TamvInstitutionalSite({ locale = "es" }: { locale?: Locale }) {
  const english = locale === "en"
  return (
    <>
      <TamvNavigationChrome locale={locale} />
      <main id="contenido" lang={locale}>
        <TamvWelcomeJourney locale={locale} />
        <CoCreationPaths locale={locale} variant="compact" />
        <details id="recorrido-avanzado" className="tamv-deep-dive">
          <summary>{english ? "Explore the full atlas, research tools and technical foundations" : "Explorar el atlas completo, las herramientas de investigación y sus fundamentos técnicos"}</summary>
        <section className="tamv-hero-banner" aria-label={english ? "TAMV Online Network institutional banner" : "Banner institucional de TAMV Online Network"}>
          <picture>
            <source
              type="image/avif"
              srcSet="/tamv-hero-banner-792.avif 792w, /tamv-hero-banner.avif 1584w"
              sizes="100vw"
            />
            <source
              type="image/webp"
              srcSet="/tamv-hero-banner-792.webp 792w, /tamv-hero-banner.webp 1584w"
              sizes="100vw"
            />
            <img
              src="/tamv-hero-banner.jpg"
              srcSet="/tamv-hero-banner-792.jpg 792w, /tamv-hero-banner.jpg 1584w"
              sizes="100vw"
              alt={english
                ? "Original TAMV technology artwork: research, AI governance, security, open knowledge and digital sovereignty represented as a luminous network."
                : "Arte tecnológico original de TAMV: investigación, gobernanza de IA, seguridad, conocimiento abierto y soberanía digital representados como una red luminosa."}
              width={1584}
              height={672}
              fetchPriority="high"
              decoding="async"
            />
          </picture>
        </section>
        <TamvHomeBriefing locale={locale} />
        <TamvPrinciplesBridge locale={locale} />
        <TamvMcpSpotlight locale={locale} />
        <section className="tamv-vertical-selector" aria-labelledby="tamv-vertical-title" lang={locale}>
          <div className="container">
            <p className="tamv-vertical-eyebrow">{english ? "ONE NETWORK · TWO WAYS TO PARTICIPATE" : "UNA RED · DOS FORMAS DE PARTICIPAR"}</p>
            <div className="tamv-vertical-heading">
              <h2 id="tamv-vertical-title">{english ? "Choose your TAMV space." : "Elige tu espacio en TAMV."}</h2>
              <p>{english ? "Explore the documented architecture and research, or join the people building open-source technology." : "Explora la arquitectura y la investigación documentadas, o únete a quienes construyen tecnología de código abierto."}</p>
            </div>
            <ul className="tamv-posture" aria-label={english ? "Institutional posture" : "Postura institucional"}>
              <li><strong>{english ? "Epistemic rigor" : "Rigor epistemológico"}</strong><span>{english ? "Every claim carries its maturity status: declared, specified, implemented, tested, deployed or externally verified." : "Cada afirmación lleva su estado de madurez: declarada, especificada, implementada, probada, desplegada o verificada externamente."}</span></li>
              <li><strong>{english ? "Traceable knowledge" : "Conocimiento rastreable"}</strong><span>{english ? "Sources, provenance and limits stay visible. Nothing is presented as verified without an identifiable verifier." : "Fuentes, procedencia y límites siempre visibles. Nada se presenta como verificado sin un verificador identificable."}</span></li>
              <li><strong>{english ? "Co-creation with people and AI" : "Cocreación con personas e inteligencias artificiales"}</strong><span>{english ? "Contributions are reviewable, attributed and logged, so humans and AI systems work from the same filtered base." : "Las aportaciones son revisables, tienen autoría y quedan registradas, para que personas y sistemas de IA trabajen desde la misma base filtrada."}</span></li>
            </ul>
            <ListenButton text={english ? "TAMV Online Network is an institutional research and community space. Three principles: epistemic rigor, traceable knowledge, and co-creation with people and AI systems." : "TAMV Online Network es un espacio institucional de investigación y comunidad. Tres principios: rigor epistemológico, conocimiento rastreable y cocreación con personas y sistemas de IA."} label={english ? "Listen to the principles" : "Escuchar los principios"} />
            <div className="tamv-vertical-grid">
              <a className="tamv-vertical-card tamv-vertical-card-study" href={english ? "/estudio?lang=en" : "/estudio"}>
                <span className="tamv-vertical-index">01 / {english ? "STUDY & RESEARCH" : "ESTUDIO E INVESTIGACIÓN"}</span>
                <h2>{english ? "Research, evidence and architecture" : "Investigación, evidencia y arquitectura"}</h2>
                <p>{english ? "Research records, the seven federations, governance frameworks, public verification tools and citable technical documentation." : "Registros de investigación, las siete federaciones, marcos de gobernanza, herramientas públicas de verificación y documentación técnica citable."}</p>
                <span className="tamv-vertical-cta">{english ? "Explore study and research" : "Explorar estudio e investigación"} <ArrowUpRight aria-hidden="true" /></span>
              </a>
              <a className="tamv-vertical-card tamv-vertical-card-community" href={english ? "/comunidad?lang=en" : "/comunidad"}>
                <span className="tamv-vertical-index">02 / COMMUNITY DEVS</span>
                <h2>{english ? "Build, contribute and grow" : "Construye, contribuye y crece"}</h2>
                <p>{english ? "Discover repositories, submit a project, find contribution paths and connect with developers and independent creators." : "Descubre repositorios, presenta un proyecto, encuentra rutas de contribución y conecta con desarrolladores y creadores independientes."}</p>
                <span className="tamv-vertical-cta">{english ? "Join Community Devs" : "Unirse a Community Devs"} <ArrowUpRight aria-hidden="true" /></span>
              </a>
            </div>
            <p><a className="tamv-vertical-cta" href="/atlas-infraestructura-digital">{english ? "Open the Sovereign Infrastructure Atlas (Spanish)" : "Abrir el Atlas de Infraestructura Digital Soberana"} <ArrowUpRight aria-hidden="true" /></a></p>
            <TamvHomePillars locale={locale} />
            <p className="tamv-vertical-bridge">{english ? "Shared foundation: open knowledge, provenance, privacy and integrity. Each space keeps its own purpose and workflow." : "Base compartida: conocimiento abierto, procedencia, privacidad e integridad. Cada espacio conserva su propósito y flujo de trabajo."}</p>
          </div>
        </section>
        <TamvSovereignConsole locale={locale} />
        <section className="hcu-launch-section" aria-labelledby="hcu-launch-title" lang={locale}>
          <div className="container hcu-launch-grid">
            <div className="hcu-launch-copy">
              <p className="hcu-launch-kicker">{english ? "INTERACTIVE SPATIAL OBSERVATORY" : "OBSERVATORIO ESPACIAL INTERACTIVO"}</p>
              <h2 id="hcu-launch-title">{english ? "Explore the HCU in motion." : "Explora el HCU en movimiento."}</h2>
              <p>{english ? "Open the live, selectable knowledge field with orbit controls, domain filters, relationship evidence states and the analytical record. This is the interactive instrument—not a static illustration." : "Abre el campo de conocimiento interactivo con órbitas, nodos seleccionables, filtros por dominio, estados de evidencia y registros analíticos. Es el instrumento interactivo, no una ilustración estática."}</p>
              <div className="hcu-launch-meta" aria-label={english ? "HCU features" : "Funciones del HCU"}>
                <span>{english ? "3D perspective field" : "Campo espacial en perspectiva"}</span>
                <span>{english ? "Live graph records" : "Registros del grafo"}</span>
                <span>{english ? "2D and record alternatives" : "Alternativas 2D y registros"}</span>
              </div>
            </div>
            <div className="hcu-launch-action">
              <a className="hcu-map-preview" href={english ? "/hcu?lang=en" : "/hcu"} aria-label={english ? "Open the interactive HCU map" : "Abrir el mapa interactivo HCU"}>
                <img
                  src="/visuals/hcu-hypergraph-field.svg"
                  alt={english ? "Conceptual map of connected knowledge domains, evidence pathways and relationships in the HCU." : "Mapa conceptual de dominios de conocimiento conectados, rutas de evidencia y relaciones del HCU."}
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                />
                <span className="hcu-map-preview-label">{english ? "INTERACTIVE MAP · OPEN EXPLORER" : "MAPA INTERACTIVO · ABRIR EXPLORADOR"} <ArrowUpRight aria-hidden="true" /></span>
              </a>
              <a className="hcu-launch-button" href={english ? "/hcu?lang=en" : "/hcu"}>
                {english ? "Open HCU Observatory" : "Abrir observatorio HCU"} <ArrowUpRight aria-hidden="true" />
              </a>
              <p>{english ? "Conceptual preview. Live graph values are declared and exploratory; the visualization does not imply independent verification or causal prediction." : "Vista conceptual. Los valores del grafo interactivo son declarados y exploratorios; la visualización no implica verificación independiente ni predicción causal."}</p>
            </div>
          </div>
        </section>
        <TamvTerritorialSandbox locale={locale} />
        <TamvVisualSystems locale={locale} />
        <details className="home-extras-disclosure" lang={locale}>
          <summary>{english ? "Explore the extended atlas and media library" : "Explorar el atlas ampliado y la biblioteca multimedia"} <span aria-hidden="true">+</span></summary>
          <div className="home-extras-content">
            <TamvMindMap mapId="governance" locale={locale} />
            <TamvSectionMedia area="home" locale={locale} />
          </div>
        </details>
        </details>
      </main>
      <footer className="site-footer" lang={locale}>
        <div className="container footer-main">
          <a className="footer-brand" href={english ? "/?lang=en#inicio" : "/#inicio"} aria-label={english ? "TAMV Online Network, back to top" : "TAMV Online Network, volver al inicio"}>
            <img className="brand-mark" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Designer%20%282%29-PAOVju6OuDpAL74SbPrvSP3K7mV3bT.png" alt="" aria-hidden="true" />
            <span><strong>TAMV</strong><small>ONLINE NETWORK</small></span>
          </a>
          <p>
            {english ? "Research · Technology · Living memory" : "Investigación · Tecnología · Memoria viva"}
            <br />
            {english ? "An independent Mexican initiative originating in Mineral del Monte, Hidalgo." : "Iniciativa mexicana independiente, originada en Mineral del Monte, Hidalgo."}
            <br />
            <span>{english ? "Founding author: Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)." : "Autor fundacional: Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)."}</span>
          </p>
          <div className="ai-lounge-profile">
            <span className="ai-lounge-label">{english ? "PUBLIC AUTHOR PROFILE" : "PERFIL PÚBLICO DE AUTOR"}</span>
            <a href="https://lounge.ai/@tamvonline" target="_blank" rel="noopener noreferrer">AI Lounge <ArrowUpRight aria-hidden="true" /></a>
          </div>
          <nav className="footer-links" aria-label={english ? "Institutional links" : "Enlaces institucionales"}>
            <a href={localizedPath("/origenes", locale)}>{english ? "Origins" : "Orígenes"}</a>
            <a href={localizedPath("/quienes-somos", locale)}>{english ? "Institutional identity" : "Identidad institucional"}</a>
            <a href={localizedPath("/proyectos", locale)}>{english ? "Projects" : "Proyectos"}</a>
            <a href={localizedPath("/guia", locale)}>{english ? "Practical guide" : "Guía práctica"}</a>
            <a href={localizedPath("/estudio", locale)}>{english ? "Study & research" : "Estudio e investigación"}</a>
            <a href={localizedPath("/investigacion", locale)}>{english ? "Research" : "Investigación"}</a>
            <a href={english ? "/mcp?lang=en" : "/mcp"}>{english ? "MCP Server" : "Servidor MCP"}</a>
            <a href={localizedPath("/ecosistema", locale)}>{english ? "Ecosystem" : "Ecosistema"}</a>
            <a href={localizedPath("/desarrolladores", locale)}>{english ? "Developers" : "Desarrolladores"}</a>
            <a href={localizedPath("/estandar", locale)}>{english ? "Open integrity standard" : "Estándar de integridad abierta"}</a>
            <a href={localizedPath("/soberania-digital", locale)}>{english ? "Digital sovereignty and AI" : "Soberanía digital e IA"}</a>
            <a href={localizedPath("/comunidad", locale)}>{english ? "Open source community" : "Comunidad Open Source"}</a>
            <a href={localizedPath("/co-creacion", locale)}>{english ? "Co-create with credit and receipt" : "Co-crear con crédito y recibo"}</a>
            <a href={localizedPath("/marketplace", locale)}>Marketplace</a>
            <a href="https://orcid.org/0009-0008-5050-1539" target="_blank" rel="noopener noreferrer">ORCID <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://isni.org/isni/0000000531699229" target="_blank" rel="noopener noreferrer">ISNI <ArrowUpRight aria-hidden="true" /></a>
          </nav>
          <div className="footer-support"><TamvDonationCTA locale={locale} variant="compact" label={english ? "Support TAMV" : "Apoyar TAMV"} /></div>
        </div>
        <TamvBuildFingerprint locale={locale} />
        <TamvLatinAmericanPride locale={locale} />
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} TAMV Online Network</span>
          <span>{english ? "Independent initiative; no accreditation or third-party endorsement is implied." : "Iniciativa independiente; no implica acreditación ni respaldo de terceros."}</span>
          <a href="mailto:anubiscastillo@visitarealdelmonte.online">{english ? "Institutional contact" : "Contacto institucional"} <ArrowUpRight aria-hidden="true" /></a>
        </div>
      </footer>
    </>
  )
}
