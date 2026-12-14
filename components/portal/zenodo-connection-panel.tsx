"use client"

import { useState } from "react"

export type ZenodoConnectionValue = {
  status: "active" | "revoked"
  scope: string
  linkedAtUtc: string
  accessTokenExpiresAtUtc: string | null
  refreshTokenStored: boolean
  revokedAtUtc: string | null
}

function isZenodoAuthorizationUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return url.protocol === "https:" && ["zenodo.org", "sandbox.zenodo.org"].includes(url.hostname)
      && url.pathname === "/oauth/authorize" && !url.username && !url.password
  } catch { return false }
}

function formatUtc(value: string | null): string {
  if (!value) return "No registrado"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "No registrado" : date.toISOString().replace(".000Z", "Z")
}

function outcomeMessage(outcome: string | null): string | null {
  if (outcome === "linked") return "Zenodo confirmó la autorización y la cuenta quedó vinculada. Los tokens permanecen cifrados en el servidor."
  if (outcome === "cancelled") return "Cancelaste la autorización en Zenodo; no se guardó ningún token."
  if (outcome === "conflict") return "Esa cuenta Zenodo ya está vinculada a otra cuenta TAMV. No se modificó el vínculo existente."
  if (outcome === "unavailable") return "La vinculación no está disponible: falta configuración de OAuth o de cifrado en el servidor."
  if (outcome === "failed") return "No se pudo confirmar el vínculo con Zenodo. No se guardó una autorización parcial."
  return null
}

export function ZenodoConnectionPanel({ initial, initialOutcome }: { initial: ZenodoConnectionValue | null; initialOutcome: string | null }) {
  const [connection, setConnection] = useState(initial)
  const [busy, setBusy] = useState<"start" | "disconnect" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState(() => outcomeMessage(initialOutcome))
  const active = connection?.status === "active"

  async function readError(response: Response, fallback: string): Promise<string> {
    try {
      const payload = await response.json() as { error?: unknown }
      return typeof payload.error === "string" && payload.error ? payload.error : fallback
    } catch { return fallback }
  }

  async function startLink() {
    if (busy) return
    setBusy("start"); setError(null); setNotice(null)
    try {
      const response = await fetch("/api/v1/zenodo/oauth/start", { method: "POST" })
      if (!response.ok) throw new Error(await readError(response, "No se pudo iniciar la vinculación con Zenodo."))
      const payload = await response.json() as { authorizationUrl?: unknown }
      if (!isZenodoAuthorizationUrl(payload.authorizationUrl)) throw new Error("Zenodo devolvió una URL de autorización no reconocida.")
      window.location.assign(payload.authorizationUrl)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo iniciar la vinculación con Zenodo.")
      setBusy(null)
    }
  }

  async function disconnect() {
    if (busy || !active) return
    setBusy("disconnect"); setError(null); setNotice(null)
    try {
      const response = await fetch("/api/v1/zenodo/disconnect", { method: "POST" })
      if (!response.ok) throw new Error(await readError(response, "No se pudo desvincular la cuenta Zenodo."))
      const payload = await response.json() as { disconnected?: unknown }
      if (payload.disconnected !== true) throw new Error("La API no confirmó la eliminación local del vínculo.")
      setConnection((current) => current ? {
        ...current, status: "revoked", accessTokenExpiresAtUtc: null,
        refreshTokenStored: false, revokedAtUtc: new Date().toISOString(),
      } : null)
      setNotice("Los tokens se eliminaron del almacenamiento de TAMV. Zenodo no confirmó una revocación remota; si necesitas retirarla allí, revisa las aplicaciones autorizadas de tu cuenta.")
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo desvincular la cuenta Zenodo.")
    } finally { setBusy(null) }
  }

  return <section className="zenodo-connection-panel" aria-labelledby="zenodo-connection-title">
    <p className="eyebrow">ZENODO OAUTH</p>
    <h2 id="zenodo-connection-title">Vínculo con Zenodo</h2>
    <p className="form-note">Autoriza tu propia cuenta para habilitar después depósitos a tu nombre. La app solicita el alcance mínimo de escritura de depósitos; no publica ni carga archivos automáticamente al vincularla. Los tokens se cifran en el servidor.</p>
    {notice && <p className="form-status" role="status">{notice}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {active && connection ? <>
      <dl className="collaboration-key-values">
        <div><dt>Estado de autorización</dt><dd>Vinculada a tu sesión TAMV</dd></div>
        <div><dt>Vinculada</dt><dd>{formatUtc(connection.linkedAtUtc)}</dd></div>
        <div><dt>Alcance autorizado</dt><dd>{connection.scope}</dd></div>
        <div><dt>Vence el token de acceso</dt><dd>{formatUtc(connection.accessTokenExpiresAtUtc)}</dd></div>
        <div><dt>Refresh token cifrado</dt><dd>{connection.refreshTokenStored ? "Sí" : "No"}</dd></div>
      </dl>
      <button className="button button-secondary" type="button" onClick={() => void disconnect()} disabled={busy !== null}>
        {busy === "disconnect" ? "Desvinculando…" : "Desvincular Zenodo"}
      </button>
    </> : <>
      {connection?.status === "revoked" && <p className="form-note">Último vínculo local eliminado el {formatUtc(connection.revokedAtUtc)}. Puedes autorizar de nuevo esta cuenta.</p>}
      <button className="button button-copper" type="button" onClick={() => void startLink()} disabled={busy !== null}>
        {busy === "start" ? "Abriendo Zenodo…" : "Vincular cuenta Zenodo"}
      </button>
    </>}
  </section>
}
