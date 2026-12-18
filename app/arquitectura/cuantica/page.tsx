import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { localizedPath, resolveLocale } from "@/lib/i18n"
import {
  ACCEPTANCE_GATES,
  CRYPTO_INVENTORY,
  CRYPTO_INVENTORY_SCAN,
  CRYPTO_RULES,
  DEFENSE_PIPELINE,
  EVIDENCE_RULES,
  JURISDICTION_UPDATES,
  LIMITS,
  MODULE_DECISIONS,
  P0_BLOCKERS,
  PQC_ROUTE,
  QUANTUM_ASSESSMENT,
  QUANTUM_TECH,
  REFERENCES,
  TARGET_ARCHITECTURE,
  VERIFICATION_LEVELS,
  summarizeCryptoInventory,
  type Bilingual,
  type ModuleStatus,
} from "@/lib/architecture/quantum-readiness"
import "./page.css"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "Functional architecture and post-quantum migration",
        description: "A public, static reading of the supplied TAMV architecture: verification levels, module consolidation, PQC migration, and the boundary between simulation and production.",
      }
    : {
        title: "Arquitectura funcional y migración post-cuántica",
        description: "Lectura pública y estática de la arquitectura TAMV entregada: niveles de verificación, consolidación de módulos, migración PQC y el límite entre simulación y producción.",
      }
}

const moduleStatusLabels: Record<ModuleStatus, Bilingual> = {
  mvp: { es: "MVP", en: "MVP" },
  sandbox: { es: "Sandbox", en: "Sandbox" },
  defer: { es: "Posponer", en: "Defer" },
  exclude: { es: "Excluir del MVP", en: "Exclude from MVP" },
}

export default async function QuantumArchitecturePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const t = (value: Bilingual) => (english ? value.en : value.es)
  const heading = (id: string, number: string, label: string, title: string, note: string) => (
    <div className="quantum-section-heading">
      <div>
        <p className="eyebrow">{number} / {label}</p>
        <h2 id={`${id}-title`}>{title}</h2>
      </div>
      <p>{note}</p>
    </div>
  )

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number="07.1"
        eyebrow={english ? "ARCHITECTURE · POST-QUANTUM READINESS" : "ARQUITECTURA · PREPARACIÓN POST-CUÁNTICA"}
        title={english ? "Consolidate the core." : "Consolidar el núcleo."}
        accent={english ? "Separate PQC from quantum hype." : "Separar la PQC del ruido cuántico."}
        description={t(QUANTUM_ASSESSMENT.scope)}
        locale={locale}
        actions={<LanguageSwitch pathname="/arquitectura/cuantica" locale={locale} />}
      />

      <section className="section quantum-status-section" aria-labelledby="quantum-status-title">
        <div className="container">
          <div className="quantum-status-card">
            <ShieldCheck aria-hidden="true" />
            <div>
              <p className="eyebrow" id="quantum-status-title">{QUANTUM_ASSESSMENT.id} · {english ? "VERSION" : "VERSIÓN"} {QUANTUM_ASSESSMENT.version} · {QUANTUM_ASSESSMENT.reviewDate}</p>
              <h2>{english ? "Public draft, not a code audit" : "Borrador público, no auditoría de código"}</h2>
              <p>{t(QUANTUM_ASSESSMENT.statusNote)}</p>
            </div>
            <Link className="button button-outline-dark" href={localizedPath("/arquitectura", locale)}>
              <ArrowLeft aria-hidden="true" /> {english ? "Architecture register" : "Registro de arquitectura"}
            </Link>
          </div>
          <div className="quantum-distinction" aria-label={english ? "Four states that do not imply each other" : "Cuatro estados que no se implican"}>
            {(english ? ["SPECIFIED", "IMPLEMENTED", "TESTED", "PRODUCTION"] : ["ESPECIFICADO", "IMPLEMENTADO", "PROBADO", "PRODUCCIÓN"]).map((term) => <span key={term}>{term}</span>)}
          </div>
          <p className="quantum-distinction-note">
            {english
              ? "A specification is not an implementation, an implementation is not a test, and a test is not production. Post-quantum cryptography is classical software, not a quantum computer."
              : "Una especificación no es una implementación, una implementación no es una prueba y una prueba no es producción. La criptografía post-cuántica es software clásico, no una computadora cuántica."}
          </p>
        </div>
      </section>

      <section className="section quantum-body-section">
        <div className="container quantum-layout">
          <nav className="quantum-index" aria-label={english ? "Report index" : "Índice del informe"}>
            <p className="eyebrow">{english ? "ONE REPORT" : "UN INFORME"}</p>
            {[
              ["niveles", english ? "Verification levels" : "Niveles de verificación"],
              ["destino", english ? "Target architecture" : "Arquitectura objetivo"],
              ["modulos", english ? "Module decisions" : "Decisiones por módulo"],
              ["identidad", english ? "Identity and signatures" : "Identidad y firmas"],
              ["pqc", english ? "PQC route" : "Ruta PQC"],
              ["inventario", english ? "Crypto inventory" : "Inventario criptográfico"],
              ["cuantica", english ? "Quantum technology" : "Tecnología cuántica"],
              ["evidencia", english ? "Evidence and audit" : "Evidencia y auditoría"],
              ["defensa", english ? "Defensive response" : "Respuesta defensiva"],
              ["bloqueos", english ? "P0 blockers" : "Bloqueos P0"],
              ["hoja-de-ruta", english ? "Acceptance gates" : "Puertas de aceptación"],
              ["jurisdicciones", english ? "Jurisdiction updates" : "Actualizaciones jurisdiccionales"],
              ["referencias", english ? "References" : "Referencias"],
              ["limites", english ? "Limits" : "Límites"],
            ].map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}
          </nav>

          <div className="quantum-content">
            <section id="niveles" className="quantum-section" aria-labelledby="niveles-title">
              {heading("niveles", "01", english ? "VERIFICATION" : "VERIFICACIÓN", english ? "Five levels, five different evidences" : "Cinco niveles, cinco evidencias distintas", english ? "No percentage replaces a commit, a reproducible test, an environment, or an independent review." : "Ningún porcentaje sustituye un commit, una prueba reproducible, un entorno o una revisión independiente.")}
              <ol className="quantum-levels">
                {VERIFICATION_LEVELS.map((level, index) => (
                  <li key={level.id}>
                    <span className="quantum-level-number">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <h3>{t(level.title)}</h3>
                      <p><strong>{english ? "Minimum evidence:" : "Evidencia mínima:"}</strong> {t(level.evidence)}</p>
                      <p className="quantum-insufficient"><strong>{english ? "Not enough:" : "No basta:"}</strong> {t(level.insufficient)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section id="destino" className="quantum-section" aria-labelledby="destino-title">
              {heading("destino", "02", english ? "TARGET" : "OBJETIVO", english ? "A modular monolith, not seven distributed layers" : "Un monolito modular, no siete capas distribuidas", english ? "CROWN decides, Isabella proposes, SOAR executes approved playbooks, BookPI records, and TPVA verifies releases." : "CROWN decide, Isabella propone, SOAR ejecuta playbooks aprobados, BookPI registra y TPVA verifica releases.")}
              <div className="quantum-flow" role="list">
                {TARGET_ARCHITECTURE.map((item, index) => (
                  <article key={item.id} role="listitem">
                    <span className="quantum-flow-id">{String(index + 1).padStart(2, "0")} · {item.id}</span>
                    <h3>{t(item.name)}</h3>
                    <p>{t(item.role)}</p>
                    <p className="quantum-boundary">{t(item.boundary)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="modulos" className="quantum-section" aria-labelledby="modulos-title">
              {heading("modulos", "03", english ? "MODULES" : "MÓDULOS", english ? "What enters the MVP and what waits" : "Qué entra al MVP y qué espera", english ? "Separating services only makes sense when trust boundaries, load, ownership, or availability require it." : "Separar servicios solo se justifica cuando lo exigen límites de confianza, carga, propiedad o disponibilidad.")}
              <div className="quantum-table-wrap">
                <table className="quantum-table">
                  <caption className="sr-only">{english ? "Module disposition for the MVP" : "Disposición de módulos para el MVP"}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{english ? "Module" : "Módulo"}</th>
                      <th scope="col">{english ? "MVP decision" : "Decisión para el MVP"}</th>
                      <th scope="col">{english ? "Condition to expand" : "Condición para ampliar"}</th>
                      <th scope="col">{english ? "State" : "Estado"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MODULE_DECISIONS.map((item) => (
                      <tr key={item.module}>
                        <th scope="row">{item.module}</th>
                        <td>{t(item.decision)}</td>
                        <td>{t(item.condition)}</td>
                        <td><span className={`quantum-status-tag status-${item.status}`}>{t(moduleStatusLabels[item.status])}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="identidad" className="quantum-section" aria-labelledby="identidad-title">
              {heading("identidad", "04", english ? "IDENTITY" : "IDENTIDAD", english ? "Names do not create cryptographic properties" : "Los nombres no crean propiedades criptográficas", english ? "Authentication, authorization, and artifact signing are different functions. A hash of a public key is not a person." : "Autenticación, autorización y firma de artefactos son funciones distintas. Un hash de una clave pública no es una persona.")}
              <div className="quantum-rules">
                {CRYPTO_RULES.map((rule) => (
                  <article key={t(rule.claim)}>
                    <h3>{t(rule.claim)}</h3>
                    <p>{t(rule.correction)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="pqc" className="quantum-section" aria-labelledby="pqc-title">
              {heading("pqc", "05", english ? "PQC" : "PQC", english ? "ML-KEM, ML-DSA and SLH-DSA run on classical hardware" : "ML-KEM, ML-DSA y SLH-DSA se ejecutan en hardware clásico", english ? "FIPS 203, 204 and 205 are published standards. NIST IR 8547 is final since 27 October 2026; migration is an inventory and retirement plan, not a rewrite." : "FIPS 203, 204 y 205 son estándares publicados. NIST IR 8547 es final desde el 27 de octubre de 2026; la migración es un plan de inventario y retiro, no una reescritura.")}
              <div className="quantum-pqc">
                {PQC_ROUTE.map((item) => (
                  <article key={item.name}>
                    <h3>{item.name}</h3>
                    <p>{t(item.use)}</p>
                    <p className="quantum-boundary">{t(item.boundary)}</p>
                  </article>
                ))}
              </div>
              <p className="quantum-standards">{t(QUANTUM_ASSESSMENT.standards)}</p>
              <p className="quantum-note">
                {english
                  ? "Use the normative names ML-KEM, ML-DSA, and SLH-DSA. “Kyber”, “Dilithium”, and “SPHINCS+” are the original design names, not the final FIPS 203–205 labels."
                  : "Usar los nombres normativos ML-KEM, ML-DSA y SLH-DSA. «Kyber», «Dilithium» y «SPHINCS+» son los nombres de los diseños de origen, no las etiquetas finales de FIPS 203–205."}
              </p>
            </section>

            <section id="inventario" className="quantum-section" aria-labelledby="inventario-title">
              {heading("inventario", "05.1", english ? "INVENTORY" : "INVENTARIO", english ? "Primitives actually used in this repo" : "Primitivas realmente usadas en este repo", english ? `Static scan ${CRYPTO_INVENTORY_SCAN.date}. ${CRYPTO_INVENTORY_SCAN.scope.en}` : `Escaneo estático ${CRYPTO_INVENTORY_SCAN.date}. ${CRYPTO_INVENTORY_SCAN.scope.es}`)}
              {(() => {
                const summary = summarizeCryptoInventory()
                return (
                  <p className="quantum-note">
                    {english
                      ? `Computed from the inventory below, not fixed text: ${summary["shor-broken-if-crqc"]} Shor-exposed if a CRQC existed, ${summary["grover-reduced"]} Grover-reduced symmetric/hash, ${summary["declared-unsupported"]} declared-unsupported PQC, ${summary["not-detected"]} not detected, ${summary["not-measured"]} not measured. No PQC is implemented in the main app today; the MSR verifier rejects ML-DSA/SLH-DSA (fail-closed).`
                      : `Calculado desde el inventario siguiente, no texto fijo: ${summary["shor-broken-if-crqc"]} expuestas a Shor si existiera una CRQC, ${summary["grover-reduced"]} simétricas/hash reducidas por Grover, ${summary["declared-unsupported"]} PQC declaradas no soportadas, ${summary["not-detected"]} no detectadas, ${summary["not-measured"]} no medidas. Hoy no hay PQC implementada en la app principal; el verificador MSR rechaza ML-DSA/SLH-DSA (fail-closed).`}
                  </p>
                )
              })()}
              <div className="quantum-table-wrap">
                <table className="quantum-table">
                  <caption className="sr-only">{english ? "Cryptographic inventory of this repository" : "Inventario criptográfico de este repositorio"}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{english ? "Primitive" : "Primitiva"}</th>
                      <th scope="col">{english ? "Use and evidence" : "Uso y evidencia"}</th>
                      <th scope="col">{english ? "Exposure / state" : "Exposición / estado"}</th>
                      <th scope="col">{english ? "Migration target" : "Destino de migración"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CRYPTO_INVENTORY.map((entry) => (
                      <tr key={entry.id}>
                        <th scope="row">{entry.primitive}</th>
                        <td>{t(entry.use)}{entry.evidencePaths.length > 0 ? <><br /><code>{entry.evidencePaths.join(" · ")}</code></> : null}</td>
                        <td>{entry.exposure} · {entry.status}</td>
                        <td>{t(entry.migrationTarget)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="quantum-note">
                {english
                  ? "Planning heuristics, declared as such: Grover bounds preimage search at roughly half the classical bits (SHA-256 ≈ 128, SHA-512 ≈ 256, AES-256 ≈ 128) under ideal assumptions; Mosca's inequality (data shelf life + migration years vs an assumed CRQC arrival) decides urgency. TAMV predicts no CRQC date, and a positive margin certifies nothing."
                  : "Heurísticas de planificación, declaradas como tales: Grover acota la búsqueda de preimagen a ~la mitad de los bits clásicos (SHA-256 ≈ 128, SHA-512 ≈ 256, AES-256 ≈ 128) bajo supuestos ideales; la desigualdad de Mosca (vida útil del dato + años de migración frente a un supuesto de llegada de CRQC) decide la urgencia. TAMV no predice ninguna fecha de CRQC y un margen positivo no certifica nada."}
              </p>
            </section>

            <section id="cuantica" className="quantum-section" aria-labelledby="cuantica-title">
              {heading("cuantica", "06", english ? "QUANTUM" : "CUÁNTICA", english ? "Research stays in the sandbox" : "La investigación se queda en el sandbox", english ? "QAOA and VQE are variational heuristics, not universal optimizers. QKD is not a general replacement for PQC." : "QAOA y VQE son heurísticas variacionales, no optimizadores universales. QKD no es un reemplazo general de PQC.")}
              <div className="quantum-tech">
                {QUANTUM_TECH.map((item) => (
                  <article key={item.tech}>
                    <h3>{item.tech}</h3>
                    <p className="quantum-maturity">{t(item.maturity)}</p>
                    <p>{t(item.recommendation)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="evidencia" className="quantum-section" aria-labelledby="evidencia-title">
              {heading("evidencia", "07", english ? "EVIDENCE" : "EVIDENCIA", english ? "A hash detects changes; it does not prove truth" : "Un hash detecta cambios; no prueba la verdad", english ? "Keep personal data out of append-only evidence and record the gaps as unknown, not fulfilled." : "Mantener los datos personales fuera de la evidencia append-only y registrar los huecos como desconocidos, no como cumplidos.")}
              <div className="quantum-evidence">
                {EVIDENCE_RULES.map((rule) => (
                  <article key={t(rule.title)}>
                    <h3>{t(rule.title)}</h3>
                    <p>{t(rule.rule)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="defensa" className="quantum-section" aria-labelledby="defensa-title">
              {heading("defensa", "08", english ? "DEFENSE" : "DEFENSA", english ? "Replace counterattack with an authorized response API" : "Reemplazar el contraataque por una API de respuesta autorizada", english ? "No exploitation, no propagation, no “x100 amplifier”, and no counterattack against third-party infrastructure." : "Sin explotación, sin propagación, sin «amplificador x100» y sin contraataque a infraestructura ajena.")}
              <ol className="quantum-pipeline">
                {DEFENSE_PIPELINE.map((step, index) => <li key={t(step)}><span>{String(index + 1).padStart(2, "0")}</span>{t(step)}</li>)}
              </ol>
              <p className="quantum-note">
                {english
                  ? "High-impact actions require real human approval and, where applicable, two independent people. Every execution carries an idempotency key, scope, reason, policy and version, expiry, result, and evidence link."
                  : "Las acciones de impacto alto requieren aprobación humana real y, cuando proceda, dos personas independientes. Cada ejecución lleva clave de idempotencia, alcance, motivo, política y versión, vencimiento, resultado y enlace a la evidencia."}
              </p>
            </section>

            <section id="bloqueos" className="quantum-section" aria-labelledby="bloqueos-title">
              {heading("bloqueos", "09", english ? "BLOCKERS" : "BLOQUEOS", english ? "Five P0 findings before integrating the bridge" : "Cinco hallazgos P0 antes de integrar el bridge", english ? "Static review of the supplied fragments. None of these is resolved by concatenating files." : "Revisión estática de los fragmentos entregados. Ninguno se resuelve uniendo archivos.")}
              <div className="quantum-blockers">
                {P0_BLOCKERS.map((item) => (
                  <article key={item.id}>
                    <div className="quantum-blocker-head"><span>{item.id}</span><span className="quantum-priority">{item.priority}</span></div>
                    <p><strong>{english ? "Finding:" : "Hallazgo:"}</strong> {t(item.finding)}</p>
                    <p><strong>{english ? "Effect:" : "Efecto:"}</strong> {t(item.effect)}</p>
                    <p><strong>{english ? "Required fix:" : "Corrección obligatoria:"}</strong> {t(item.fix)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="hoja-de-ruta" className="quantum-section" aria-labelledby="hoja-de-ruta-title">
              {heading("hoja-de-ruta", "10", english ? "ROADMAP" : "HOJA DE RUTA", english ? "Acceptance gates, not a readiness percentage" : "Puertas de aceptación, no un porcentaje de readiness", english ? "Do not declare production until the corresponding gates and an external audit are complete." : "No declarar producción hasta superar las puertas correspondientes y completar una auditoría externa.")}
              <ol className="quantum-gates">
                {ACCEPTANCE_GATES.map((gate) => (
                  <li key={t(gate.gate)}>
                    <h3>{t(gate.gate)}</h3>
                    <p><strong>{english ? "Deliverable:" : "Entregable:"}</strong> {t(gate.deliverable)}</p>
                    <p><strong>{english ? "Exit criterion:" : "Criterio de salida:"}</strong> {t(gate.exit)}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section id="jurisdicciones" className="quantum-section" aria-labelledby="jurisdicciones-title">
              {heading("jurisdicciones", "11", english ? "JURISDICTIONS" : "JURISDICCIONES", english ? "The regulatory table needs updating" : "La tabla regulatoria necesita actualización", english ? "No universal table can infer applicability from a country name alone." : "Ninguna tabla universal puede inferir aplicabilidad solo por el nombre del país.")}
              <div className="quantum-jurisdictions">
                {JURISDICTION_UPDATES.map((item) => (
                  <article key={t(item.jurisdiction)}>
                    <h3>{t(item.jurisdiction)}</h3>
                    <p>{t(item.update)}</p>
                    <p className="quantum-boundary">{t(item.effect)}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="referencias" className="quantum-section" aria-labelledby="referencias-title">
              {heading("referencias", "12", english ? "REFERENCES" : "REFERENCIAS", english ? "Sources inform the report; they do not certify it" : "Las fuentes informan el informe; no lo certifican", english ? "Included as supplied. DOI resolution, authorship, and peer-review status were not individually verified here." : "Incluidas tal como se entregaron. No se verificaron aquí resolución de DOI, autoría ni revisión por pares.")}
              <ol className="quantum-refs">
                {REFERENCES.map((reference) => (
                  <li key={reference.id}>
                    <span>{reference.id}</span>
                    <p>{reference.citation}</p>
                    <a href={`https://doi.org/${reference.doi}`} target="_blank" rel="noopener noreferrer">{reference.doi} <ArrowUpRight aria-hidden="true" /></a>
                  </li>
                ))}
              </ol>
            </section>

            <section id="limites" className="quantum-section" aria-labelledby="limites-title">
              {heading("limites", "13", english ? "LIMITS" : "LÍMITES", english ? "Claims this report does not make" : "Afirmaciones que este informe no hace", english ? "The boundary is part of the deliverable, not a disclaimer added at the end." : "El límite es parte del entregable, no una advertencia añadida al final.")}
              <ul className="quantum-limits">
                {LIMITS.map((limit) => <li key={t(limit)}>{t(limit)}</li>)}
              </ul>
            </section>
          </div>
        </div>
      </section>
    </TamvAppShell>
  )
}
