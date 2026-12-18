"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { PortalCheckboxField, PortalField, PortalFieldGroup } from "@/components/shared/portal-form-fields"

export type ProfileFormValue = {
  publicName: string
  affiliation: string | null
  orcid: string | null
  isni: string | null
  researchLines: string[]
  isPublic: boolean
  tri: string | null
  verificationStatus: string
}

type OrcidSuggestions = {
  publicName: string | null
  affiliation: string | null
  researchLines: string[]
  sourceOrcid: string
  fetchedAt: string
}

export function ProfileForm({ initial, canImportOrcid = false, profileExists = false }: { initial: ProfileFormValue; canImportOrcid?: boolean; profileExists?: boolean }) {
  const router = useRouter()
  const [hasProfile, setHasProfile] = useState(profileExists)
  const [publicName, setPublicName] = useState(initial.publicName)
  const [affiliation, setAffiliation] = useState(initial.affiliation ?? "")
  const [orcid, setOrcid] = useState(initial.orcid ?? "")
  const [isni, setIsni] = useState(initial.isni ?? "")
  const [researchLines, setResearchLines] = useState(initial.researchLines.join("\n"))
  const [isPublic, setIsPublic] = useState(initial.isPublic)
  const [tri, setTri] = useState(initial.tri)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [importLoading, setImportLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<OrcidSuggestions | null>(null)

  async function previewOrcidImport() {
    if (importLoading || !canImportOrcid) return
    setError(null)
    setStatus(null)
    setImportLoading(true)
    try {
      const response = await fetch("/api/v1/orcid/profile/import", { method: "POST" })
      const result = await response.json() as { suggestions?: OrcidSuggestions; error?: string; persisted?: boolean }
      if (!response.ok || !result.suggestions) throw new Error(result.error ?? "No fue posible leer el registro público ORCID.")
      if (result.persisted !== false) throw new Error("La respuesta de importación no confirmó el modo de solo lectura.")
      setSuggestions(result.suggestions)
      setStatus("Se prepararon sugerencias públicas. Ningún dato se ha guardado.")
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "No fue posible leer el registro público ORCID.")
    } finally {
      setImportLoading(false)
    }
  }

  function applySuggestions() {
    if (!suggestions) return
    if (suggestions.publicName) setPublicName(suggestions.publicName.slice(0, 100))
    if (suggestions.affiliation) setAffiliation(suggestions.affiliation.slice(0, 180))
    if (suggestions.researchLines.length) setResearchLines(suggestions.researchLines.slice(0, 12).join("\n"))
    setOrcid(suggestions.sourceOrcid)
    setStatus("Sugerencias aplicadas al formulario, aún sin guardar. Revisa los campos y pulsa Guardar perfil.")
    setSuggestions(null)
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus(null)
    setError(null)
    setLoading(true)
    try {
      const response = await fetch("/api/v1/researcher-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicName, affiliation, orcid, isni, researchLines: researchLines.split("\n").map((line) => line.trim()).filter(Boolean), isPublic }),
      })
      const result = await response.json() as { profile?: { tri?: string }; error?: string }
      if (!response.ok) throw new Error(result.error ?? "No fue posible actualizar el perfil.")
      setTri(result.profile?.tri ?? tri)
      setHasProfile(true)
      setStatus("Perfil actualizado. Los identificadores externos conservan estado declarado.")
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No fue posible actualizar el perfil.")
    } finally {
      setLoading(false)
    }
  }

  async function deleteProfile() {
    if (!hasProfile || loading || deleting) return
    const confirmed = window.confirm("¿Eliminar tu ficha de investigación? Se quitarán sus datos y su identificador TRI. No se eliminarán tu cuenta TAMV, tus propuestas ni tu vínculo OAuth con ORCID. Esta acción no se puede deshacer.")
    if (!confirmed) return

    setStatus(null)
    setError(null)
    setDeleting(true)
    try {
      const response = await fetch("/api/v1/researcher-profile", { method: "DELETE", credentials: "same-origin" })
      const result = await response.json().catch(() => ({})) as { deleted?: unknown; error?: string }
      if (!response.ok) throw new Error(result.error ?? "No fue posible eliminar la ficha.")
      setHasProfile(false)
      setPublicName("")
      setAffiliation("")
      setOrcid("")
      setIsni("")
      setResearchLines("")
      setIsPublic(false)
      setTri(null)
      setSuggestions(null)
      setStatus(result.deleted === true
        ? "Ficha de investigación eliminada. Tu cuenta TAMV, propuestas y vínculo OAuth con ORCID siguen activos."
        : "La ficha ya no existía. Tu cuenta TAMV, propuestas y vínculo OAuth con ORCID siguen activos.")
      router.refresh()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No fue posible eliminar la ficha.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <form className="portal-form" onSubmit={submit}>
      {tri && <div className="identity-chip"><span>IDENTIDAD TAMV</span><strong>{tri}</strong><small>Identificador interno; no sustituye ORCID ni verifica afiliación.</small></div>}
      {canImportOrcid && <section className="portal-content-card" aria-labelledby="orcid-import-heading">
        <p className="eyebrow">ORCID · IMPORTACIÓN PÚBLICA</p>
        <h3 id="orcid-import-heading">Reutilizar datos de tu registro</h3>
        <p>Lee nombre, palabras clave y una afiliación pública del ORCID que vinculaste mediante OAuth. TAMV no guarda nada automáticamente ni convierte una afiliación importada en verificada.</p>
        <button className="button button-secondary" type="button" onClick={previewOrcidImport} disabled={importLoading || loading}>
          {importLoading ? "Consultando ORCID…" : "Consultar sugerencias ORCID"}
        </button>
        {suggestions && <div className="form-status" role="status">
          <p><strong>Registro consultado:</strong> <a href={`https://orcid.org/${suggestions.sourceOrcid}`} target="_blank" rel="noopener noreferrer">{suggestions.sourceOrcid}</a></p>
          <p><strong>Nombre:</strong> {suggestions.publicName ?? "Sin dato público"}</p>
          <p><strong>Afiliación:</strong> {suggestions.affiliation ?? "Sin dato público"}</p>
          <p><strong>Palabras clave:</strong> {suggestions.researchLines.length ? suggestions.researchLines.join(", ") : "Sin palabras clave públicas"}</p>
          <p><small>Consulta UTC: {suggestions.fetchedAt}. Revisa las sugerencias antes de aplicarlas.</small></p>
          <button className="button button-copper" type="button" onClick={applySuggestions}>Aplicar sugerencias al formulario</button>
        </div>}
      </section>}
      <PortalFieldGroup>
        <PortalField id="profile-public-name" label="Nombre público"><Input id="profile-public-name" value={publicName} onChange={(event) => setPublicName(event.target.value)} minLength={2} maxLength={100} required /></PortalField>
        <PortalField id="profile-affiliation" label="Afiliación (opcional)"><Input id="profile-affiliation" value={affiliation} onChange={(event) => setAffiliation(event.target.value)} maxLength={180} /></PortalField>
        <PortalFieldGroup className="form-two-columns">
          <PortalField id="profile-orcid" label="ORCID (opcional)" description="Se valida el dígito de control. Para acreditar la autorización OAuth usa el panel de vínculo."><Input id="profile-orcid" value={orcid} onChange={(event) => setOrcid(event.target.value)} maxLength={19} placeholder="0000-0000-0000-0000" /></PortalField>
          <PortalField id="profile-isni" label="ISNI (opcional)" description="Solo se revisa el formato, no el registro externo."><Input id="profile-isni" value={isni} onChange={(event) => setIsni(event.target.value)} maxLength={19} placeholder="0000-0000-0000-0000" /></PortalField>
        </PortalFieldGroup>
        <PortalField id="profile-research-lines" label="Líneas de investigación" description="Hasta 12 líneas. Evita incluir información personal sensible."><Textarea id="profile-research-lines" value={researchLines} onChange={(event) => setResearchLines(event.target.value)} rows={5} maxLength={1000} placeholder="Una línea por renglón" /></PortalField>
      </PortalFieldGroup>
      <PortalCheckboxField id="profile-public" checked={isPublic} onCheckedChange={setIsPublic} label="Publicar mi nombre, afiliación, identificadores declarados y líneas de investigación en el directorio. El correo y los datos de acceso no se publican." />
      {status && <p className="form-status" role="status">{status}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-copper" type="submit" disabled={loading || deleting}>{loading ? "Guardando…" : "Guardar perfil"}</button>
      {hasProfile && <div className="profile-delete-action">
        <p className="form-note">Eliminar la ficha no elimina tu cuenta TAMV, tus propuestas ni el vínculo OAuth con ORCID.</p>
        <button className="button button-secondary" type="button" onClick={() => void deleteProfile()} disabled={loading || deleting}>
          {deleting ? "Eliminando ficha…" : "Eliminar ficha de investigación"}
        </button>
      </div>}
    </form>
  )
}
