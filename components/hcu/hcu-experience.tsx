"use client"

import { useMemo, useState, type CSSProperties } from "react"
import { ArrowUpRight } from "lucide-react"
import { HcuGraph, type HcuActivityInput, type HcuGraphData } from "@/components/hcu/hcu-graph"
import { HcuFederationModel } from "@/components/hcu/hcu-federation-model"
import { HcuFlowView } from "@/components/hcu/hcu-flow-view"
import { HcuSimulator } from "@/components/hcu/hcu-simulator"
import { HcuCommunitySector } from "@/components/hcu/hcu-community-sector"
import type { CommunitySectorReport } from "@/lib/hcu/community-sector"
import type { Locale } from "@/lib/i18n"

type ModelProfile = "federations-v1" | "public-graph-v1"

type HcuGraphInput = HcuGraphData

const HCU_CHIP_COLORS = ["#6fe0d3", "#86baff", "#edca79", "#e68eac", "#b5a0f0", "#8bd1a6", "#f0b18d"]


function mergeHcuGraphs(publicGraph: HcuGraphInput, federationGraph: HcuGraphInput, publicGraphAvailable: boolean): HcuGraphInput {
  // IDs are namespaced rather than semantically conflated: the historical/public
  // corpus and the synthetic seven-federation profile remain distinguishable.
  const publicDomainId = (id: string) => `public:${id}`
  const publicAtomId = (id: string) => `public:${id}`
  const federationDomainId = (id: string) => `federation:${id}`
  const federationAtomId = (id: string) => `federation:${id}`
  const domainOffset = Math.max(0, ...(publicGraphAvailable ? publicGraph.domains.map((domain) => domain.sortOrder) : []))
  return {
    domains: [
      ...(publicGraphAvailable ? publicGraph.domains.map((domain) => ({
        ...domain,
        id: publicDomainId(domain.id),
        nameEs: `PÚBLICO · ${domain.nameEs}`,
        nameEn: `PUBLIC · ${domain.nameEn}`,
        descriptionEs: `Fuente: grafo público. ${domain.descriptionEs}`,
        descriptionEn: `Source: public graph. ${domain.descriptionEn}`,
      })) : []),
      ...federationGraph.domains.map((domain) => ({
        ...domain,
        id: federationDomainId(domain.id),
        nameEs: `FEDERACIÓN · ${domain.nameEs}`,
        nameEn: `FEDERATION · ${domain.nameEn}`,
        sortOrder: domainOffset + domain.sortOrder,
        descriptionEs: `Fuente: perfil federativo sintético (hipótesis provisional). ${domain.descriptionEs}`,
        descriptionEn: `Source: synthetic federation profile (provisional hypothesis). ${domain.descriptionEn}`,
      })),
    ],
    atoms: [
      ...(publicGraphAvailable ? publicGraph.atoms.map((atom) => ({
        ...atom,
        id: publicAtomId(atom.id),
        domainId: publicDomainId(atom.domainId),
        descriptionEs: `Grafo público · ${atom.descriptionEs}`,
        descriptionEn: `Public graph · ${atom.descriptionEn}`,
      })) : []),
      ...federationGraph.atoms.map((atom) => ({
        ...atom,
        id: federationAtomId(atom.id),
        domainId: federationDomainId(atom.domainId),
        isProvisional: true,
        descriptionEs: `Hipótesis sintética · ${atom.descriptionEs}`,
        descriptionEn: `Synthetic hypothesis · ${atom.descriptionEn}`,
      })),
    ],
    edges: [
      ...(publicGraphAvailable ? publicGraph.edges.map((edge) => ({
        ...edge,
        id: `public:${edge.id}`,
        sourceAtomIds: edge.sourceAtomIds.map(publicAtomId),
        targetAtomIds: edge.targetAtomIds.map(publicAtomId),
        evidenceStatus: `Grafo público · ${edge.evidenceStatus}`,
      })) : []),
      ...federationGraph.edges.map((edge) => ({
        ...edge,
        id: `federation:${edge.id}`,
        sourceAtomIds: edge.sourceAtomIds.map(federationAtomId),
        targetAtomIds: edge.targetAtomIds.map(federationAtomId),
        evidenceStatus: `Hipótesis sintética · ${edge.evidenceStatus}`,
      })),
    ],
  }
}

export function HcuExperience({ graph, federationGraph, loggedIn, locale, simulationAtoms, publicGraphAvailable = true, activity, communityReport }: { graph: HcuGraphInput; federationGraph: HcuGraphInput; loggedIn: boolean; locale: Locale; publicGraphAvailable?: boolean; activity?: HcuActivityInput; communityReport?: CommunitySectorReport | null; simulationAtoms?: Array<Pick<HcuGraphData["atoms"][number], "id" | "nameEs" | "nameEn" | "isQuarantined" | "riskY" | "isProvisional">> }) {
  const english = locale === "en"
  const unifiedGraph = useMemo(() => mergeHcuGraphs(graph, federationGraph, publicGraphAvailable), [graph, federationGraph, publicGraphAvailable])
  const [simulationProfile, setSimulationProfile] = useState<ModelProfile>("federations-v1")
  const [shockAtomId, setShockAtomId] = useState(() => federationGraph.atoms.find((atom) => !atom.isQuarantined)?.id ?? federationGraph.atoms[0]?.id ?? graph.atoms[0]?.id ?? "")
  const [selectionNotice, setSelectionNotice] = useState("")
  const publicSimulationAtoms = simulationAtoms ?? graph.atoms
  const highRiskAtoms = unifiedGraph.atoms.filter((atom) => atom.riskY >= 65).length
  const quarantinedAtoms = unifiedGraph.atoms.filter((atom) => atom.isQuarantined).length
  const sourcedEdges = unifiedGraph.edges.filter((edge) => Boolean(edge.sourceUrl && /^https?:\/\//i.test(edge.sourceUrl))).length
  const sourceCoverage = unifiedGraph.edges.length ? Math.round((sourcedEdges / unifiedGraph.edges.length) * 100) : null

  function changeSimulationProfile(profile: ModelProfile) {
    setSimulationProfile(profile)
    const targetAtoms = profile === "federations-v1" ? federationGraph.atoms : publicSimulationAtoms
    setShockAtomId(targetAtoms.find((atom) => !atom.isQuarantined)?.id ?? targetAtoms[0]?.id ?? "")
  }

  function useAtomInScenario(atomId: string, profile: ModelProfile) {
    setSimulationProfile(profile)
    setShockAtomId(atomId)
    const targetAtoms = profile === "federations-v1" ? federationGraph.atoms : graph.atoms
    const atom = targetAtoms.find((item) => item.id === atomId)
    setSelectionNotice(atom ? `${english ? "Scenario input selected" : "Entrada del escenario seleccionada"}: ${english ? atom.nameEn : atom.nameEs}` : "")
    document.getElementById("simulador")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    })
  }

  return <>
    <p className="sr-only" aria-live="polite">{selectionNotice}</p>
    <section className="hcu-telemetry-section" aria-label={english ? "HCU observatory telemetry" : "Telemetría del observatorio HCU"}>
      <div className="container">
        <div className="hcu-telemetry-rail">
          <div className="hcu-telemetry-item">
            <span>{english ? "DOMAINS" : "DOMINIOS"}</span>
            <strong>{String(unifiedGraph.domains.length).padStart(2, "0")}</strong>
            <small>{english ? "declared constellations" : "constelaciones declaradas"}</small>
          </div>
          <div className="hcu-telemetry-item">
            <span>{english ? "ATOMS" : "ÁTOMOS"}</span>
            <strong>{String(unifiedGraph.atoms.length).padStart(2, "0")}</strong>
            <small>{english ? "model inputs" : "entradas del modelo"}</small>
          </div>
          <div className="hcu-telemetry-item">
            <span>{english ? "RELATIONS" : "RELACIONES"}</span>
            <strong>{String(unifiedGraph.edges.length).padStart(2, "0")}</strong>
            <small>{english ? "hyperedge records" : "registros de hiperarista"}</small>
          </div>
          <div className="hcu-telemetry-item">
            <span>{english ? "SOURCE COVERAGE" : "COBERTURA DE FUENTE"}</span>
            <strong>{sourceCoverage === null ? "—" : sourceCoverage + "%"}</strong>
            <small>{english ? "provenance pointer, not validation" : "referencia de procedencia, no validación"}</small>
          </div>
          <div className="hcu-telemetry-domains">
            <span>{english ? "SIGNAL FLAGS" : "SEÑALES DECLARADAS"}</span>
            <div className="hcu-telemetry-chips">
              <span className="hcu-telemetry-chip is-risk"><i /> {highRiskAtoms} {english ? "high risk" : "riesgo alto"}</span>
              <span className="hcu-telemetry-chip is-quarantine"><i /> {quarantinedAtoms} {english ? "quarantined" : "en cuarentena"}</span>
              {unifiedGraph.domains.map((domain, index) => (
                <span
                  key={domain.id}
                  className="hcu-telemetry-chip"
                  style={{ "--dot": HCU_CHIP_COLORS[index % HCU_CHIP_COLORS.length] } as CSSProperties}
                >
                  <i /> {english ? domain.nameEn : domain.nameEs}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
    <section className="section hcu-map-section" id="campo-hcu" aria-labelledby="hcu-map-heading">
      <div className="container">
        <div className="section-heading-row"><div><p className="eyebrow">{english ? "UNIFIED HCU GRAPH · 3D FIELD" : "GRAFO HCU UNIFICADO · CAMPO 3D"}</p><h2 id="hcu-map-heading">{english ? "Two source profiles. One spatial view." : "Dos perfiles de origen. Una sola vista espacial."}</h2></div><p>{english ? "The public graph and the synthetic federation profile share one 3D field. Source namespaces, provisional status and evidence gaps remain explicit; no value is presented as independently measured." : "El grafo público y el perfil federativo sintético comparten un único campo 3D. Se mantienen explícitos la procedencia, el carácter provisional y los vacíos de evidencia; ningún valor se presenta como medición independiente."}</p></div>
        <HcuGraph graph={unifiedGraph} locale={locale} activity={activity} loggedIn={loggedIn} onUseAtom={(atomId) => atomId.startsWith("federation:") ? useAtomInScenario(atomId.slice("federation:".length), "federations-v1") : useAtomInScenario(atomId.slice("public:".length), "public-graph-v1")} />
        <p className="hcu-integrity-link">
          {publicGraphAvailable
            ? (english ? "Current public graph digest:" : "Huella del grafo público actual:")
            : (english ? "Declared federation snapshot digest:" : "Huella del snapshot federativo declarado:")}{" "}
          <a href={publicGraphAvailable ? "/api/v1/hcu/graph" : "/api/v1/hcu/graph?profile=federations-v1"} target="_blank" rel="noopener noreferrer">{english ? "Open snapshot and SHA3-512 metadata" : "Consultar snapshot y metadatos SHA3-512"} <ArrowUpRight aria-hidden="true" /></a>
        </p>
      </div>
    </section>
    <div id="federaciones">
      <HcuFederationModel graph={federationGraph} locale={locale} selectedProfile={simulationProfile} onUseAtom={(atomId) => useAtomInScenario(atomId, "federations-v1")} />
    </div>
    <div id="flujo">
      <HcuFlowView graph={federationGraph} locale={locale} />
    </div>
    {communityReport ? <HcuCommunitySector report={communityReport} locale={locale} /> : null}
    <section className="section hcu-simulation-section" id="simulador" aria-labelledby="hcu-simulation-heading">
      <div className="container">
        <div className="section-heading-row"><div><p className="eyebrow">{english ? "REPRODUCIBLE EXPLORATION" : "EXPLORACIÓN REPRODUCIBLE"}</p><h2 id="hcu-simulation-heading">{english ? "Test assumptions, not outcomes." : "Explora supuestos, no resultados."}</h2></div><p>{english ? "Each run stores its model version, seed, input digest, output digest, and annual percentile range in your private portal." : "Cada ejecución conserva versión del modelo, semilla, resumen de entrada, resumen de salida y rango anual en tu portal privado."}</p></div>
        <HcuSimulator key={simulationProfile} atoms={publicSimulationAtoms.map(({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }) => ({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }))} federationAtoms={federationGraph.atoms.map(({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }) => ({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }))} modelProfile={simulationProfile} onModelProfileChange={changeSimulationProfile} loggedIn={loggedIn} locale={locale} shockAtomId={shockAtomId} onShockAtomChange={setShockAtomId} />
      </div>
    </section>
  </>
}
