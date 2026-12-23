import type { Metadata } from "next"
import Link from "next/link"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { TamvSectionMedia } from "@/components/tamv-section-media"
import { PageIntro } from "@/components/shared/page-intro"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { VideoCapsule } from "@/components/visuals/video-capsule"
import { PlateFigure } from "@/components/visuals/plate-figure"
import { VisualGraph } from "@/components/visuals/graphs"
import { MindMap } from "@/components/visuals/mind-map"
import { TelemetryDeck } from "@/components/visuals/telemetry"
import { WebVitalsDeck } from "@/components/visuals/web-vitals-deck"
import { MermaidDiagram } from "@/components/visuals/mermaid-diagram"
import { KnowledgeConstellation } from "@/components/knowledge/knowledge-constellation"
import { LiveAtlasPanel } from "@/components/knowledge/live-atlas-panel"
import { SectionAudioGuide } from "@/components/shared/section-audio-guide"
import { getLiveAtlasSnapshot } from "@/lib/atlas/atlas-snapshot"
import { graphs, mindMaps, plates, videos } from "@/lib/visuals/catalog"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "Visual atlas",
        description:
          "Locally generated capsules, editorial plates, accessible data graphs, eight mind maps, Mermaid flow diagrams, narrated sections, and live observability.",
      }
    : {
        title: "Atlas visual",
        description:
          "Cápsulas generadas localmente, placas editoriales, gráficas accesibles, ocho mapas mentales, diagramas Mermaid, secciones narradas y observabilidad en vivo.",
      }
}

export default async function AtlasPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const es = locale === "es"
  const declaredGraphs = graphs.filter((graph) => !graph.kind.startsWith("telemetry-"))
  const liveAtlas = getLiveAtlasSnapshot()

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number="21"
        eyebrow={es ? "ATLAS VISUAL" : "VISUAL ATLAS"}
        title={es ? "Mirar el sistema" : "Seeing the system"}
        accent={es ? "antes de creerlo." : "before believing it."}
        description={
          es
            ? "Un índice visual del proyecto: movimiento, placas, grafos y mapas. Cada pieza declara si es una metáfora, un esquema o una medición real."
            : "A visual index of the project: motion, plates, graphs, and maps. Each piece declares whether it is a metaphor, a schematic, or a real measurement."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/atlas" locale={locale} />}
      />

      <section className="section atlas-section" id="observabilidad">
        <div className="container">
          <TelemetryDeck locale={locale} />
          <div style={{ marginTop: "1.5rem" }}>
            <WebVitalsDeck locale={locale} />
          </div>
        </div>
      </section>

      <section className="section atlas-section" id="capsulas">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "08 CÁPSULAS" : "08 CAPSULES"}</p>
            <h2>{es ? "Movimiento generado, no comprado" : "Generated motion, not purchased"}</h2>
            <p>
              {es
                ? "Cada cápsula se renderizó localmente con un codificador H.264 y una semilla fija. No hay metraje de archivo, música ni imágenes de terceros."
                : "Each capsule was rendered locally with an H.264 encoder and a fixed seed. There is no stock footage, music, or third-party imagery."}
            </p>
          </header>
          <div className="cinema-grid">
            {videos.map((video) => (
              <VideoCapsule key={video.id} video={video} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      <section className="section atlas-section" id="placas">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "20 PLACAS" : "20 PLATES"}</p>
            <h2>{es ? "Una placa por sección" : "One plate per section"}</h2>
            <p>
              {es
                ? "Composiciones SVG deterministas, sin fuentes incrustadas ni datos rasterizados. Cada placa corresponde a una sección del sitio."
                : "Deterministic SVG compositions, with no embedded fonts or raster data. Each plate corresponds to a section of the site."}
            </p>
          </header>
          <div className="plate-grid">
            {plates.map((plate) => (
              <PlateFigure key={plate.id} plate={plate} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      <section className="section atlas-section" id="grafos">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "12 GRAFOS" : "12 GRAPHS"}</p>
            <h2>{es ? "Estructura visible" : "Visible structure"}</h2>
            <p>
              {es
                ? "Diez grafos declarados y dos gráficas de telemetría en vivo. Los que no son medición lo dicen en la fuente y en la tabla de datos."
                : "Ten declared graphs and two live telemetry charts. Anything that is not a measurement says so in its source line and data table."}
            </p>
          </header>
          <SectionAudioGuide
            title={es ? "Gráficas del atlas visual" : "Visual atlas graphs"}
            description={es ? "Doce visualizaciones declaradas o medidas: responsabilidades, madurez, capacidades, investigación, propuestas, HCU, formación, membresías, telemetría, federación y procedencia. Cada gráfica distingue esquema de medición y declara su fuente." : "Twelve declared or measured visualizations: responsibilities, maturity, capabilities, research, proposals, HCU, learning, memberships, telemetry, federation, and provenance. Every graph distinguishes schematic from measurement and names its source."}
            locale={locale}
          />
          <div className="graph-grid graph-grid-atlas">
            {declaredGraphs.map((graph) => (
              <VisualGraph key={graph.id} spec={graph} locale={locale} />
            ))}
          </div>
          <p className="atlas-footnote">
            {es
              ? "Los grafos 09 y 10 viven en el panel de observabilidad de arriba: son mediciones de esta instancia, no ilustraciones."
              : "Graphs 09 and 10 live in the observability deck above: they are measurements from this instance, not illustrations."}
          </p>
        </div>
      </section>

      <section className="section atlas-section" id="atlas-vivo">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "ATLAS VIVO" : "LIVE ATLAS"}</p>
            <h2>{es ? "Clasificación y relaciones calculadas, no dibujadas" : "Classification and relations computed, not drawn"}</h2>
            <p>
              {es
                ? "Cada repositorio del catálogo público se clasifica con reglas deterministas, se relaciona con otros por etiquetas compartidas y se contrasta con la deuda canónica del archivo documental. No audita código ni certifica licencias."
                : "Every repository in the public catalogue is classified with deterministic rules, related to others by shared tags, and contrasted with the canonical debt of the documentary archive. It does not audit code or certify licences."}
            </p>
          </header>
          {liveAtlas.errors.length === 0 ? (
            <LiveAtlasPanel atlas={liveAtlas.atlas} locale={locale} />
          ) : (
            <p className="atlas-footnote">
              {es
                ? "El atlas vivo no superó su propia validación de coherencia y no se publica."
                : "The live atlas did not pass its own coherence check and is not published."}
            </p>
          )}
          <p className="atlas-footnote">
            {es
              ? "Datos abiertos: /api/public/atlas-live (clasificación, relaciones y deuda canónica en JSON, con ETag)."
              : "Open data: /api/public/atlas-live (classification, relations and canonical debt as JSON, with ETag)."}
          </p>
        </div>
      </section>

      <section className="section atlas-section" id="constelacion">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "CONSTELACIÓN 3D" : "3D CONSTELLATION"}</p>
            <h2>{es ? "El grafo público de conocimiento en tres dimensiones" : "The public knowledge graph in three dimensions"}</h2>
            <p>
              {es
                ? "Una lectura espacial del grafo JSON-LD público: cada nodo es un registro versionado y cada línea una relación explícita. Los cúmulos agrupan registros por tipo; la geometría es una ayuda de lectura, no una medición."
                : "A spatial reading of the public JSON-LD graph: every node is a versioned record and every line an explicit relation. Clusters group records by type; geometry is a reading aid, not a measurement."}
            </p>
          </header>
          <KnowledgeConstellation locale={locale} />
        </div>
      </section>

      <section className="section atlas-section" id="mermaid">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "FLUJO MERMAID" : "MERMAID FLOW"}</p>
            <h2>{es ? "De la pregunta a una decisión examinable" : "From question to an inspectable decision"}</h2>
            <p>{es ? "Un diagrama renderizado desde su definición Mermaid. El flujo conserva una ruta textual y un código fuente visible para lectura, exportación y verificación." : "A diagram rendered from its Mermaid definition. The flow includes a text alternative and visible source for reading, export, and verification."}</p>
          </header>
          <SectionAudioGuide
            title={es ? "Flujo Mermaid de evidencia y decisión" : "Mermaid evidence and decision flow"}
            description={es ? "La pregunta se vincula con una fuente versionada y un registro de evidencia. La verificación técnica conduce a interpretación humana y límites visibles antes de una decisión responsable." : "A question connects to a versioned source and evidence record. Technical verification leads to human interpretation and visible limits before a responsible decision."}
            locale={locale}
          />
          <MermaidDiagram locale={locale} />
        </div>
      </section>

      <section className="section atlas-section" id="mapas">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{es ? "08 MAPAS MENTALES" : "08 MIND MAPS"}</p>
            <h2>{es ? "Ocho formas de recorrer el método" : "Eight ways through the method"}</h2>
            <p>
              {es
                ? "Cada mapa resume un dominio y sus límites. La lista textual debajo de cada mapa es la versión accesible y completa."
                : "Each map summarises a domain and its limits. The text list under each map is the accessible, complete version."}
            </p>
          </header>
          <SectionAudioGuide
            title={es ? "Mapas mentales del atlas" : "Atlas mind maps"}
            description={es ? "Ocho mapas organizan investigación, arquitectura, gobernanza, HCU, ecosistema, formación, excelencia y comunidad. Cada rama tiene una explicación textual completa debajo de su representación visual." : "Eight maps organise research, architecture, governance, HCU, ecosystem, learning, excellence, and community. Each branch has a full text explanation below its visual representation."}
            locale={locale}
          />
          <div className="mindmap-grid">
            {mindMaps.map((mindMap) => (
              <MindMap key={mindMap.id} mindMap={mindMap} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      <section className="section atlas-section" id="atlas-cognitivo-hcu">
        <div className="container">
          <header className="atlas-head">
            <p className="eyebrow">{locale === "en" ? "COGNITIVE ATLAS · HCU" : "ATLAS COGNITIVO · HCU"}</p>
            <h2>{locale === "en" ? "Explore the system as a living hypergraph" : "Explora el sistema como un hipergrafo vivo"}</h2>
            <p>
              {locale === "en"
                ? "A navigable 3D model of cognitive domains, directed relationships, scenario assumptions, node impact, risk and declared evidence. The model explicitly distinguishes hypotheses from validated forecasts."
                : "Un modelo 3D navegable de dominios cognitivos, relaciones dirigidas, hipótesis de escenarios, impacto, riesgo y evidencia declarada. Distingue explícitamente las hipótesis de los pronósticos validados."}
            </p>
          </header>
          <div className="atlas-closing-inner">
            <p className="atlas-footnote">
              {locale === "en"
                ? "Browser-side exploration prototype. Scenario changes are not persisted and declared values are not independent evidence."
                : "Prototipo de exploración en el navegador. Los cambios de escenario no se persisten y los valores declarados no constituyen evidencia independiente."}
            </p>
            <Link className="atlas-cta" href={`/atlas-cognitivo?lang=${locale}`}>
              {locale === "en" ? "Open the cognitive hypergraph" : "Abrir el hipergrafo cognitivo"} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section atlas-section atlas-closing">
        <div className="container atlas-closing-inner">
          <div>
            <p className="eyebrow">{es ? "RECONOCIMIENTO" : "RECOGNITION"}</p>
            <h2>{es ? "Veinte insignias por hechos verificables" : "Twenty badges for verifiable facts"}</h2>
            <p>
              {es
                ? "El sistema de logros no premia visitas ni respuestas de modelo: cada insignia se calcula con registros de tu cuenta."
                : "The achievement system does not reward visits or model answers: each badge is computed from records in your account."}
            </p>
          </div>
          <Link className="atlas-cta" href={`/logros?lang=${locale}`}>
            {es ? "Ver logros e insignias" : "See achievements and badges"} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    <TamvSectionMedia area="atlas" locale={locale} />
      </TamvAppShell>
  )
}
