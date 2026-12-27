import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, Database, FileCheck2, Fingerprint, GitBranch, KeyRound, Scale, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { ToipVerifier } from "@/components/toip/toip-verifier"
import { resolveLocale } from "@/lib/i18n"
import { getToipRuntime } from "@/lib/toip/runtime"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ lang?: string }>

const PROTOCOL_VERSION = "0.2"

type ToipLiveStatus =
  | { available: true; entries: number; persistence: "postgres" | "memory"; operator: "configured" | "ephemeral"; storeKind: string }
  | { available: false }

async function readToipLiveStatus(): Promise<ToipLiveStatus> {
  try {
    const runtime = await getToipRuntime()
    const entries = await runtime.service.store.size()
    return {
      available: true,
      entries,
      persistence: runtime.persistence,
      operator: runtime.operator,
      storeKind: runtime.storeKind,
    }
  } catch {
    return { available: false }
  }
}

const FLOW_STEPS = [
  {
    es: { title: "Huella del contenido", body: "El contenido se reduce a SHA-256; el texto original no se hace público." },
    en: { title: "Content fingerprint", body: "The content is reduced to SHA-256; the original text is never published." },
  },
  {
    es: { title: "Registro firmado", body: "El emisor firma el registro con Ed25519; la firma se verifica contra su clave registrada." },
    en: { title: "Signed record", body: "The issuer signs the record with Ed25519; the signature is checked against its registered key." },
  },
  {
    es: { title: "Cadena append-only", body: "Cada entrada incluye el hash de la anterior; editar o borrar se detecta al recalcular." },
    en: { title: "Append-only chain", body: "Each entry includes the previous entry hash; edits or deletions are detected on recomputation." },
  },
  {
    es: { title: "Árbol de Merkle", body: "La prueba de inclusión permite demostrar que un registro está en el árbol sin descargar todo el log." },
    en: { title: "Merkle tree", body: "An inclusion proof shows a record belongs to the tree without downloading the whole log." },
  },
  {
    es: { title: "Punto de control firmado", body: "El operador firma el tamaño y la raíz del árbol; el anclaje externo de terceros sigue pendiente." },
    en: { title: "Signed checkpoint", body: "The operator signs tree size and root; third-party external anchoring is still pending." },
  },
  {
    es: { title: "Verificación pública", body: "Cualquiera puede recalcular hashes, firmas, linaje y pruebas con la API de esta página." },
    en: { title: "Public verification", body: "Anyone can recompute hashes, signatures, lineage and proofs through this page's API." },
  },
] as const

const ROADMAP_ROWS = [
  { version: "0.2 · 0.4", es: "Núcleo, API, PostgreSQL append-only, adaptadores BookPI y anclaje local.", en: "Core, API, append-only PostgreSQL, BookPI adapters and local anchoring." },
  { version: "0.3", es: "Revocación y rotación de claves, segunda firma poscuántica, sello de tiempo de tercero y consistencia del log.", en: "Key revocation and rotation, second post-quantum signature, third-party timestamping and log consistency." },
  { version: "0.5", es: "Evaluación semántica asistida con revisión humana y métricas de calidad de juicios.", en: "Assisted semantic evaluation with human review and judgment-quality metrics." },
  { version: "0.6", es: "Exportación W3C PROV, puente C2PA y marca de agua como señal complementaria.", en: "W3C PROV export, C2PA bridge and watermarking as a complementary signal." },
  { version: "1.0", es: "Auditoría externa, política de acreditación de emisores y licencia definida.", en: "External audit, issuer accreditation policy and defined licensing." },
] as const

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
  const live = await readToipLiveStatus()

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

          <div className="toip-live" role="status" aria-live="polite">
            <div className="toip-live-head">
              <p className="eyebrow">{english ? "01 / Live log status" : "01 / Estado del registro"}</p>
              <h2>{english ? "What this instance records right now" : "Lo que esta instancia registra ahora"}</h2>
            </div>
            {live.available ? (
              <dl className="toip-live-grid">
                <div>
                  <dt><Database aria-hidden="true" /> {english ? "Recorded entries" : "Entradas registradas"}</dt>
                  <dd>{live.entries}</dd>
                  <small>{live.storeKind === "postgres" ? "PostgreSQL" : english ? "in-memory (not durable)" : "en memoria (no durable)"}</small>
                </div>
                <div>
                  <dt><Fingerprint aria-hidden="true" /> {english ? "Persistence" : "Persistencia"}</dt>
                  <dd>{live.persistence === "postgres" ? "PostgreSQL" : english ? "Memory" : "Memoria"}</dd>
                  <small>{live.persistence === "postgres" ? "toip_log append-only" : english ? "lost on restart" : "se pierde al reiniciar"}</small>
                </div>
                <div>
                  <dt><KeyRound aria-hidden="true" /> {english ? "Operator key" : "Clave del operador"}</dt>
                  <dd>{live.operator === "configured" ? english ? "Configured" : "Configurada" : english ? "Ephemeral" : "Efímera"}</dd>
                  <small>{live.operator === "configured" ? "TOIP_LOG_SEED_B64" : english ? "development only" : "solo desarrollo"}</small>
                </div>
                <div>
                  <dt><ShieldCheck aria-hidden="true" /> {english ? "External anchor" : "Anclaje externo"}</dt>
                  <dd>{live.persistence === "postgres" ? "Local journal" : english ? "Simulated" : "Simulado"}</dd>
                  <small>{english ? "third-party timestamp pending" : "sello de tiempo de terceros pendiente"}</small>
                </div>
              </dl>
            ) : (
              <div className="toip-live-unavailable">
                <strong>{english ? "The log is not reachable in this instance" : "El registro no está disponible en esta instancia"}</strong>
                <span>
                  {english
                    ? "The public page renders, but reading the log failed (no database or operator key configured). No entry counts are shown so nothing is invented."
                    : "La página pública se muestra, pero la lectura del registro falló (sin base de datos o sin clave del operador). No se muestran conteos para no inventar cifras."}
                </span>
              </div>
            )}
          </div>

          <div className="toip-section-head">
            <p className="eyebrow">{english ? "02 / Verify" : "02 / Verificar"}</p>
            <h2>{english ? "Check a content or inspect the log" : "Comprueba un contenido o inspecciona el log"}</h2>
            <p>
              {english
                ? "Every check below calls the public API of this site. Verification is read-only and does not register the content you paste."
                : "Cada comprobación llama a la API pública de este sitio. La verificación es de solo lectura y no registra el contenido que pegas."}
            </p>
          </div>

          <ToipVerifier locale={locale} />

          <div className="toip-section-head toip-section-head-gap">
            <p className="eyebrow">{english ? "03 / API" : "03 / API"}</p>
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

          <div className="toip-section-head toip-section-head-gap">
            <p className="eyebrow">{english ? "04 / Provenance flow" : "04 / Flujo de procedencia"}</p>
            <h2>{english ? "From a content hash to a recomputable proof" : "Del hash de un contenido a una prueba recalculable"}</h2>
            <p>
              {english
                ? "Each step below exists in the reference service. What does not exist is stated in the roadmap: external anchoring, key revocation and semantic certification of truth."
                : "Cada paso siguiente existe en el servicio de referencia. Lo que no existe se declara en la hoja de ruta: anclaje externo, revocación de claves y certificación semántica de verdad."}
            </p>
          </div>

          <ol className="toip-flow">
            {FLOW_STEPS.map((step, index) => (
              <li key={step.en.title} className="toip-flow-step">
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{english ? step.en.title : step.es.title}</h3>
                <p>{english ? step.en.body : step.es.body}</p>
              </li>
            ))}
          </ol>

          <div className="toip-community-bridge">
            <div>
              <p className="eyebrow">{english ? "COMMUNITY PROVENANCE" : "PROCEDENCIA COMUNITARIA"}</p>
              <h2>{english ? "Verify what the community publishes" : "Verifica lo que publica la comunidad"}</h2>
              <p>
                {english
                  ? "A forum publication or chat message is not registered automatically. You can paste its text into the verifier above to check whether that exact content already exists in the log; the result states what the log records, not who wrote it."
                  : "Una publicación del foro o un mensaje de chat no se registra automáticamente. Puedes pegar su texto en el verificador de arriba para comprobar si ese contenido exacto ya existe en el log; el resultado expresa lo que el registro anota, no quién lo escribió."}
              </p>
            </div>
            <div className="toip-community-links">
              <Link href="/hcu#comunidad">{english ? "Community sector in HCU" : "Sector Comunidad en el HCU"} <ArrowUpRight aria-hidden="true" /></Link>
              <Link href="/foro">{english ? "Community forum" : "Foro comunitario"} <ArrowUpRight aria-hidden="true" /></Link>
              <Link href="/comunidad/grupos">{english ? "Groups" : "Grupos"} <ArrowUpRight aria-hidden="true" /></Link>
            </div>
          </div>

          <div className="toip-section-head toip-section-head-gap">
            <p className="eyebrow">{english ? "05 / Roadmap and limits" : "05 / Hoja de ruta y límites"}</p>
            <h2>{english ? "What exists and what is still pending" : "Lo que existe y lo que sigue pendiente"}</h2>
          </div>
          <div className="toip-roadmap">
            {ROADMAP_ROWS.map((row) => (
              <div key={row.version} className="toip-roadmap-row">
                <strong>{row.version}</strong>
                <p>{english ? row.en : row.es}</p>
              </div>
            ))}
          </div>
          <pre className="toip-code" aria-label={english ? "curl example" : "Ejemplo con curl"}>
            <code>{`curl -s -X POST "$ORIGIN/api/v1/toip/verify" \\
  -H "content-type: application/json" \\
  -d '{"content":"texto a verificar"}'`}</code>
          </pre>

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
