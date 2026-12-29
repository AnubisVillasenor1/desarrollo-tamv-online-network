"use client"

import { useCallback, useEffect, useState } from "react"
import type { Locale } from "@/lib/i18n"

type PushState = "checking" | "unsupported" | "gated" | "denied" | "off" | "on" | "busy"

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")
  const raw = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function fetchPublicKey(): Promise<string | null> {
  const response = await fetch("/api/push/status", { cache: "no-store" })
  if (!response.ok) return null
  const data = (await response.json()) as { ready?: boolean; publicKey?: string }
  return data.ready && data.publicKey ? data.publicKey : null
}

export function PushNotificationsToggle({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [state, setState] = useState<PushState>("checking")
  const [message, setMessage] = useState("")

  const refresh = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported")
      return
    }
    try {
      const key = await fetchPublicKey()
      if (!key) {
        setState("gated")
        return
      }
      if (Notification.permission === "denied") {
        setState("denied")
        return
      }
      const registration = await navigator.serviceWorker.getRegistration("/sw.js")
      const existing = registration ? await registration.pushManager.getSubscription() : null
      setState(existing ? "on" : "off")
    } catch {
      setState("gated")
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function enable() {
    setState("busy")
    setMessage("")
    try {
      const key = await fetchPublicKey()
      if (!key) {
        setState("gated")
        return
      }
      const permission = await Notification.requestPermission()
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off")
        return
      }
      await navigator.serviceWorker.register("/sw.js", { scope: "/" })
      const registration = await navigator.serviceWorker.ready
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(key) }))
      // El servidor usa un esquema estricto: enviar solo endpoint y keys (sin expirationTime).
      const { endpoint, keys } = subscription.toJSON()
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint, keys }),
      })
      if (!response.ok) {
        await subscription.unsubscribe()
        const detail = (await response.json().catch(() => null)) as { error?: string } | null
        setMessage(detail?.error ?? (english ? "Could not save the subscription." : "No se pudo guardar la suscripción."))
        setState("off")
        return
      }
      setState("on")
    } catch {
      setMessage(english ? "Could not enable push notifications." : "No se pudieron activar las notificaciones push.")
      setState("off")
    }
  }

  async function disable() {
    setState("busy")
    setMessage("")
    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js")
      const subscription = registration ? await registration.pushManager.getSubscription() : null
      if (subscription) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        })
        await subscription.unsubscribe()
      }
      setState("off")
    } catch {
      setMessage(english ? "Could not disable push notifications." : "No se pudieron desactivar las notificaciones push.")
      await refresh()
    }
  }

  const labels: Record<PushState, string> = {
    checking: english ? "Checking push support…" : "Comprobando soporte push…",
    unsupported: english ? "This browser does not support push notifications." : "Este navegador no admite notificaciones push.",
    gated: english
      ? "Push notifications are not configured on the server yet."
      : "Las notificaciones push aún no están configuradas en el servidor.",
    denied: english
      ? "Notifications are blocked in your browser settings."
      : "Las notificaciones están bloqueadas en la configuración del navegador.",
    off: english ? "Push notifications are off on this device." : "Las notificaciones push están desactivadas en este dispositivo.",
    on: english ? "Push notifications are on for this device." : "Las notificaciones push están activas en este dispositivo.",
    busy: english ? "Working…" : "Procesando…",
  }

  return (
    <section aria-live="polite" className="push-notifications-toggle">
      <h2>{english ? "Push notifications" : "Notificaciones push"}</h2>
      <p>{labels[state]}</p>
      {state === "off" ? (
        <button type="button" onClick={() => void enable()}>
          {english ? "Enable on this device" : "Activar en este dispositivo"}
        </button>
      ) : null}
      {state === "on" ? (
        <button type="button" onClick={() => void disable()}>
          {english ? "Disable on this device" : "Desactivar en este dispositivo"}
        </button>
      ) : null}
      {message ? <p role="alert">{message}</p> : null}
    </section>
  )
}
