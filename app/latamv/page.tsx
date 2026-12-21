import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, Fingerprint, Scale, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { LatamvSignatureCopy } from "@/components/latamv-signature-copy"
import { SectionAudioGuide } from "@/components/shared/section-audio-guide"
import { resolveLocale } from "@/lib/i18n"
import styles from "./page.module.css"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "LATAMV Governance System 2.0",
        description: "The public identity, scope, and implementation limits of TAMV Online Network’s LATAMV governance system.",
      }
    : {
        title: "Sistema de Gobernanza LATAMV 2.0",
        description: "Identidad pública, alcance y límites de implementación del sistema de gobernanza LATAMV de TAMV Online Network.",
      }
}

const facts = [
  { icon: Scale, es: "Evaluación local determinista", en: "Deterministic local evaluation" },
  { icon: ShieldCheck, es: "Denegación por defecto", en: "Default-deny" },
  { icon: Fingerprint, es: "Reglas con vigencia temporal", en: "Time-bounded rules" },
]

export default async function LatamvPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"

  return (
    <TamvAppShell locale={locale}>
      <div className={styles.page}>
        <section className={styles.hero} aria-labelledby="latamv-title">
          <div className={`container ${styles.heroInner}`}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}>{english ? "TAMV ONLINE NETWORK · GOVERNANCE SYSTEM" : "TAMV ONLINE NETWORK · SISTEMA DE GOBERNANZA"}</p>
              <h1 id="latamv-title">LATAMV<span>2.0</span></h1>
              <p className={styles.subtitle}>{english ? "Rules that can be examined." : "Reglas que pueden examinarse."}</p>
              <p className={styles.lead}>
                {english
                  ? "LATAMV is the name of TAMV’s governance framework and system. Its public specification describes a deterministic local evaluator for constitutional rules; it does not define an official letter-by-letter expansion of the name."
                  : "LATAMV es el nombre del marco y sistema de gobernanza de TAMV. Su especificación pública describe un evaluador local determinista de reglas constitucionales; no establece una expansión oficial letra por letra del nombre."}
              </p>
              <SectionAudioGuide
                title={english ? "LATAMV 2.0. Rules that can be examined" : "LATAMV 2.0. Reglas que pueden examinarse"}
                description={english
                  ? "LATAMV is the name of TAMV’s governance framework and system. Its public specification describes a deterministic local evaluator for constitutional rules."
                  : "LATAMV es el nombre del marco y sistema de gobernanza de TAMV. Su especificación pública describe un evaluador local determinista de reglas constitucionales."}
                locale={locale}
                registeredGuide
              />
              <div className={styles.actions}>
                <Link className={styles.primaryAction} href="/gobernanza">
                  {english ? "Read governance policies" : "Consultar políticas de gobernanza"}<ArrowRight aria-hidden="true" />
                </Link>
                <LanguageSwitch pathname="/latamv" locale={locale} />
              </div>
            </div>
            <aside className={styles.identity} aria-label={english ? "LATAMV institutional identity" : "Identidad institucional de LATAMV"}>
              <div className={styles.wordmark} aria-hidden="true"><span>LATAMV</span><small>GOVERNANCE SYSTEM</small></div>
              <div className={styles.identityRule} />
              <p>{english ? "A governance system of" : "Sistema de gobernanza de"}</p>
              <strong>TAMV Online Network</strong>
              <code>CANON-EOC-TAMV-GOVERNANCE-2026-V2.0</code>
              <span className={styles.identityNote}>{english ? "Engineering specification · local evaluator" : "Especificación de ingeniería · evaluador local"}</span>
            </aside>
          </div>
          <div className={styles.heroFoot}>
            <div className="container"><span>{english ? "PUBLIC SYSTEM IDENTITY" : "IDENTIDAD PÚBLICA DEL SISTEMA"}</span><span>{english ? "SCOPE & EVIDENCE" : "ALCANCE Y EVIDENCIA"}</span></div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="latamv-approach">
          <div className={`container ${styles.sectionGrid}`}>
            <div>
              <p className={styles.sectionLabel}>{english ? "01 / THE SYSTEM" : "01 / EL SISTEMA"}</p>
              <h2 id="latamv-approach">{english ? "Governance is a set of explicit rules." : "Gobernanza es un conjunto de reglas explícitas."}</h2>
            </div>
            <div className={styles.sectionBody}>
              <p>{english ? "The repository’s LATAMV v2 specification describes a local, deterministic evaluation model. Its documented behavior includes a default-deny baseline, temporal validity windows, strictest-rule precedence, and approval counts by impact level." : "La especificación LATAMV v2 del repositorio describe un modelo de evaluación local y determinista. Entre sus comportamientos documentados están la denegación por defecto, ventanas de vigencia temporal, precedencia de la regla más estricta y conteos de aprobaciones por nivel de impacto."}</p>
              <p>{english ? "The framework also references a structured review matrix of eight universal control areas. This page does not invent or rename those areas where their exact labels are not confirmed in the public specification." : "El marco también refiere una matriz estructurada de revisión con ocho áreas de control universal. Esta página no inventa ni renombra esas áreas si sus etiquetas exactas no están confirmadas en la especificación pública."}</p>
              <div className={styles.factList}>
                {facts.map(({ icon: Icon, es, en }) => <div className={styles.fact} key={es}><Icon aria-hidden="true" /><span>{english ? en : es}</span></div>)}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.statusSection} aria-labelledby="latamv-status">
          <div className={`container ${styles.statusLayout}`}>
            <div className={styles.statusHeading}>
              <p className={styles.sectionLabel}>{english ? "02 / IMPLEMENTATION STATUS" : "02 / ESTADO DE IMPLEMENTACIÓN"}</p>
              <h2 id="latamv-status">{english ? "A prototype, with its limits attached." : "Un prototipo, con sus límites a la vista."}</h2>
            </div>
            <div className={styles.statusCards}>
              <article><span>{english ? "IMPLEMENTED LOCALLY" : "IMPLEMENTADO LOCALMENTE"}</span><h3>{english ? "Deterministic policy evaluation" : "Evaluación determinista de políticas"}</h3><p>{english ? "Temporal validity, default-deny, strictest-wins, and local approval counting." : "Vigencia temporal, denegación por defecto, regla más estricta y conteo local de aprobaciones."}</p></article>
              <article><span>{english ? "NOT ESTABLISHED" : "NO DEMOSTRADO"}</span><h3>{english ? "No production authorization" : "Sin autorización productiva"}</h3><p>{english ? "The evaluator does not verify cryptographic signatures, DID control, authenticated stakeholders, or a distributed quorum." : "El evaluador no verifica firmas criptográficas, control de DID, stakeholders autenticados ni cuórum distribuido."}</p></article>
            </div>
          </div>
        </section>

        <section className={styles.signatureSection} aria-labelledby="latamv-signature-title">
          <div className={`container ${styles.signatureGrid}`}>
            <div>
              <p className={styles.sectionLabel}>{english ? "03 / INSTITUTIONAL SIGNATURE" : "03 / FIRMA INSTITUCIONAL"}</p>
              <h2 id="latamv-signature-title">{english ? "A consistent way to name the system." : "Una forma consistente de nombrar el sistema."}</h2>
              <p>{english ? "Copy this neutral signature for documents or email. Add an individual’s name, role, and contact details only when an authorized owner supplies them." : "Copia esta firma neutra para documentos o correo. Añade nombre, cargo y contacto de una persona solo cuando los proporcione alguien autorizado."}</p>
            </div>
            <LatamvSignatureCopy locale={locale} />
          </div>
        </section>

        <section className={styles.limitSection} aria-labelledby="latamv-limits">
          <div className={`container ${styles.limitInner}`}>
            <div><p className={styles.sectionLabel}>{english ? "SCOPE NOTE" : "NOTA DE ALCANCE"}</p><h2 id="latamv-limits">{english ? "Specification is not certification." : "Especificación no es certificación."}</h2></div>
            <div><p>{english ? "LATAMV v2 is an engineering specification with a local deterministic evaluator. It is not, by itself, a legal opinion, compliance certification, production authorization, proof of immutable records, or evidence of cryptographic consensus." : "LATAMV v2 es una especificación de ingeniería con un evaluador local determinista. Por sí sola no es dictamen jurídico, certificación de cumplimiento, autorización de producción, prueba de registros inmutables ni evidencia de consenso criptográfico."}</p><Link href="/gobernanza" className={styles.textLink}>{english ? "Explore TAMV governance and policies" : "Explorar gobernanza y políticas TAMV"}<ArrowUpRight aria-hidden="true" /></Link></div>
          </div>
        </section>
      </div>
    </TamvAppShell>
  )
}
