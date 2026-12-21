import type { Metadata } from "next"

import archiveJson from "@/data/archive/documentacion-total-tamv-online.v1.json"
import styles from "@/app/archivo/archive.module.css"
import { DocumentArchiveExplorer, type ExplorerDocument } from "@/components/archive/document-archive-explorer"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { TamvAppShell } from "@/components/tamv-app-shell"
import {
  archiveDocumentUrl,
  formatTextSize,
  validateDocumentArchive,
  type DocumentArchive,
} from "@/lib/archive/document-archive"
import { resolveLocale } from "@/lib/i18n"

export const dynamic = "force-dynamic"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? {
        title: "Documentary archive | TAMV Online Network",
        description:
          "Searchable index of the TAMV documentation archive: files, categories, detected duplicates and canonical candidates. Metadata only, not a certification.",
      }
    : {
        title: "Archivo documental | TAMV Online Network",
        description:
          "Índice consultable del archivo de documentación TAMV: archivos, categorías, duplicados detectados y candidatos canónicos. Sólo metadatos, no es una certificación.",
      }
}

const archive = archiveJson as unknown as DocumentArchive
const archiveErrors = validateDocumentArchive(archive)

function archiveDocuments(): ExplorerDocument[] {
  const categoryByFederation = new Map(archive.categories.map((item) => [item.id, item.federationCodes]))
  return archive.documents.map((document) => ({
    ...document,
    sourceUrl: archiveDocumentUrl(archive.source, document.file),
    federationCodes: categoryByFederation.get(document.category) ?? [],
  }))
}

export default async function ArchivePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"

  if (archiveErrors.length > 0) {
    return (
      <TamvAppShell locale={locale}>
        <PageIntro
          eyebrow="TAMV ONLINE NETWORK · ARCHIVO DOCUMENTAL"
          title={english ? "Archive unavailable." : "Archivo no disponible."}
          description={
            english
              ? "The index did not pass its own coherence check, so it is not published. An index that contradicts itself is not shown."
              : "El índice no superó su propia comprobación de coherencia, así que no se publica. Un índice que se contradice no se muestra."
          }
          locale={locale}
          actions={<LanguageSwitch pathname="/archivo" locale={locale} />}
        />
      </TamvAppShell>
    )
  }

  const documents = archiveDocuments()
  const categories = archive.categories.map((item) => ({
    id: item.id,
    nameEs: item.nameEs,
    nameEn: item.nameEn,
    federationCodes: item.federationCodes,
  }))
  const byId = new Map(documents.map((document) => [document.id, document]))
  const { summary, source } = archive

  const figures = [
    {
      value: String(summary.files),
      label: english ? "files indexed in the source repository" : "archivos indexados en el repositorio de origen",
    },
    {
      value: `${formatTextSize(summary.totalTextChars)}`,
      label: english ? "characters of extractable text" : "caracteres de texto extraíble",
    },
    {
      value: String(summary.canonicalCandidates),
      label: english ? "substantial candidates (≥ 6 000 characters)" : "candidatos sustantivos (≥ 6 000 caracteres)",
    },
    {
      value: String(summary.redundantCopies),
      label: english ? "redundant copies in detected duplicate groups" : "copias redundantes en grupos duplicados detectados",
    },
  ]

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        eyebrow="TAMV ONLINE NETWORK · ARCHIVO DOCUMENTAL"
        title={english ? "Documentary archive." : "Archivo documental."}
        accent={english ? "Searchable, not certified." : "Consultable, no certificado."}
        description={
          english
            ? "Index of the public documentation repository of TAMV: every file with its type, size, text volume, category and detected duplicates. Metadata only: documents are not copied and nothing here implies ratification, deployment or validity."
            : "Índice del repositorio público de documentación de TAMV: cada archivo con su tipo, tamaño, volumen de texto, categoría y duplicados detectados. Sólo metadatos: los documentos no se copian y nada aquí implica ratificación, despliegue ni vigencia."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/archivo" locale={locale} />}
      />

      <section className={styles.shell}>
        <div className="container">
          <dl className={styles.figure}>
            {figures.map((figure) => (
              <div key={figure.label} className={styles.figureItem}>
                <dt className={styles.figureLabel}>{figure.label}</dt>
                <dd className={styles.figureValue}>{figure.value}</dd>
              </div>
            ))}
          </dl>

          <DocumentArchiveExplorer documents={documents} categories={categories} locale={locale} />

          <section className={styles.duplicates}>
            <h2>{english ? "Detected documentary debt" : "Deuda documental detectada"}</h2>
            <p>
              {english
                ? "Files whose extracted text is identical. Each group keeps one canonical reference and lists the redundant copies to consolidate in the source repository."
                : "Archivos cuyo texto extraído es idéntico. Cada grupo conserva una referencia canónica y enumera las copias redundantes que conviene consolidar en el repositorio de origen."}
            </p>
            {archive.duplicates.length === 0 ? (
              <p className={styles.empty}>
                {english ? "No identical texts were found." : "No se encontraron textos idénticos."}
              </p>
            ) : (
              archive.duplicates.map((group) => {
                const canonical = byId.get(group.canonicalId)
                return (
                  <article key={group.groupId} className={styles.group}>
                    <h3>
                      {english ? "Canonical" : "Canónico"}: {canonical?.file ?? group.canonicalId}
                    </h3>
                    <p className={styles.count}>
                      {english
                        ? `${group.redundantIds.length} redundant copies · ${formatTextSize(group.textChars)} characters shared`
                        : `${group.redundantIds.length} copias redundantes · ${formatTextSize(group.textChars)} caracteres compartidos`}
                    </p>
                    <ul className={styles.members}>
                      {group.redundantIds.map((id) => (
                        <li key={id}>{byId.get(id)?.file ?? id}</li>
                      ))}
                    </ul>
                  </article>
                )
              })
            )}
          </section>

          <p className={styles.note}>
            {english
              ? `Source: github.com/${source.repository} (branch ${source.defaultBranch}, commit ${source.commit.slice(0, 12)}), captured ${source.capturedAt.slice(0, 10)}. License audit: ${source.licenseAudit}. Runtime integration: reference only. Counts describe the archive, not a state of the platform.`
              : `Origen: github.com/${source.repository} (rama ${source.defaultBranch}, commit ${source.commit.slice(0, 12)}), capturado el ${source.capturedAt.slice(0, 10)}. Auditoría de licencias: ${source.licenseAudit}. Integración en ejecución: sólo referencia. Las cifras describen el archivo, no el estado de la plataforma.`}
          </p>
        </div>
      </section>
    </TamvAppShell>
  )
}
