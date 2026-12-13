"use client"

import { useEffect, useId, useState } from "react"
import { Volume2, Square } from "lucide-react"

type SectionAudioGuideProps = {
  title: string
  description: string
  locale?: "es" | "en"
  className?: string
}

let activeNarrationId: string | null = null

export function SectionAudioGuide({
  title,
  description,
  locale = "es",
  className = "",
}: SectionAudioGuideProps) {
  const id = useId()
  const [supported, setSupported] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const narration = [title.trim(), description.trim()].filter(Boolean).join(". ")

  useEffect(() => {
    setSupported("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined")
    const handleOtherNarration = (event: Event) => {
      const narrationId = (event as CustomEvent<string>).detail
      if (narrationId !== id) setSpeaking(false)
    }
    window.addEventListener("tamv:speech-start", handleOtherNarration)

    return () => {
      window.removeEventListener("tamv:speech-start", handleOtherNarration)
      if (activeNarrationId === id) {
        window.speechSynthesis.cancel()
        activeNarrationId = null
      }
    }
  }, [id])

  function startNarration() {
    if (!supported || !narration) return
    window.speechSynthesis.cancel()
    activeNarrationId = id
    window.dispatchEvent(new CustomEvent("tamv:speech-start", { detail: id }))

    const utterance = new SpeechSynthesisUtterance(narration)
    utterance.lang = locale === "en" ? "en-US" : "es-MX"
    utterance.rate = 0.96
    utterance.pitch = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => {
      if (activeNarrationId === id) activeNarrationId = null
      setSpeaking(false)
    }
    utterance.onerror = () => {
      if (activeNarrationId === id) activeNarrationId = null
      setSpeaking(false)
    }
    window.speechSynthesis.speak(utterance)
  }

  function stopNarration() {
    if (activeNarrationId === id) {
      window.speechSynthesis.cancel()
      activeNarrationId = null
    }
    setSpeaking(false)
  }

  return (
    <div className={`section-audio-guide ${className}`.trim()}>
      <button
        type="button"
        onClick={startNarration}
        disabled={!supported || !narration}
        aria-label={locale === "en" ? `Listen to the ${title} section description` : `Escuchar la descripción de la sección ${title}`}
        className="section-audio-guide-button"
      >
        <Volume2 aria-hidden="true" />
        {speaking
          ? (locale === "en" ? "Replay description" : "Repetir descripción")
          : (locale === "en" ? "Listen to section" : "Escuchar sección")}
      </button>
      {speaking && (
        <button
          type="button"
          onClick={stopNarration}
          className="section-audio-guide-stop"
        >
          <Square aria-hidden="true" />
          {locale === "en" ? "Stop audio" : "Detener audio"}
        </button>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {!supported
          ? (locale === "en" ? "Speech synthesis is not supported in this browser. The description remains available as text." : "Este navegador no admite síntesis de voz. La descripción sigue disponible como texto.")
          : speaking
            ? (locale === "en" ? "Reading section description aloud." : "Leyendo en voz alta la descripción de la sección.")
            : ""}
      </span>
    </div>
  )
}
