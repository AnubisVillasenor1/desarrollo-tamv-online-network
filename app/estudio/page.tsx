import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, BookOpen, Fingerprint, GitBranch, Scale, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { PageIntro } from "@/components/shared/page-intro"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { localizedPath, resolveLocale } from "@/lib/i18n"
import { getHcuFederationModel } from "@/lib/hcu/federation-model"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "TAMV Study & Research | Architecture, evidence and governance", description: "Explore TAMV's documented architecture, research records, public verification tools and governance frameworks." }
    : { title: "TAMV Estudio e Investigación | Arquitectura, evidencia y gobernanza", description: "Explora la arquitectura documentada de TAMV, sus registros de investigación, herramientas públicas de verificación y marcos de gobernanza." }
}


const federations = getHcuFederationModel().domains

const areas = [
  { icon: BookOpen, titleEs: "Atlas y conocimiento", titleEn: "Atlas and knowledge", descriptionEs: "Consulta la enciclopedia, el mapa HCU y los dominios conceptuales que organizan la arquitectura TAMV.", descriptionEn: "Explore the encyclopedia, HCU map and conceptual domains that organize TAMV architecture.", links: [{ href: "/atlas", es: "Atlas visual", en: "Visual atlas" }, { href: "/hcu", es: "Observatorio HCU", en: "HCU observatory" }, { href: "/enciclopedia", es: "Enciclopedia", en: "Encyclopedia" }] },
  { icon: ShieldCheck, titleEs: "Gobernanza y verificación", titleEn: "Governance and verification", descriptionEs: "Revisa los marcos C.R.O.W.N. y LATAMV, el estándar de integridad y los límites declarados de cada herramienta.", descriptionEn: "Review C.R.O.W.N. and LATAMV frameworks, the integrity standard and the declared limits of each tool.", links: [{ href: "/gobernanza", es: "Gobernanza", en: "Governance" }, { href: "/estandar", es: "Estándar de integridad", en: "Integrity standard" }, { href: "/desarrolladores", es: "Interfaces y API", en: "Interfaces and API" }] },
  { icon: Fingerprint, titleEs: "Investigación citable", titleEn: "Citable research", descriptionEs: "Accede a publicaciones, perfiles y registros persistentes externos para comprobar versiones y procedencia.", descriptionEn: "Access publications, profiles and external persistent records to check versions and provenance.", links: [{ href: "/investigacion", es: "Investigación", en: "Research" }, { href: "/investigacion/publicaciones", es: "Publicaciones", en: "Publications" }, { href: "/fuentes", es: "Fuentes", en: "Sources" }] },
  { icon: Scale, titleEs: "Marco institucional", titleEn: "Institutional framework", descriptionEs: "Consulta identidad, sostenibilidad y rutas de colaboración institucional sin confundir una propuesta con un aval externo.", descriptionEn: "Review identity, sustainability and institutional collaboration pathways without conflating a proposal with external endorsement.", links: [{ href: "/quienes-somos", es: "Identidad institucional", en: "Institutional identity" }, { href: "/institucionalizacion", es: "Ruta institucional", en: "Institutional pathway" }, { href: "/membresias", es: "Membresías", en: "Memberships" }] },
  { icon: GitBranch, titleEs: "Territorio y sistemas", titleEn: "Territory and systems", descriptionEs: "Conecta los modelos conceptuales con los sistemas y repositorios públicos catalogados.", descriptionEn: "Connect conceptual models with catalogued public systems and repositories.", links: [{ href: "/ecosistema", es: "Catálogo del ecosistema", en: "Ecosystem catalogue" }, { href: "/proyectos", es: "Proyectos", en: "Projects" }] },
]

export default async function StudyPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return <TamvAppShell locale={locale} vertical="study">
    <PageIntro number="01" eyebrow={english ? "TAMV STUDY & RESEARCH" : "TAMV ESTUDIO E INVESTIGACIÓN"} title={english ? "Architecture you can inspect." : "Una arquitectura que puedes examinar."} accent={english ? "Evidence, context and traceability." : "Evidencia, contexto y trazabilidad."} description={english ? "A focused space for researchers, auditors, universities and institutional partners to study the documented model, consult sources and inspect public interfaces." : "Un espacio especializado para investigadores, auditores, universidades y aliados institucionales que necesitan estudiar el modelo documentado, consultar fuentes y examinar interfaces públicas."} locale={locale} actions={<LanguageSwitch pathname="/estudio" locale={locale} />} />
    <section className="section">
      <div className="container">
        <div className="study-vertical-grid">
          {areas.map((area) => { const Icon = area.icon; return <article className="study-vertical-card" key={area.titleEs}>
            <Icon aria-hidden="true" />
            <h2>{english ? area.titleEn : area.titleEs}</h2>
            <p>{english ? area.descriptionEn : area.descriptionEs}</p>
            <nav aria-label={english ? area.titleEn : area.titleEs}>{area.links.map((link) => <Link key={link.href} href={link.href}>{english ? link.en : link.es} <ArrowUpRight aria-hidden="true" /></Link>)}</nav>
          </article> })}
        </div>
        <section className="study-federations" aria-labelledby="study-federations-title">
          <p className="eyebrow">{english ? "CONCEPTUAL ARCHITECTURE" : "ARQUITECTURA CONCEPTUAL"}</p>
          <h2 id="study-federations-title">{english ? "The seven federations" : "Las siete federaciones"}</h2>
          <p>{english ? "A navigable conceptual map for studying the TAMV ecosystem. These labels describe the model; each implementation still requires its own repository evidence, tests and deployment status." : "Un mapa conceptual navegable para estudiar el ecosistema TAMV. Estas denominaciones describen el modelo; cada implementación requiere sus propias evidencias de repositorio, pruebas y estado de despliegue."}</p>
          <div className="study-federation-grid">
            {federations.map((item) => <article className="study-federation" key={item.id}>
              <span>{String(item.sortOrder).padStart(2, "0")}</span>
              <h3>{english ? item.nameEn : item.nameEs}</h3>
              <p>{english ? item.descriptionEn : item.descriptionEs}</p>
            </article>)}
          </div>
          <Link href={localizedPath("/atlas", locale)} className="study-federation-link">{english ? "Open the visual atlas" : "Abrir el atlas visual"} <ArrowUpRight aria-hidden="true" /></Link>
        </section>
        <section className="study-reference-index" aria-labelledby="study-reference-title">
          <p className="eyebrow">{english ? "PERSISTENT RECORDS & PUBLIC CONTRACTS" : "REGISTROS PERSISTENTES Y CONTRATOS PÚBLICOS"}</p>
          <h2 id="study-reference-title">{english ? "Sources you can cite and inspect." : "Fuentes que puedes citar y examinar."}</h2>
          <p>{english ? "External records are linked directly so readers can check the deposited version, metadata and source terms." : "Los registros externos se enlazan directamente para que cada lector pueda comprobar la versión depositada, los metadatos y las condiciones de la fuente."}</p>
          <div className="study-reference-links">
            <Link href={localizedPath("/estudio/biblioteca", locale)}>{english ? "Undermind research library · searchable bibliography" : "Biblioteca científica importada desde Undermind · catálogo consultable"} <ArrowUpRight aria-hidden="true" /></Link>
            <a href="https://doi.org/10.5281/zenodo.19436662" target="_blank" rel="noopener noreferrer">Zenodo · 19436662 <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://doi.org/10.5281/zenodo.20606361" target="_blank" rel="noopener noreferrer">Zenodo · 20606361 <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://doi.org/10.17605/OSF.IO/T3WMY" target="_blank" rel="noopener noreferrer">OSF · T3WMY <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://doi.org/10.6084/m9.figshare.32135389" target="_blank" rel="noopener noreferrer">Figshare · 32135389 <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://doi.org/10.6084/m9.figshare.32098846" target="_blank" rel="noopener noreferrer">Figshare · 32098846 <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://desarrollo-tamv-online-network.vercel.app/api/v1/ecosystem" target="_blank" rel="noopener noreferrer">API · Ecosystem JSON <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://desarrollo-tamv-online-network.vercel.app/openapi.yaml" target="_blank" rel="noopener noreferrer">OpenAPI 3.1 <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/docs/governance/latamv-v2-specification.md" target="_blank" rel="noopener noreferrer">LATAMV 2.0 · Specification <ArrowUpRight aria-hidden="true" /></a>
            <a href="https://github.com/OsoPanda1/visitarealdelmonte" target="_blank" rel="noopener noreferrer">RDM Digital · Territorial case <ArrowUpRight aria-hidden="true" /></a>
          </div>
        </section>
        <aside className="study-integrity-note">
          <strong>{english ? "Interpretation rule" : "Regla de interpretación"}</strong>
          <p>{english ? "A specification, repository, citation or interface is not by itself proof of independent validation, production deployment, regulatory compliance or institutional endorsement. Check the status and evidence for each individual claim." : "Una especificación, repositorio, cita o interfaz no demuestra por sí sola validación independiente, despliegue en producción, cumplimiento regulatorio ni respaldo institucional. Comprueba el estado y la evidencia de cada afirmación concreta."}</p>
        </aside>
        <div className="study-community-bridge"><div><p className="eyebrow">{english ? "FROM RESEARCH TO CONTRIBUTION" : "DE LA INVESTIGACIÓN A LA CONTRIBUCIÓN"}</p><h2>{english ? "Have a concrete implementation to contribute?" : "¿Tienes una implementación concreta que aportar?"}</h2><p>{english ? "Move into the open-source space to discover repositories, contribution paths and project submission." : "Pasa al espacio open source para descubrir repositorios, rutas de contribución y presentación de proyectos."}</p></div><Link href={english ? "/comunidad?lang=en" : "/comunidad"}>{english ? "Open community" : "Ir a la comunidad"} <ArrowUpRight aria-hidden="true" /></Link></div>
      </div>
    </section>
  </TamvAppShell>
}
