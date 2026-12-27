"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight, Compass } from "lucide-react"
import { localizedPath, type Locale } from "@/lib/i18n"

type RouteGuide = {
  prefix: string
  section: { es: string; en: string }
  summary: { es: string; en: string }
  nextHref: string
  nextLabel: { es: string; en: string }
}

const routeGuides: RouteGuide[] = [
  {
    prefix: "/guia",
    section: { es: "Guía práctica", en: "Practical guide" },
    summary: { es: "Una ruta sencilla para entender qué ofrece TAMV y elegir tu siguiente paso.", en: "A simple path to understand TAMV and choose your next step." },
    nextHref: "/ecosistema",
    nextLabel: { es: "Ver el mapa del ecosistema", en: "View the ecosystem map" },
  },
  {
    prefix: "/ecosistema",
    section: { es: "Mapa del ecosistema", en: "Ecosystem map" },
    summary: { es: "Conecta cada área con sus proyectos, recursos y formas de participación.", en: "Connect each area with its projects, resources and ways to participate." },
    nextHref: "/guia",
    nextLabel: { es: "Seguir el recorrido guiado", en: "Follow the guided tour" },
  },
  {
    prefix: "/atlas-infraestructura-digital",
    section: { es: "Atlas de infraestructura digital", en: "Digital infrastructure atlas" },
    summary: { es: "Compara componentes, dependencias y criterios para entender la infraestructura.", en: "Compare components, dependencies and criteria to understand the infrastructure." },
    nextHref: "/desarrolladores",
    nextLabel: { es: "Guía técnica", en: "Technical guide" },
  },
  {
    prefix: "/investigacion",
    section: { es: "Investigación", en: "Research" },
    summary: { es: "Sigue preguntas, métodos y resultados hasta sus fuentes y límites.", en: "Follow questions, methods and findings back to their sources and limitations." },
    nextHref: "/fuentes",
    nextLabel: { es: "Consultar fuentes", en: "Browse sources" },
  },
  {
    prefix: "/estudio",
    section: { es: "Estudio e investigación", en: "Study & research" },
    summary: { es: "Encuentra temas, biblioteca y herramientas para explorar conocimiento abierto.", en: "Find topics, the library and tools for exploring open knowledge." },
    nextHref: "/investigacion",
    nextLabel: { es: "Ver investigación", en: "View research" },
  },
  {
    prefix: "/fuentes",
    section: { es: "Fuentes y referencias", en: "Sources & references" },
    summary: { es: "Comprueba procedencia, atribución y alcance antes de reutilizar información.", en: "Check provenance, attribution and scope before reusing information." },
    nextHref: "/investigacion",
    nextLabel: { es: "Volver a investigación", en: "Return to research" },
  },
  {
    prefix: "/hcu",
    section: { es: "Observatorio HCU", en: "HCU Observatory" },
    summary: { es: "Explora relaciones declaradas entre conceptos y revisa el estado de su evidencia.", en: "Explore declared links between concepts and review their evidence status." },
    nextHref: "/fuentes",
    nextLabel: { es: "Revisar fuentes", en: "Review sources" },
  },
  {
    prefix: "/atlas",
    section: { es: "Atlas visual", en: "Visual atlas" },
    summary: { es: "Recorre los dominios del ecosistema y abre la ficha que responda tu pregunta.", en: "Browse ecosystem areas and open the entry that answers your question." },
    nextHref: "/ecosistema",
    nextLabel: { es: "Ver mapa del ecosistema", en: "View ecosystem map" },
  },
  {
    prefix: "/enciclopedia",
    section: { es: "Enciclopedia", en: "Encyclopedia" },
    summary: { es: "Consulta conceptos documentados y sigue sus referencias para ampliar contexto.", en: "Look up documented concepts and follow their references for more context." },
    nextHref: "/fuentes",
    nextLabel: { es: "Explorar fuentes", en: "Explore sources" },
  },
  {
    prefix: "/comunidad",
    section: { es: "Comunidad", en: "Community" },
    summary: { es: "Encuentra cómo aprender, participar y colaborar con otras personas.", en: "Find ways to learn, participate and collaborate with others." },
    nextHref: "/foro",
    nextLabel: { es: "Ir al foro", en: "Visit the forum" },
  },
  {
    prefix: "/foro",
    section: { es: "Foro comunitario", en: "Community forum" },
    summary: { es: "Pregunta, comparte contexto y continúa conversaciones con respeto.", en: "Ask questions, share context and continue respectful conversations." },
    nextHref: "/comunidad",
    nextLabel: { es: "Ver formas de participar", en: "Ways to participate" },
  },
  {
    prefix: "/desarrolladores",
    section: { es: "Desarrollo e integración", en: "Development & integration" },
    summary: { es: "Revisa documentación, límites y pasos antes de conectar o construir.", en: "Review documentation, boundaries and steps before integrating or building." },
    nextHref: "/estandar",
    nextLabel: { es: "Ver estándar", en: "View the standard" },
  },
  {
    prefix: "/mcp",
    section: { es: "Herramientas e integraciones", en: "Tools & integrations" },
    summary: { es: "Conoce qué puede conectarse, qué permisos requiere y cómo verificarlo.", en: "Learn what can connect, which permissions it needs and how to verify it." },
    nextHref: "/desarrolladores",
    nextLabel: { es: "Documentación técnica", en: "Technical documentation" },
  },
  {
    prefix: "/arquitectura",
    section: { es: "Arquitectura", en: "Architecture" },
    summary: { es: "Entiende los componentes, sus relaciones y el nivel de madurez declarado.", en: "Understand components, their relationships and their stated maturity." },
    nextHref: "/atlas-infraestructura-digital",
    nextLabel: { es: "Abrir atlas técnico", en: "Open technical atlas" },
  },
  {
    prefix: "/gobernanza",
    section: { es: "Gobernanza", en: "Governance" },
    summary: { es: "Revisa principios, responsabilidades y los mecanismos de rendición de cuentas.", en: "Review principles, responsibilities and accountability mechanisms." },
    nextHref: "/estandar",
    nextLabel: { es: "Consultar el estándar", en: "Read the standard" },
  },
  {
    prefix: "/soberania-digital",
    section: { es: "Soberanía digital e IA", en: "Digital sovereignty & AI" },
    summary: { es: "Explora decisiones de tecnología, autonomía y uso responsable de IA.", en: "Explore technology choices, autonomy and responsible AI use." },
    nextHref: "/gobernanza",
    nextLabel: { es: "Ver gobernanza", en: "View governance" },
  },
  {
    prefix: "/estandar",
    section: { es: "Estándares e integridad", en: "Standards & integrity" },
    summary: { es: "Consulta criterios y evidencia sin confundir una especificación con una certificación.", en: "Review criteria and evidence without mistaking a specification for certification." },
    nextHref: "/investigacion",
    nextLabel: { es: "Seguir la evidencia", en: "Follow the evidence" },
  },
  {
    prefix: "/institucionalizacion",
    section: { es: "Ruta institucional", en: "Institutional pathway" },
    summary: { es: "Conoce el estado, alcance y límites de los procesos de vinculación.", en: "Review the status, scope and limitations of partnership pathways." },
    nextHref: "/alianzas",
    nextLabel: { es: "Explorar alianzas", en: "Explore partnerships" },
  },
  {
    prefix: "/alianzas",
    section: { es: "Alianzas", en: "Partnerships" },
    summary: { es: "Consulta opciones de colaboración y qué información se necesita para avanzar.", en: "Explore collaboration options and the information needed to proceed." },
    nextHref: "/institucionalizacion",
    nextLabel: { es: "Ruta institucional", en: "Institutional pathway" },
  },
  {
    prefix: "/proyectos",
    section: { es: "Proyectos", en: "Projects" },
    summary: { es: "Compara objetivos, estado y límites antes de elegir dónde colaborar.", en: "Compare goals, status and limitations before choosing where to contribute." },
    nextHref: "/comunidad",
    nextLabel: { es: "Encontrar comunidad", en: "Find the community" },
  },
  {
    prefix: "/co-creacion",
    section: { es: "Co-creación", en: "Co-creation" },
    summary: { es: "Ruta trazable: explora, regístrate, propón, contribuye y conserva crédito y recibo.", en: "Traceable path: explore, register, propose, contribute and keep credit and receipt." },
    nextHref: "/comunidad",
    nextLabel: { es: "Entrar a Community Devs", en: "Enter Community Devs" },
  },
  {
    prefix: "/marketplace",
    section: { es: "Marketplace", en: "Marketplace" },
    summary: { es: "Explora herramientas y propuestas; revisa cada ficha antes de tomar decisiones.", en: "Explore tools and proposals; review each entry before making decisions." },
    nextHref: "/proyectos",
    nextLabel: { es: "Ver proyectos", en: "View projects" },
  },
  {
    prefix: "/portal",
    section: { es: "Tu espacio", en: "Your workspace" },
    summary: { es: "Gestiona tu participación, propuestas y perfil desde un solo lugar.", en: "Manage your participation, proposals and profile in one place." },
    nextHref: "/guia",
    nextLabel: { es: "Consultar la guía", en: "Open the guide" },
  },
]

export function TamvRouteCompass({ locale = "es" }: { locale?: Locale }) {
  const pathname = usePathname() || "/"
  const english = locale === "en"
  const route = routeGuides.find(({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  const section = route?.section[english ? "en" : "es"] ?? (english ? "Start here" : "Empieza aquí")
  const summary = route?.summary[english ? "en" : "es"] ?? (english
    ? "Learn, research or collaborate across TAMV."
    : "Aprende, investiga o participa en TAMV.")
  const nextHref = route?.nextHref ?? "/ecosistema"
  const nextLabel = route?.nextLabel[english ? "en" : "es"] ?? (english ? "View the ecosystem map" : "Ver el mapa del ecosistema")

  return (
    <nav className="tamv-route-compass" aria-label={english ? "Section orientation" : "Orientación de esta sección"}>
      <div className="container tamv-route-compass-inner">
        <div className="tamv-route-compass-context">
          <span className="tamv-route-compass-kicker">{english ? "YOU ARE HERE" : "ESTÁS AQUÍ"}</span>
          <div className="tamv-route-compass-copy">
            <strong>{section}</strong>
            <span>{summary}</span>
          </div>
        </div>
        <div className="tamv-route-compass-actions">
          <Link className="tamv-route-next" href={localizedPath(nextHref, locale)}>
            <span className="tamv-route-next-prefix">{english ? "NEXT STEP" : "SIGUIENTE PASO"}</span>
            <span>{nextLabel}</span>
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link className="tamv-route-help" href={localizedPath("/guia", locale)}>
            <Compass aria-hidden="true" />
            <span>{english ? "Need help?" : "¿Dudas? Guía"}</span>
          </Link>
        </div>
      </div>
    </nav>
  )
}
