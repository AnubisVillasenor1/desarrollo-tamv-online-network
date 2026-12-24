import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, FileCheck2, GitBranch, Scale, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { ToipVerifier } from "@/components/toip/toip-verifier"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

const PROTOCOL_VERSION = "0.2"

const API_ROWS = [
  {
    method: "POST",
    path: "/api/v1/toip/verify",
    es: "Verificación sin estado de un contenido frente al registro.",
    en: "Stateless verification of content against the log.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/records/{id}",
    es: "Registro, hash, posición en el log y presencia de contenido.",
    en: "Record, hash, log position and content presence.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/records/{id}/proof",
    es: "Prueba de inclusión en el árbol de Merkle del log.",
    en: "Merkle inclusion proof for the log tree.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/lineage/{id}",
    es: "Linaje documental hasta las raíces primarias.",
    en: "Document lineage back to primary roots.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/log/checkpoint",
    es: "Punto de control firmado del árbol actual.",
    en: "Signed checkpoint of the current tree.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/log/integrity",
    es: "Recálculo de cadena de hashes, firmas y secuencia.",
    en: "Recomputation of hash chain, signatures and sequence.",
  },
  {
    method: "GET",
    path: "/api/v1/toip/health",
    es: "Estado del servicio, persistencia y clave del operador.",
    en: "Service, persistence and operator key status.",
  },
]

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "TOIP — TAMV Origin Integrity Protocol 0.2",
        description:
          "Public verification of document provenance: append-only log, Merkle inclusion proofs, signed checkpoints and document lineage. A verification result describes what the local log records, not authorship or truth.",
        openGraph: {
          title: "TOIP — TAMV Origin Integrity Protocol 0.2",
          description:
            "Verify whether a content is registered, whether it is primary or derived, and which lineage supports it.",
        },
      }
    : {
        title: "TOIP — Protocolo de Integridad de Origen TAMV 0.2",
        description:
          "Verificación pública de procedencia documental: registro append-only, pruebas de inclusión de Merkle, puntos de control firmados y linaje documental. El resultado describe lo que registra el log local, no autoría ni verdad.",
        openGraph: {
          title: "TOIP — Protocolo de Integridad de Origen TAMV 0.2",
          description:
            "Verifica si un contenido está registrado, si es primario o derivado y qué linaje lo respalda.",
        },
      }
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number={PROTOCOL_VERSION}
        eyebrow={english ? "Public protocol" : "Protocolo público"}
        title="TOIP"
        accent="(TAMV Origin Integrity Protocol)"
        description={
          english
            ? "An append-only provenance log for documents and their derivations. It records who signed what, in which order and with which lineage, and lets anyone recompute that record."
            : "Un registro append-only de procedencia para documentos y sus derivaciones. Anota quién firmó qué, en qué orden y con qué linaje, y permite a cualquiera recalcular ese registro."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/toip" locale={locale} />}
      />

      <section className="section toip-page-section">
        <div className="container">
          <div className="governance-notice toip-notice">
            <ShieldCheck aria-hidden="true" />
            <div>
              <strong>
                {english
                  ? "Status: public draft and working prototype, not a certification authority"
                  : "Estado: borrador público y prototipo operativo, no una autoridad de certificación"}
              </strong>
              <p>
                {english
                  ? "A result states what the local log records about a content hash. It does not prove authorship, truth, legal validity or third-party timestamping, and a self-registered key is not an accredited identity."
                  : "Un resultado expresa lo que el registro local anota sobre el hash de un contenido. No prueba autoría, verdad, validez legal ni sellado de tiempo de terceros, y una clave auto-registrada no es una identidad acreditada."}
              </p>
            </div>
          </div>

          <div className="toip-principles">
            <article>
              <FileCheck2 aria-hidden="true" />
              <h2>{english ? "Origin is not authority" : "El origen no es autoridad"}</h2>
              <p>
                {english
                  ? "A derived document may be registered and verified, but it never inherits the authority of its source. Claiming to be primary without a primary record is rejected."
                  : "Un documento derivado puede registrarse y verificarse, pero nunca hereda la autoridad de su fuente. Declararse primario sin un registro primario se rechaza."}
              </p>
            </article>
            <article>
              <GitBranch aria-hidden="true" />
              <h2>{english ? "Lineage you can recompute" : "Linaje que se puede recalcular"}</h2>
              <p>
                {english
                  ? "Each record references its parents by record id and hash. The lineage check re-verifies every signature and hash; two distinct primaries for the same content are reported as contested origin."
                  : "Cada registro referencia a sus antecedentes por record_id y hash. La consulta de linaje reverifica cada firma y hash; dos primarias distintas para el mismo contenido se informan como origen en disputa."}
              </p>
            </article>
            <article>
              <Scale aria-hidden="true" />
              <h2>{english ? "Evidence, not a verdict" : "Evidencia, no un veredicto"}</h2>
              <p>
                {english
                  ? "The log is append-only and its integrity can be audited, but registration order does not prove authorship and semantic evaluations can never certify truth."
                  : "El registro es append-only y su integridad puede auditarse, pero el orden de registro no prueba autoría y las evaluaciones semánticas nunca pueden certificar verdad."}
              </p>
            </article>
          </div>

          <div className="toip-section-head">
            <p className="eyebrow">{english ? "01 / Verify" : "01 / Verificar"}</p>
            <h2>{english ? "Check a content or inspect the log" : "Comprueba un contenido o inspecciona el log"}</h2>
            <p>
              {english
                ? "Every check below calls the public API of this site. Verification is read-only and does not register the content you paste."
                : "Cada comprobación llama a la API pública de este sitio. La verificación es de solo lectura y no registra el contenido que pegas."}
            </p>
          </div>

          <ToipVerifier locale={locale} />

          <div className="toip-section-head toip-section-head-gap">
            <p className="eyebrow">{english ? "02 / API" : "02 / API"}</p>
            <h2>{english ? "Public endpoints" : "Rutas públicas"}</h2>
            <p>
              {english
                ? "Registering issuers and appending records require a moderator session and a same-origin request; they are not open to anonymous callers."
                : "Registrar emisores y anexar registros exige una sesión con rol de moderación y una petición same-origin; no están abiertas a llamadas anónimas."}
            </p>
          </div>

          <div className="toip-endpoints">
            {API_ROWS.map((row) => (
              <div className="toip-endpoint" key={row.path}>
                <strong>{row.method}</strong>
                <code>{row.path}</code>
                <p>{english ? row.en : row.es}</p>
              </div>
            ))}
          </div>

          <div className="toip-links">
            <Link href="/openapi.yaml" prefetch={false}>
              {english ? "OpenAPI contract" : "Contrato OpenAPI"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link href="/desarrolladores">
              {english ? "Developer guide" : "Guía para desarrolladores"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <a
              href="https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/docs/toip/00-INDICE.md"
              rel="noreferrer"
            >
              {english ? "TOIP documentation" : "Documentación TOIP"}
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </TamvAppShell>
  )
}
