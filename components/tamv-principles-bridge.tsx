import { ArrowUpRight } from "lucide-react"
import type { Locale } from "@/lib/i18n"

const PRINCIPLES = [
  {
    id: "evidence",
    principleEs: "Evidencia antes que afirmación",
    principleEn: "Evidence before assertion",
    whyEs: "Una idea no se vuelve verdadera por tener un DOI, una firma o una interfaz convincente. La evidencia debe poder inspeccionarse y cada límite debe permanecer visible.",
    whyEn: "An idea does not become true because it has a DOI, a signature, or a convincing interface. Evidence must be inspectable, and every limit must remain visible.",
    implementationEs: "MSR V2.0 separa canonicalización, huella criptográfica, recibos y checkpoints firmados, y pruebas de inclusión Merkle. El verificador comprueba integridad y consistencia; no convierte una afirmación en verdad científica.",
    implementationEn: "MSR V2.0 separates canonicalization, cryptographic digests, signed receipts and checkpoints, and Merkle inclusion proofs. The verifier checks integrity and consistency; it does not turn a claim into scientific truth.",
    limitEs: "El núcleo está implementado y probado. Persistencia transaccional, testigos reales, anclaje externo, consenso distribuido y verificación de firmas de testigos aún no están implementados en este módulo.",
    limitEn: "The core is implemented and tested. Transactional persistence, real witnesses, external anchoring, distributed consensus, and witness-signature verification are not implemented in this module yet.",
  },
  {
    id: "autonomy",
    principleEs: "La tecnología fortalece la autonomía territorial",
    principleEn: "Technology strengthens territorial autonomy",
    whyEs: "La memoria y las preguntas de una comunidad no deberían convertirse en materia prima opaca. La arquitectura debe explicar qué procesa, dónde y con qué límites.",
    whyEn: "A community's memory and questions should not become opaque raw material. The architecture should explain what it processes, where, and within what limits.",
    implementationEs: "La búsqueda pública de Isabella consulta un corpus versionado de TAMV mediante recuperación léxica determinista. Devuelve fragmentos con su fuente y declara vacíos: no invoca un modelo generativo ni envía la consulta a un proveedor externo de IA.",
    implementationEn: "Isabella's public search queries a versioned TAMV corpus through deterministic lexical retrieval. It returns excerpts with their sources and declares gaps: it does not invoke a generative model or send the query to an external AI provider.",
    limitEs: "La consulta sí llega al endpoint del sitio TAMV; no permanece en el dispositivo. Esto no demuestra autonomía comunitaria sobre todos los datos ni que Isabella funcione sin servidores.",
    limitEn: "The query does reach TAMV's site endpoint; it does not stay on the device. This does not prove community control over all data or that Isabella runs without servers.",
  },
  {
    id: "human-authority",
    principleEs: "La capacidad técnica no sustituye el criterio humano",
    principleEn: "Technical capability does not replace human judgment",
    whyEs: "Automatizar una comprobación no equivale a delegar autoridad ética o editorial. Un sistema debe mostrar qué comprobó y qué decisión sigue correspondiendo a las personas.",
    whyEn: "Automating a check is not the same as delegating ethical or editorial authority. A system should show what it checked and which decisions still belong to people.",
    implementationEs: "Las rutas protegidas de la aplicación validan identidad y autorización en el servidor para operaciones concretas. La interfaz distingue revisión técnica de decisión humana, en vez de presentar una salida automática como aprobación institucional.",
    implementationEn: "Protected application routes validate identity and authorization on the server for specific operations. The interface distinguishes technical review from human decision instead of presenting an automated result as institutional approval.",
    limitEs: "Esto no constituye una auditoría independiente ni demuestra que cada módulo o decisión futura ya tenga supervisión humana equivalente.",
    limitEn: "This is not an independent audit and does not show that every module or future decision already has equivalent human oversight.",
  },
  {
    id: "open-science",
    principleEs: "El conocimiento conserva su procedencia",
    principleEn: "Knowledge keeps its provenance",
    whyEs: "Una fuente, una versión y una licencia ayudan a reconstruir de dónde viene una idea y bajo qué condiciones puede reutilizarse.",
    whyEn: "A source, version, and license help readers reconstruct where an idea came from and under what conditions it can be reused.",
    implementationEs: "Las fichas de investigación y los registros documentales enlazan fuentes, identificadores y referencias; la documentación del proyecto distingue material propio, registros declarados y evidencia externa.",
    implementationEn: "Research pages and documentary records link sources, identifiers, and references; project documentation distinguishes its own material, declared records, and external evidence.",
    limitEs: "Un enlace o DOI facilita consulta y citación, pero no prueba por sí solo revisión por pares, exactitud del contenido, licencia vigente ni validación externa.",
    limitEn: "A link or DOI supports discovery and citation, but does not by itself prove peer review, content accuracy, current licensing, or external validation.",
  },
  {
    id: "cooperation",
    principleEs: "La colaboración debe ser revisable y segura",
    principleEn: "Collaboration should be reviewable and safe",
    whyEs: "Participar requiere rutas comprensibles para proponer, construir y revisar, sin confundir una contribución con una admisión, empleo o certificación.",
    whyEn: "Participation needs clear paths to propose, build, and review—without confusing a contribution with membership, employment, or certification.",
    implementationEs: "El portal ofrece rutas separadas para investigación, desarrollo, territorio y comunidad. Las contribuciones técnicas tienen estados y operaciones de revisión en la API de colaboración.",
    implementationEn: "The portal offers distinct paths for research, development, territory, and community. Technical contributions have states and review operations in the collaboration API.",
    limitEs: "Una ruta publicada no garantiza aceptación ni equivale a un proceso institucional completo; deben consultarse los requisitos y permisos de cada iniciativa.",
    limitEn: "A published path does not guarantee acceptance or amount to a complete institutional process; each initiative's requirements and permissions still apply.",
  },
] as const

const MERMAID_EXAMPLE = `flowchart LR
  A[Pregunta o afirmación] --> B[Fuente y versión]
  B --> C[Registro de evidencia]
  C --> D[Verificación técnica]
  D --> E[Interpretación humana]
  D --> F[Límites y vacíos visibles]
  E --> G[Decisión responsable]
  F --> G`

export function TamvPrinciplesBridge({ locale = "es" }: { locale?: Locale }) {
  const english = locale === "en"
  const copy = (es: string, en: string) => english ? en : es

  return (
    <section className="tamv-principles" aria-labelledby="tamv-principles-title" lang={locale}>
      <div className="container">
        <header className="tamv-principles__intro">
          <p className="tamv-principles__eyebrow">{copy("DE LA CONVICCIÓN A LA IMPLEMENTACIÓN", "FROM BELIEF TO IMPLEMENTATION")}</p>
          <h2 id="tamv-principles-title">{copy("Por qué TAMV está construido así.", "Why TAMV is built this way.")}</h2>
          <p>{copy("La complejidad cobra sentido cuando conectamos el principio con una decisión técnica, una evidencia y sus límites. Estos ejemplos amplían el puente narrativo a partir del Manifiesto Oficial v1.0.", "Complexity becomes easier to understand when a principle is connected to a technical choice, evidence, and its limits. These examples extend the narrative bridge from the Official Manifesto v1.0.")}</p>
          <a className="tamv-principles__manifesto-link" href="/documentos/manifiesto-oficial-tamv-online-network-v1.0-diciembre-2026.pdf" target="_blank" rel="noopener noreferrer">
            {copy("Leer el Manifiesto Oficial · PDF · v1.0", "Read the Official Manifesto · PDF · v1.0")} <ArrowUpRight aria-hidden="true" />
          </a>
        </header>

        <figure className="tamv-principles__map" aria-labelledby="tamv-principles-map-title">
          <figcaption id="tamv-principles-map-title">
            <span className="tamv-principles__eyebrow">{copy("MAPA DE LECTURA", "READING MAP")}</span>
            <strong>{copy("De una convicción a una decisión que se puede examinar", "From a conviction to a decision people can inspect")}</strong>
          </figcaption>
          <ol className="tamv-principles__map-flow">
            <li><span>{copy("Origen", "Origin")}</span><strong>{copy("Principio", "Principle")}</strong><small>{copy("¿Qué valor guía?", "Which value guides us?")}</small></li>
            <li><span>{copy("Diseño", "Design")}</span><strong>{copy("Decisión técnica", "Technical choice")}</strong><small>{copy("¿Qué cambia en el sistema?", "What changes in the system?")}</small></li>
            <li><span>{copy("Inspección", "Inspection")}</span><strong>{copy("Evidencia", "Evidence")}</strong><small>{copy("¿Qué puede comprobarse?", "What can be checked?")}</small></li>
            <li><span>{copy("Honestidad", "Honesty")}</span><strong>{copy("Límite explícito", "Explicit limit")}</strong><small>{copy("¿Qué no demuestra?", "What does it not prove?")}</small></li>
          </ol>
          <details className="tamv-principles__mermaid">
            <summary>{copy("Ver esquema Mermaid", "View Mermaid diagram source")}</summary>
            <pre><code>{MERMAID_EXAMPLE}</code></pre>
          </details>
        </figure>

        <div className="tamv-principles__table-wrap" role="region" aria-label={copy("Principios vinculados con su implementación", "Principles mapped to implementation")} tabIndex={0}>
          <table className="tamv-principles__table">
            <thead>
              <tr>
                <th scope="col">{copy("Creemos", "We believe")}</th>
                <th scope="col">{copy("Por qué importa", "Why it matters")}</th>
                <th scope="col">{copy("Qué hacemos", "What we build")}</th>
                <th scope="col">{copy("Qué no demuestra", "What this does not prove")}</th>
              </tr>
            </thead>
            <tbody>
              {PRINCIPLES.map((item) => (
                <tr key={item.id}>
                  <th scope="row"><span className="tamv-principles__marker" aria-hidden="true" />{english ? item.principleEn : item.principleEs}</th>
                  <td>{english ? item.whyEn : item.whyEs}</td>
                  <td>{english ? item.implementationEn : item.implementationEs}</td>
                  <td>{english ? item.limitEn : item.limitEs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="tamv-principles__footer">
          <p>{copy("En síntesis: un principio cobra valor cuando cambia una decisión técnica y esa decisión puede inspeccionarse.", "In short: a principle matters when it changes a technical decision—and that decision can be inspected.")}</p>
          <div>
            <a href={english ? "/isabella?lang=en" : "/isabella"}>{copy("Conoce los límites documentados de Isabella", "Explore Isabella's documented limits")} <ArrowUpRight aria-hidden="true" /></a>
            <a href={english ? "/desarrolladores?lang=en" : "/desarrolladores"}>{copy("Explora la documentación técnica", "Explore technical documentation")} <ArrowUpRight aria-hidden="true" /></a>
          </div>
        </footer>
      </div>
    </section>
  )
}
