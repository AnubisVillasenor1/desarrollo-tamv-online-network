import type { Metadata } from "next"
import Link from "next/link"

import datasetJson from "@/data/ecosystem/atlas-soberano-2026-12-27.json"
import styles from "@/app/atlas-soberano/atlas-soberano.module.css"
import { AtlasSoberanoExplorer, type ExplorerFunction, type ExplorerProject, type ExplorerRepo } from "@/components/atlas-soberano/atlas-soberano-explorer"
import { GovernanceLab } from "@/components/atlas-soberano/governance-lab"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { summarizeAtlasDataset, validateAtlasDataset } from "@/lib/atlas-soberano/summary"
import type { TamvDataset } from "@/lib/atlas-soberano/types"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

const dataset = datasetJson as unknown as TamvDataset

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "Sovereign Atlas — unified TAMV ecosystem",
        description:
          "Unified snapshot of 27 ecosystem projects, 163 public repositories, seven federations and 66 declared functions, with a governance lab for MD-X4 contracts, BookPI chain and PII redaction.",
      }
    : {
        title: "Atlas Soberano — ecosistema TAMV unificado",
        description:
          "Snapshot unificado de 27 proyectos del ecosistema, 163 repositorios públicos, siete federaciones y 66 funciones declaradas, con laboratorio de gobernanza MD-X4, cadena BookPI y redacción de PII.",
      }
}

export default async function AtlasSoberanoPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const summary = summarizeAtlasDataset(dataset)
  const integrity = validateAtlasDataset(dataset)
  const { ecosistema, federaciones, funciones, entregasMeta: deliveryMeta } = dataset

  const projects: ExplorerProject[] = ecosistema.proyectos.map((p) => ({
    slug: p.slug,
    titulo: p.titulo,
    subtitulo: p.subtitulo,
    descripcion: p.descripcion,
    limites: p.limites,
    madurez: p.madurez,
    categoria: p.categoria,
    urlFuente: p.urlFuente,
  }))

  const repos: ExplorerRepo[] = dataset.repos.map((r) => ({
    owner: r.owner,
    name: r.name,
    fullName: r.fullName,
    url: r.url,
    description: r.description,
    language: r.language,
    stars: r.stars,
    epoch: r.epoch,
    license: r.license,
    updatedAt: r.updatedAt,
  }))

  const functions: ExplorerFunction[] = funciones.funciones.map((f) => ({
    area: f.area,
    funcion: f.funcion,
    estado: f.estado,
    evidencia: f.evidencia,
  }))

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number="23"
        eyebrow={english ? "SOVEREIGN ATLAS / UNIFIED SNAPSHOT" : "ATLAS SOBERANO / SNAPSHOT UNIFICADO"}
        title={english ? "The whole ecosystem" : "Todo el ecosistema"}
        accent={english ? "on one traceable page." : "en una sola traza."}
        description={
          english
            ? "One unified reading of the repositories, the 27 ecosystem projects, the seven federations and the declared functions. The rule stays visible everywhere: specified is not the same as implemented, tested or in production."
            : "Una lectura unificada de los repositorios, los 27 proyectos del ecosistema, las siete federaciones y las funciones declaradas. La regla se mantiene visible en todas partes: especificado no es igual a implementado, probado ni en producción."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/atlas-soberano" locale={locale} />}
      />

      <section className="section">
        <div className="container">
          <div className={styles.snapshot}>
            <figure className={styles.heroFigure}>
              <img
                src="/atlas-soberano/tamv-hero-obsidian.jpg"
                alt={
                  english
                    ? "Obsidian TAMV visual: sovereign territory motif from the original Atlas Soberano package"
                    : "Visual obsidiana de TAMV: motivo territorial soberano del paquete original Atlas Soberano"
                }
                width={1280}
                height={720}
              />
              <figcaption className={styles.heroCaption}>
                <span>
                  {english ? "Snapshot date" : "Corte del snapshot"}: <strong>{summary.corte}</strong>
                </span>
                <span>
                  {integrity.ok
                    ? english
                      ? "Structure validated (unique slugs, F1–F7 present)."
                      : "Estructura validada (slugs únicos, F1–F7 presentes)."
                    : english
                      ? "Structure issues detected."
                      : "Se detectaron problemas de estructura."}
                </span>
              </figcaption>
            </figure>

            <dl className={styles.figures}>
              <div className={styles.figure}>
                <dt className={styles.figureLabel}>{english ? "ecosystem projects" : "proyectos del ecosistema"}</dt>
                <dd className={styles.figureValue}>{summary.proyectos}</dd>
              </div>
              <div className={styles.figure}>
                <dt className={styles.figureLabel}>{english ? "public repositories snapshotted" : "repositorios públicos capturados"}</dt>
                <dd className={styles.figureValue}>{summary.repositorios}</dd>
              </div>
              <div className={styles.figure}>
                <dt className={styles.figureLabel}>{english ? "federations F1–F7" : "federaciones F1–F7"}</dt>
                <dd className={styles.figureValue}>{summary.federaciones}</dd>
              </div>
              <div className={styles.figure}>
                <dt className={styles.figureLabel}>{english ? "declared functions" : "funciones declaradas"}</dt>
                <dd className={styles.figureValue}>{summary.funciones}</dd>
              </div>
              <div className={`${styles.figure} ${styles.figureWide}`}>
                <dt className={styles.figureLabel}>
                  {english ? "maturity labels: core / active / alpha (source labels, not an audit)" : "etiquetas de madurez: núcleo / activo / alpha (del origen, no una auditoría)"}
                </dt>
                <dd className={styles.figureValue}>{summary.madurez.core ?? 0} / {summary.madurez.active ?? 0} / {summary.madurez.alpha ?? 0}</dd>
              </div>
            </dl>
          </div>

          <p className={styles.caveat} style={{ marginTop: 28 }}>
            {english
              ? "This page unifies the snapshot delivered in the tamv777-main package with the shared governance primitives of the repository. Counts and labels come from the source material; they are not deployment evidence, certification or external validation."
              : "Esta página unifica el snapshot entregado en el paquete tamv777-main con las primitivas de gobernanza compartidas del repositorio. Los conteos y etiquetas vienen del material de origen; no son evidencia de despliegue, certificación ni validación externa."}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <p className="eyebrow">
            <span aria-hidden="true" />
            {english ? "UNIFIED DATASET" : "DATASET UNIFICADO"}
          </p>
          <h2 style={{ marginBottom: 12 }}>
            {english ? "One catalog, " : "Un catálogo, "}
            <em>{english ? "three entry points." : "tres entradas."}</em>
          </h2>
          <AtlasSoberanoExplorer projects={projects} repos={repos} functions={functions} locale={locale} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <p className="eyebrow">
            <span aria-hidden="true" />
            {english ? "SEVEN FEDERATIONS" : "SIETE FEDERACIONES"}
          </p>
          <h2>
            {english ? "Governance at the centre, " : "La gobernanza al centro, "}
            <em>{english ? "AI as a service." : "la IA como servicio."}</em>
          </h2>
          <p className={styles.principle}>{federaciones.principio}</p>

          <ul className={styles.federationGrid}>
            {federaciones.lecturas.isabella.map((federation) => (
              <li key={federation.id} className={styles.federation}>
                <span className={styles.federationId}>{federation.id}</span>
                <h3 className={styles.federationName}>{federation.nombre}</h3>
                <p className={styles.federationText}>{federation.responsabilidad}</p>
                <p className={styles.cardMeta} style={{ marginTop: 6 }}>
                  {federation.enRepo}
                </p>
              </li>
            ))}
          </ul>

          <div className={styles.columns}>
            <div>
              <h3 className={styles.subheading}>{english ? "Declared chain" : "Cadena declarada"}</h3>
              <ol className={styles.chain}>
                {federaciones.cadena.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className={styles.subheading}>{english ? "Explicitly not implemented" : "Explícitamente no implementado"}</h3>
              <ul className={styles.plainList}>
                {federaciones.objetivoNoImplementado.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className={styles.subheading}>
                {english ? `Subsystems (${summary.subsistemas})` : `Subsistemas (${summary.subsistemas})`}
              </h3>
              <ul className={styles.plainList}>
                {federaciones.subsistemas.slice(0, 10).map((subsystem) => (
                  <li key={subsystem.id}>
                    <strong>{subsystem.id}</strong> · {subsystem.nombre} ({subsystem.federacion}) — {subsystem.estado}
                  </li>
                ))}
              </ul>
              {summary.subsistemas > 10 && (
                <p className={styles.cardMeta} style={{ marginTop: 8 }}>
                  {english
                    ? `${summary.subsistemas - 10} more subsystems are in the unified snapshot JSON.`
                    : `Hay ${summary.subsistemas - 10} subsistemas más en el JSON unificado del snapshot.`}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="laboratorio">
        <div className="container">
          <p className="eyebrow">
            <span aria-hidden="true" />
            {english ? "GOVERNANCE LAB" : "LABORATORIO DE GOBERNANZA"}
          </p>
          <h2>
            {english ? "Rules that can be " : "Reglas que se pueden "}
            <em>{english ? "executed here." : "ejecutar aquí."}</em>
          </h2>
          <p className={styles.caveat} style={{ marginTop: 14 }}>
            {english
              ? "All three tools run in your browser with the same shared module the repository uses server-side. Nothing is persisted or sent anywhere."
              : "Las tres herramientas corren en tu navegador con el mismo módulo compartido que el repositorio usa en el servidor. Nada se persiste ni se envía a ningún lado."}
          </p>
          <GovernanceLab locale={locale} />

          <div className={styles.sealRow}>
            <img
              src="/atlas-soberano/sovereign-seal-emblem.jpg"
              alt={
                english
                  ? "Sovereign seal emblem from the original Atlas Soberano package"
                  : "Emblema de sello soberano del paquete original Atlas Soberano"
              }
              className={styles.seal}
              width={64}
              height={64}
            />
            {deliveryMeta && (
              <div>
                <h3 className={styles.subheading} style={{ marginBottom: 4 }}>
                  {english ? "Delivery note" : "Nota de entrega"}
                </h3>
                <p className={styles.cardMeta}>
                  {deliveryMeta.fecha} — {deliveryMeta.dictamen}
                </p>
              </div>
            )}
          </div>

          <div className={styles.linkRow}>
            <Link className={styles.link} href={`/atlas?lang=${locale}`}>
              {english ? "Visual atlas" : "Atlas visual"}
            </Link>
            <Link className={styles.link} href={`/ecosistema?lang=${locale}`}>
              {english ? "Ecosystem metadata" : "Metadatos del ecosistema"}
            </Link>
            <Link className={styles.link} href={`/proyectos?lang=${locale}`}>
              {english ? "Public project catalog" : "Catálogo público de proyectos"}
            </Link>
            <Link className={styles.link} href={`/archivo?lang=${locale}`}>
              {english ? "Documentary archive" : "Archivo documental"}
            </Link>
          </div>
        </div>
      </section>
    </TamvAppShell>
  )
}
