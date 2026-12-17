"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { Volume2, VolumeX } from "lucide-react"
import type { Locale } from "@/lib/i18n"

function playFeedbackTone() {
  try {
    const context = new window.AudioContext()
    const oscillator = context.createOscillator()
    const volume = context.createGain()
    oscillator.type = "sine"
    oscillator.frequency.setValueAtTime(740, context.currentTime)
    oscillator.frequency.exponentialRampToValueAtTime(980, context.currentTime + 0.09)
    volume.gain.setValueAtTime(0.0001, context.currentTime)
    volume.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18)
    oscillator.connect(volume)
    volume.connect(context.destination)
    oscillator.onended = () => void context.close()
    oscillator.start()
    oscillator.stop(context.currentTime + 0.19)
  } catch {
    // Audio is optional; unsupported or restricted browsers keep the interface silent.
  }
}

export function notifyTamvInteraction() {
  window.dispatchEvent(new Event("tamv:ui-feedback"))
}

type SoundContextValue = { enabled: boolean; toggleSound: () => void }
const SoundContext = createContext<SoundContextValue | null>(null)

export function TamvSoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    if (!enabled) return
    const playOnInteraction = () => playFeedbackTone()
    window.addEventListener("tamv:ui-feedback", playOnInteraction)
    return () => window.removeEventListener("tamv:ui-feedback", playOnInteraction)
  }, [enabled])

  function toggleSound() {
    const nextEnabled = !enabled
    setEnabled(nextEnabled)
    if (nextEnabled) playFeedbackTone()
  }

  return <SoundContext.Provider value={{ enabled, toggleSound }}>{children}</SoundContext.Provider>
}

export function TamvSoundControl({ locale = "es" }: { locale?: Locale }) {
  const sound = useContext(SoundContext)
  const english = locale === "en"
  if (!sound) return null
  const { enabled, toggleSound } = sound

  return (
    <button
      className="tamv-sound-toggle"
      type="button"
      aria-pressed={enabled}
      aria-label={english ? `Interface sounds ${enabled ? "on" : "off"}` : `Sonidos de interfaz ${enabled ? "activados" : "desactivados"}`}
      title={english ? "Optional interface sounds" : "Sonidos opcionales de la interfaz"}
      onClick={toggleSound}
    >
      {enabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      <span>{english ? (enabled ? "Sound on" : "Sound off") : (enabled ? "Sonido activo" : "Sonido apagado")}</span>
    </button>
  )
}
