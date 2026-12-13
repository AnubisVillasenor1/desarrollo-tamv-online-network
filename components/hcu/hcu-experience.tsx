"use client"

import { useState, type CSSProperties } from "react"
import { ArrowUpRight } from "lucide-react"
import { HcuGraph, type HcuGraphData } from "@/components/hcu/hcu-graph"
import { HcuSimulator } from "@/components/hcu/hcu-simulator"
import { HcuFederationModel } from "@/components/hcu/hcu-federation-model"
import { HcuFlowView } from "@/components/hcu/hcu-flow-view"
import type { Locale } from "@/lib/i18n"

type ModelProfile = "federations-v1" | "public-graph-v1"

type HcuGraphInput = HcuGraphData

const HCU_CHIP_COLORS = ["#6fe0d3", "#86baff", "#edca79", "#e68eac", "#b5a0f0", "#8bd1a6", "#f0b18d"]

export function HcuExperience({ graph, federationGraph, loggedIn, locale, simulationAtoms }: { graph: HcuGraphInput; federationGraph: HcuGraphInput; loggedIn: boolean; locale: Locale; simulationAtoms?: Array<Pick<HcuGraphData["atoms"][number], "id" | "nameEs" | "nameEn" | "isQuarantined" | "riskY" | "isProvisional">> }) {
  const english = locale === "en"
  const [simulationProfile, setSimulationProfile] = useState<ModelProfile>("federations-v1")
  const [shockAtomId, setShockAtomId] = useState(() => federationGraph.atoms.find((atom) => !atom.isQuarantined)?.id ?? federationGraph.atoms[0]?.id ?? graph.atoms[0]?.id ?? "")
  const [selectionNotice, setSelectionNotice] = useState("")
  const publicSimulationAtoms = simulationAtoms ?? graph.atoms
  const highRiskAtoms = graph.atoms.filter((atom) => atom.riskY >= 65).length
  const quarantinedAtoms = graph.atoms.filter((atom) => atom.isQuarantined).length
  const sourcedEdges = graph.edges.filter((edge) => Boolean(edge.sourceUrl && /^https?:\/\//i.test(edge.sourceUrl))).length
  const sourceCoverage = graph.edges.length ? Math.round((sourcedEdges / graph.edges.length) * 100) : null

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
            <strong>{String(graph.domains.length).padStart(2, "0")}</strong>
            <small>{english ? "declared constellations" : "constelaciones declaradas"}</small>
          </div>
          <div className="hcu-telemetry-item">
            <span>{english ? "ATOMS" : "ÁTOMOS"}</span>
            <strong>{String(graph.atoms.length).padStart(2, "0")}</strong>
            <small>{english ? "model inputs" : "entradas del modelo"}</small>
          </div>
          <div className="hcu-telemetry-item">
            <span>{english ? "RELATIONS" : "RELACIONES"}</span>
            <strong>{String(graph.edges.length).padStart(2, "0")}</strong>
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
              {graph.domains.slice(0, 5).map((domain, index) => (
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
    <section className="section hcu-map-section" aria-labelledby="hcu-map-heading">
      <div className="container">
        <div className="section-heading-row"><div><p className="eyebrow">{english ? "PUBLIC HYPERGRAPH" : "HIPERGRAFO PÚBLICO"}</p><h2 id="hcu-map-heading">{english ? "Visible inputs. Explicit gaps." : "Entradas visibles. Vacíos explícitos."}</h2></div><p>{english ? "Values are declared by the project, with provisional or quarantined status shown on each node. They are not independently measured." : "Los valores se declaran en el proyecto; cada nodo indica si es provisional o está en cuarentena. No son mediciones independientes."}</p></div>
        <HcuGraph graph={graph} locale={locale} onUseAtom={(atomId) => useAtomInScenario(atomId, "public-graph-v1")} />
        <p className="hcu-integrity-link">{english ? "Current public graph digest:" : "Huella del grafo público actual:"} <a href="/api/v1/hcu/graph" target="_blank" rel="noopener noreferrer">{english ? "Open snapshot and SHA3-512 metadata" : "Consultar snapshot y metadatos SHA3-512"} <ArrowUpRight aria-hidden="true" /></a></p>
      </div>
    </section>
    <div className="container"><HcuFederationModel graph={federationGraph} locale={locale} selectedProfile={simulationProfile} onUseAtom={(atomId) => useAtomInScenario(atomId, "federations-v1")} /></div>
    <div className="container"><HcuFlowView graph={federationGraph} locale={locale} /></div>
    <section className="section hcu-simulation-section" id="simulador" aria-labelledby="hcu-simulation-heading">
      <div className="container">
        <div className="section-heading-row"><div><p className="eyebrow">{english ? "REPRODUCIBLE EXPLORATION" : "EXPLORACIÓN REPRODUCIBLE"}</p><h2 id="hcu-simulation-heading">{english ? "Test assumptions, not outcomes." : "Explora supuestos, no resultados."}</h2></div><p>{english ? "Each run stores its model version, seed, input digest, output digest, and annual percentile range in your private portal." : "Cada ejecución conserva versión del modelo, semilla, resumen de entrada, resumen de salida y rango anual en tu portal privado."}</p></div>
        <HcuSimulator key={simulationProfile} atoms={publicSimulationAtoms.map(({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }) => ({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }))} federationAtoms={federationGraph.atoms.map(({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }) => ({ id, nameEs, nameEn, isQuarantined, riskY, isProvisional }))} modelProfile={simulationProfile} onModelProfileChange={changeSimulationProfile} loggedIn={loggedIn} locale={locale} shockAtomId={shockAtomId} onShockAtomChange={setShockAtomId} />
      </div>
    </section>
  </>
}
