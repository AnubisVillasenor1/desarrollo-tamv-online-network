import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { HcuExperience } from "@/components/hcu/hcu-experience"
import { HcuObservatoryHero } from "@/components/hcu/hcu-observatory-hero"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { SectionAudioGuide } from "@/components/shared/section-audio-guide"
import { getServerSession } from "@/lib/auth-helpers"
import { resolveLocale } from "@/lib/i18n"
import { getPublicHcuGraph } from "@/lib/research/queries"
import { getHcuFederationModel } from "@/lib/hcu/federation-model"
import { getPublicHcuActivity, getUserHcuActivity } from "@/lib/hcu/activity-queries"
import { getCommunitySectorReport } from "@/lib/hcu/community-queries"

export const dynamic = "force-dynamic"
type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "Unified HCU 3D observatory and exploratory simulator", description: "One interactive perspective-projected field combining the public HCU graph and the seven-federation simulation profile with source-separated provenance, filters, documented assumptions and reproducible researcher simulations." }
    : { title: "Observatorio HCU 3D unificado y simulador exploratorio", description: "Un único campo HCU tridimensional que combina el grafo público y el perfil de simulación federativa, conserva la procedencia de cada fuente, los filtros y las simulaciones reproducibles." }
}

export default async function HcuPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  // La base de datos es opcional en esta página pública: si no está configurada
  // o no responde, se muestra el modelo federado declarado en el repositorio.
  const [publicGraphResult, session] = await Promise.all([
    getPublicHcuGraph().catch(() => null),
    getServerSession().catch(() => null),
  ])
  // El pulso también es opcional: sin base de datos el mapa funciona y declara que no hay eventos.
  const [publicActivity, userActivity, communityReport] = await Promise.all([
    getPublicHcuActivity().catch(() => []),
    session?.user ? getUserHcuActivity(session.user.id).catch(() => ({ projects: [], events: [] })) : Promise.resolve({ projects: [], events: [] }),
    getCommunitySectorReport().catch(() => null),
  ])
  const activity = { events: [...publicActivity, ...userActivity.events], projects: userActivity.projects, nowMs: Date.now() }
  const federationSource = getHcuFederationModel()
  const hasPublicGraph = Boolean(publicGraphResult && publicGraphResult.domains.length > 0)
  const displaySource = hasPublicGraph && publicGraphResult ? publicGraphResult : federationSource
  const graph = {
    domains: displaySource.domains.map(({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder }) => ({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder })),
    atoms: displaySource.atoms.map(({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined }) => ({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined })),
    edges: displaySource.edges.map(({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl }) => ({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl })),
  }
  const usingDeclaredFallback = !hasPublicGraph
  const federationGraph = {
    domains: federationSource.domains.map(({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder }) => ({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder })),
    atoms: federationSource.atoms.map(({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined }) => ({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined })),
    edges: federationSource.edges.map(({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl }) => ({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl })),
  }
  const heroStats = {
    domains: (hasPublicGraph ? graph.domains.length : 0) + federationGraph.domains.length,
    atoms: (hasPublicGraph ? graph.atoms.length : 0) + federationGraph.atoms.length,
    edges: (hasPublicGraph ? graph.edges.length : 0) + federationGraph.edges.length,
  }

  return <TamvAppShell locale={locale}>
    <HcuObservatoryHero
      locale={locale}
      domains={federationGraph.domains}
      stats={heroStats}
      publicGraphAvailable={hasPublicGraph}
    />

    <nav className="hcu-dock" aria-label={english ? "HCU field index" : "Índice del campo HCU"}>
      <div className="container hcu-dock-inner">
        <span className="hcu-dock-label">HCU · {english ? "FIELD INDEX" : "ÍNDICE DEL CAMPO"}</span>
        <div className="hcu-dock-links">
          <a href="#campo-hcu">{english ? "3D field" : "Campo 3D"}</a>
          <a href="#federaciones">{english ? "Federations" : "Federaciones"}</a>
          <a href="#flujo">{english ? "Flow" : "Flujo"}</a>
          <a href="#comunidad">{english ? "Community sector" : "Sector Comunidad"}</a>
          <a href="#simulador">{english ? "Simulator" : "Simulador"}</a>
          <a href="#referencia">{english ? "Method reference" : "Referencia metodológica"}</a>
        </div>
        <a className="hcu-dock-top" href="#inicio-hcu">{english ? "Back to top" : "Volver arriba"} ↑</a>
      </div>
    </nav>

    <div className="hcu-source-notes">
      <div className="container">
        <div className="hcu-guide-slot">
          <SectionAudioGuide
            title={english ? "HCU Observatory. A field of traceable knowledge" : "Observatorio HCU. Un campo de conocimiento trazable"}
            description={english ? "Two source profiles in one spatial view; evidence status stays visible." : "Dos perfiles de origen en una sola vista espacial; el estado de evidencia permanece visible."}
            locale={locale}
            registeredGuide
          />
        </div>
        {usingDeclaredFallback && <div className="detail-note hcu-gap-note" role="status"><strong>{english ? "Public database graph not available" : "Grafo público de base de datos no disponible"}</strong><span>{english ? "The page renders the declared federations-v1 model from the repository instead of the database-backed public graph. These are explicit synthetic hypotheses, not observations, and no data loss is implied: the database may simply not be configured in this deployment." : "La página muestra el modelo federations-v1 declarado en el repositorio en lugar del grafo público servido por la base de datos. Son hipótesis sintéticas explícitas, no observaciones, y no implica pérdida de datos: la base de datos puede no estar configurada en este despliegue."}</span></div>}
        <div className="detail-note hcu-gap-note">
          <strong>{english ? "One 3D observatory · two traceable source profiles" : "Un solo observatorio 3D · dos perfiles de origen trazables"}</strong>
          <span>{usingDeclaredFallback
            ? (english ? "The database-backed public graph is unavailable in this deployment, so the single 3D field shows the declared seven-federation synthetic profile only. When the public graph is available, both source profiles are fused into this same visualization." : "El grafo público de base de datos no está disponible en este despliegue; por eso el único campo 3D muestra por ahora el perfil sintético declarado de siete federaciones. Cuando el grafo público esté disponible, ambos perfiles se fusionarán en esta misma visualización.")
            : (english ? "The public graph and the seven-federation simulation profile are rendered together in one interactive 3D field. Their identifiers and provenance remain namespaced, so historical domains are not forced into a false one-to-one mapping and synthetic hypotheses are not presented as observed evidence." : "El grafo público y el perfil de simulación de siete federaciones se representan juntos en un único campo 3D interactivo. Sus identificadores y procedencias permanecen separados por espacio de nombres: no se fuerza una correspondencia falsa entre dominios históricos ni se presentan hipótesis sintéticas como evidencia observada.")}</span>
        </div>
      </div>
    </div>

    <HcuExperience graph={graph} federationGraph={federationGraph} loggedIn={Boolean(session?.user)} locale={locale} publicGraphAvailable={hasPublicGraph} activity={activity} simulationAtoms={hasPublicGraph ? undefined : []} communityReport={communityReport} />

    <section className="section hcu-spec-section" id="referencia">
      <div className="container hcu-spec-card">
        <div>
          <p className="eyebrow eyebrow-light">{english ? "METHOD REFERENCE" : "REFERENCIA METODOLÓGICA"}</p>
          <h2>{english ? "The instrument is not the full architecture." : "El instrumento no es toda la arquitectura."}</h2>
          <p>{english ? "This version serves the public graph and authenticated simulation only. It does not execute the complete L01–L14 governed pipeline, external actions, digital signatures, or external anchoring described as future requirements." : "Esta versión sirve el grafo público y la simulación autenticada. No ejecuta el pipeline gobernado L01–L14 completo, efectos externos, firmas digitales ni anclajes externos descritos como requisitos futuros."}</p>
          <p>{english ? "The result hash is a local integrity check. It cannot detect a full rewrite without an external anchor and is not a cryptographic certificate." : "El hash de resultado es un control local de integridad. Sin ancla externa no detecta una reescritura completa ni es un certificado criptográfico."}</p>
        </div>
        <div className="hcu-spec-actions">
          <Link className="button button-copper" href="https://doi.org/10.5281/zenodo.19436662" target="_blank" rel="noopener noreferrer">{english ? "Open master reference" : "Consultar referencia maestra"} <ArrowUpRight aria-hidden="true" /></Link>
          <Link className="text-link" href="/desarrolladores">{english ? "Read API documentation" : "Ver documentación API"} <ArrowUpRight aria-hidden="true" /></Link>
          <Link className="text-link" href="/enciclopedia/04-modulos-tecnicos">{english ? "Read the encyclopedia technical chapter" : "Consultar el capítulo técnico de la enciclopedia"} <ArrowUpRight aria-hidden="true" /></Link>
          <Link className="text-link" href="/api/public/knowledge-graph" target="_blank" rel="noopener noreferrer">{english ? "Explore the public knowledge graph (JSON-LD)" : "Explorar el grafo público de conocimiento (JSON-LD)"} <ArrowUpRight aria-hidden="true" /></Link>
        </div>
        <div className="detail-note hcu-gap-note">
          <strong>{english ? "Note on the DOI" : "Nota sobre el DOI"}</strong>
          <span>{english ? "DOI 10.5281/zenodo.19436662 carries a triple attribution in the documents: the Atlas (Atlas V4, header), the Conceptual Consistency Evaluation of Isabella V1.0 (Atlas V4, §XV), and the OSF project “TAMV Paradigm & RDM Digital Hub” (OSF, §V); the Master Manual assigns that same Evaluation to DOI 10.5281/zenodo.20606361." : "El DOI 10.5281/zenodo.19436662 tiene triple atribución en los documentos: el Atlas (Atlas V4, encabezado), la Evaluación de Consistencia Conceptual de Isabella V1.0 (Atlas V4, §XV) y el proyecto OSF «TAMV Paradigm & RDM Digital Hub» (OSF, §V); el Manual Maestro asigna esa misma Evaluación al DOI 10.5281/zenodo.20606361."}</span>
        </div>
      </div>
    </section>
  </TamvAppShell>
}
