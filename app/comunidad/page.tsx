import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, BookOpen, Braces, GitBranch, Users, Workflow } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { TamvSectionMedia } from "@/components/tamv-section-media"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { resolveLocale } from "@/lib/i18n"
import { getServerSession } from "@/lib/auth-helpers"
import { listRecentVisibleTopics, type RecentForumTopic } from "@/lib/forum/read"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "TAMV Online Network Community Devs | Open source projects and contributors", description: "Discover TAMV projects, developer interfaces, contribution paths and the project-submission workflow." }
    : { title: "TAMV Online Network Community Devs | Proyectos y colaboradores open source", description: "Descubre proyectos TAMV, interfaces para desarrolladores, rutas de contribución y el flujo de presentación de proyectos." }
}

const paths = [
  { icon: GitBranch, number: "01", titleEs: "Explora proyectos", titleEn: "Explore projects", bodyEs: "Consulta los sistemas y repositorios catalogados, su stack declarado y sus fuentes públicas antes de elegir dónde colaborar.", bodyEn: "Review catalogued systems and repositories, their declared stack and public sources before choosing where to contribute.", href: "/ecosistema", actionEs: "Abrir catálogo del ecosistema", actionEn: "Open ecosystem catalogue" },
  { icon: Braces, number: "02", titleEs: "Elige una contribución", titleEn: "Choose a contribution", bodyEs: "Trabaja en documentación, traducción, accesibilidad, pruebas reproducibles, ingeniería o revisión de procedencia.", bodyEn: "Work on documentation, translation, accessibility, reproducible tests, engineering or provenance review.", href: "/desarrolladores", actionEs: "Consultar guía técnica", actionEn: "Read developer guide" },
  { icon: Workflow, number: "03", titleEs: "Presenta tu proyecto", titleEn: "Submit your project", bodyEs: "Describe el propósito, enlaza el repositorio y declara licencia, responsables, madurez y oportunidades de colaboración. El envío no garantiza inclusión en el catálogo ni aceptación.", bodyEn: "Describe the purpose, link the repository and declare licensing, maintainers, maturity and contribution opportunities. Submission does not guarantee catalogue inclusion or acceptance.", href: "/comunidad/proponer", actionEs: "Proponer un proyecto", actionEn: "Propose a project" },
]

export default async function CommunityPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const session = await getServerSession()
  // Live forum activity. null means the database is unavailable; the page still renders.
  let recentTopics: RecentForumTopic[] | null = null
  try {
    recentTopics = await listRecentVisibleTopics(5)
  } catch {
    console.error("Community landing forum read failed")
  }
  return <TamvAppShell locale={locale} vertical="community">
    <PageIntro number="02" eyebrow={english ? "TAMV ONLINE NETWORK · COMMUNITY DEVS" : "TAMV ONLINE NETWORK · COMMUNITY DEVS"} title={english ? "Build in the open." : "Construye en abierto."} accent={english ? "Projects, people and shared resources." : "Proyectos, talento y recursos compartidos."} description={english ? "A practical space for developers, software architects, designers, students and independent creators to discover work, contribute skills and submit projects." : "Un espacio práctico para desarrolladores, arquitectos de software, diseñadores, estudiantes y creadores independientes que quieren descubrir proyectos, aportar talento y presentar sus propios trabajos."} locale={locale} actions={<LanguageSwitch pathname="/comunidad" locale={locale} />} />
    <section className="section">
      <div className="container">
        <div className="community-dev-hero">
          <div><p className="eyebrow">{english ? "START HERE" : "COMIENZA AQUÍ"}</p><h2>{english ? "Turn interest into a concrete contribution." : "Convierte tu interés en una contribución concreta."}</h2><p>{english ? "Find a repository, choose a tractable task and document what changed. Community participation is distinct from institutional research review." : "Encuentra un repositorio, elige una tarea abordable y documenta qué cambió. La participación comunitaria es distinta de la revisión institucional de investigación."}</p></div>
          <div className="community-dev-actions"><Link href="/ecosistema">{english ? "Browse projects" : "Explorar proyectos"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/proponer">{english ? "Submit a project" : "Publicar una propuesta"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/foro">{english ? "Join the forum" : "Entrar al foro"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/grupos">{english ? "Groups" : "Grupos"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/chats">{english ? "Chats" : "Chats"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/co-creacion">{english ? "Co-creation path with credit and receipt" : "Ruta de co-creación con crédito y recibo"} <ArrowUpRight aria-hidden="true" /></Link></div>
        </div>
        <section className="community-dev-resource" aria-labelledby="community-join-title">
          <div>
            <p className="eyebrow">{english ? "PARTICIPATE" : "PARTICIPA"}</p>
            <h2 id="community-join-title">{english ? "One account, one traceable path." : "Una cuenta, una ruta trazable."}</h2>
            {session?.user
              ? <p>{english ? "You are signed in. Follow your community application, keep your research profile current and open a conversation in the forum." : "Tu sesión está activa. Sigue tu solicitud de incorporación, mantén actualizado tu perfil de investigación y abre una conversación en el foro."}</p>
              : <p>{english ? "Create an account to apply for community participation, keep a research profile and post in the forum. An account is not the same as an accepted membership, and every application is reviewed by a person." : "Crea una cuenta para solicitar incorporación comunitaria, mantener un perfil de investigación y publicar en el foro. Tener cuenta no equivale a una membresía aceptada; cada solicitud la revisa una persona."}</p>}
          </div>
          <div className="community-dev-resource-links">
            {session?.user
              ? <>
                <Link href="/portal/membresia">{english ? "My community application" : "Mi solicitud de comunidad"} <ArrowUpRight aria-hidden="true" /></Link>
                <Link href="/portal/perfil">{english ? "My research profile" : "Mi perfil de investigación"} <ArrowUpRight aria-hidden="true" /></Link>
                <Link href="/portal/propuestas">{english ? "My proposals" : "Mis propuestas"} <ArrowUpRight aria-hidden="true" /></Link>
                <Link href="/foro">{english ? "Open the forum" : "Abrir el foro"} <ArrowUpRight aria-hidden="true" /></Link>
              </>
              : <>
                <Link href="/sign-up?next=%2Fforo">{english ? "Create an account" : "Crear una cuenta"} <ArrowUpRight aria-hidden="true" /></Link>
                <Link href="/sign-in?next=%2Fforo">{english ? "Sign in" : "Iniciar sesión"} <ArrowUpRight aria-hidden="true" /></Link>
                <Link href="/foro">{english ? "Read the forum first" : "Leer el foro primero"} <ArrowUpRight aria-hidden="true" /></Link>
              </>}
          </div>
        </section>
        <div className="community-dev-paths">
          {paths.map((item) => { const Icon = item.icon; return <article className="community-dev-path" key={item.number}><div className="community-dev-path-top"><span>{item.number}</span><Icon aria-hidden="true" /></div><h2>{english ? item.titleEn : item.titleEs}</h2><p>{english ? item.bodyEn : item.bodyEs}</p><Link href={item.href}>{english ? item.actionEn : item.actionEs} <ArrowRight aria-hidden="true" /></Link></article> })}
        </div>
        <section className="community-dev-resource" aria-labelledby="community-forum-title">
          <div>
            <p className="eyebrow">{english ? "COMMUNITY FORUM" : "FORO COMUNITARIO"}</p>
            <h2 id="community-forum-title">{english ? "Latest conversations" : "Conversaciones recientes"}</h2>
            {recentTopics === null ? <p>{english ? "The forum is temporarily unavailable." : "El foro no está disponible temporalmente."}</p>
              : recentTopics.length === 0 ? <p>{english ? "No conversations yet. Open the first one from the forum." : "Todavía no hay conversaciones. Abre la primera desde el foro."}</p>
              : <ol className="community-forum-recent">
                {recentTopics.map((topic) => <li key={topic.id}>
                  <Link href={`/foro/${topic.id}`}>{topic.title}</Link>
                  <span> · {topic.replyCount} {english ? "replies" : "respuestas"} · {new Date(topic.lastActivityAt).toLocaleDateString(english ? "en-US" : "es-MX", { dateStyle: "medium" })}</span>
                </li>)}
              </ol>}
          </div>
          <div className="community-dev-resource-links"><Link href="/foro">{english ? "Open the forum" : "Abrir el foro"} <ArrowUpRight aria-hidden="true" /></Link></div>
        </section>
        <section className="community-dev-resource" aria-labelledby="community-resources-title"><div><p className="eyebrow">{english ? "DEVELOPER RESOURCES" : "RECURSOS PARA DESARROLLADORES"}</p><h2 id="community-resources-title">{english ? "Use the interfaces that already exist." : "Aprovecha las interfaces disponibles."}</h2><p>{english ? "Inspect the API quickstart, open data exports, HCU graph and public ecosystem metadata. Each interface describes its access conditions and limitations." : "Consulta la guía de API, las exportaciones de datos abiertos, el grafo HCU y los metadatos públicos del ecosistema. Cada interfaz describe sus condiciones de acceso y limitaciones."}</p></div><div className="community-dev-resource-links"><Link href="/desarrolladores">API y guía de inicio <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/estado">{english ? "Community status" : "Estado de la comunidad"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/grupos">{english ? "Groups" : "Grupos"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/chats">{english ? "Chats" : "Chats"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/nexus">{english ? "Nexus fusion (Dreamspace)" : "Fusión Nexus (Dreamspace)"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/comunidad/modulos">{english ? "Community modules" : "Módulos comunitarios"} <ArrowUpRight aria-hidden="true" /></Link><Link href="/proyectos">Catálogo de proyectos <ArrowUpRight aria-hidden="true" /></Link><a href="https://github.com/OsoPanda1/desarrollo-tamv-online-network" target="_blank" rel="noopener noreferrer">Repositorio principal <ArrowUpRight aria-hidden="true" /></a><a href="https://lounge.ai/@tamvonline" target="_blank" rel="noopener noreferrer">TAMV en AI Lounge <ArrowUpRight aria-hidden="true" /></a></div></section>
        <section className="community-dev-sustainability"><div><Users aria-hidden="true" /><h2>{english ? "Creator sustainability" : "Sostenibilidad de quienes crean"}</h2></div><p>{english ? "The community can explore sponsorships, services and mixed licensing, but revenue-sharing percentages and payout rules must be published as formal terms before being represented as an active benefit. No automatic creator fund or 75/25 distribution is claimed by this page." : "La comunidad puede explorar patrocinios, servicios y licencias híbridas, pero los porcentajes de reparto y las reglas de pago deben publicarse como condiciones formales antes de presentarse como un beneficio activo. Esta página no afirma que exista un fondo automático ni una distribución 75/25 operativa."}</p><Link href="/apoyar">{english ? "Explore support options" : "Consultar formas de apoyo"} <ArrowUpRight aria-hidden="true" /></Link></section>
        <div className="community-dev-bridge"><div><BookOpen aria-hidden="true" /><div><h2>{english ? "From a working project to citable research" : "De un proyecto funcional a investigación citable"}</h2><p>{english ? "When a project has stable documentation, traceable sources and a reviewable release, it can be proposed for study and research review. Promotion is a review path, not an automatic status change." : "Cuando un proyecto dispone de documentación estable, fuentes trazables y una versión revisable, puede proponerse para evaluación en estudio e investigación. La promoción es una ruta de revisión, no un cambio de estado automático."}</p></div></div><Link href={english ? "/estudio?lang=en" : "/estudio"}>{english ? "Visit study and research" : "Visitar estudio e investigación"} <ArrowUpRight aria-hidden="true" /></Link></div>
      </div>
    </section>
    <TamvSectionMedia area="community" locale={locale} />
  </TamvAppShell>
}
