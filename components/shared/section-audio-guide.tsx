"use client"

import { useEffect, useId, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Compass, Square, Volume2 } from "lucide-react"
import { findSectionAudioGuide } from "@/lib/section-audio-guides"

type SectionAudioGuideProps = {
  title: string
  description: string
  locale?: "es" | "en"
  className?: string
  /**
   * "section" (por defecto) narra la descripción de una sección.
   * "image" cambia las etiquetas para narrar la descripción de una imagen.
   */
  variant?: "section" | "image"
  /**
   * Si es true y la ruta actual tiene un guion en `lib/section-audio-guides.ts`,
   * se añade un segundo botón con la guía de orientación de la sección.
   */
  registeredGuide?: boolean
}

type NarrationMode = "description" | "guide"

let activeNarrationId: string | null = null
let narrationCounter = 0

/** Divide el texto en fragmentos cortos: algunos navegadores cortan las locuciones largas. */
function splitNarration(text: string, maxLength = 220): string[] {
  const sentences = text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text]
  const chunks: string[] = []
  let current = ""
  for (const sentence of sentences) {
    if (current && (current + sentence).length > maxLength) {
      chunks.push(current.trim())
      current = sentence
    } else {
      current += sentence
    }
  }
  if (current.trim()) chunks.push(current.trim())
  return chunks
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  const wanted = lang.toLowerCase()
  const prefix = wanted.slice(0, 2)
  const normalize = (value: string) => value.replace("_", "-").toLowerCase()
  return (
    voices.find((voice) => normalize(voice.lang) === wanted) ??
    voices.find((voice) => normalize(voice.lang).startsWith(prefix))
  )
}

export function SectionAudioGuide({
  title,
  description,
  locale = "es",
  className = "",
  variant = "section",
  registeredGuide = false,
}: SectionAudioGuideProps) {
  const id = useId()
  const pathname = usePathname()
  const runRef = useRef(0)
  const [supported, setSupported] = useState(false)
  const [speaking, setSpeaking] = useState<NarrationMode | null>(null)
  const en = locale === "en"
  const isImage = variant === "image"

  const guide = registeredGuide ? findSectionAudioGuide(pathname) : null
  const guideText = guide ? (en ? guide.en : guide.es) : ""
  const guideLabel = guide ? (en ? guide.label.en : guide.label.es) : ""
  const descriptionText = [title.trim(), description.trim()].filter(Boolean).join(". ")

  useEffect(() => {
    setSupported("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined")
    const handleOtherNarration = (event: Event) => {
      const narrationId = (event as CustomEvent<string>).detail
      if (narrationId !== id) {
        runRef.current = 0
        setSpeaking(null)
      }
    }
    window.addEventListener("tamv:speech-start", handleOtherNarration)

    return () => {
      window.removeEventListener("tamv:speech-start", handleOtherNarration)
      runRef.current = 0
      if (activeNarrationId === id) {
        window.speechSynthesis.cancel()
        activeNarrationId = null
      }
    }
  }, [id])

  function startNarration(mode: NarrationMode, text: string) {
    if (!supported || !text) return
    const synth = window.speechSynthesis
    synth.cancel()

    const run = ++narrationCounter
    runRef.current = run
    activeNarrationId = id
    window.dispatchEvent(new CustomEvent("tamv:speech-start", { detail: id }))
    setSpeaking(mode)

    const lang = en ? "en-US" : "es-MX"
    const voice = pickVoice(lang)
    const chunks = splitNarration(text)

    const finish = () => {
      if (runRef.current !== run) return
      runRef.current = 0
      if (activeNarrationId === id) activeNarrationId = null
      setSpeaking(null)
    }

    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.lang = lang
      if (voice) utterance.voice = voice
      utterance.rate = 0.96
      utterance.pitch = 1
      if (index === chunks.length - 1) utterance.onend = finish
      utterance.onerror = (event) => {
        // "interrupted" y "canceled" son consecuencia normal de detener o reemplazar la locución.
        if (event.error === "interrupted" || event.error === "canceled") return
        synth.cancel()
        finish()
      }
      synth.speak(utterance)
    })
  }

  function stopNarration() {
    runRef.current = 0
    if (activeNarrationId === id) {
      window.speechSynthesis.cancel()
      activeNarrationId = null
    }
    setSpeaking(null)
  }

  const descriptionButtonLabel = isImage
    ? (speaking === "description"
        ? (en ? "Replay image description" : "Repetir descripción de la imagen")
        : (en ? "Listen to image description" : "Escuchar descripción de la imagen"))
    : speaking === "description"
      ? (en ? "Replay description" : "Repetir descripción")
      : guide
        ? (en ? "Listen to description" : "Escuchar descripción")
        : (en ? "Listen to section" : "Escuchar sección")

  const descriptionAria = isImage
    ? (en ? `Listen to the description of the image ${title}` : `Escuchar la descripción de la imagen ${title}`)
    : (en ? `Listen to the ${title} section description` : `Escuchar la descripción de la sección ${title}`)

  const liveMessage = !supported
    ? (en
        ? "Speech synthesis is not supported in this browser. The content remains available as text."
        : "Este navegador no admite síntesis de voz. El contenido sigue disponible como texto.")
    : speaking === "guide"
      ? (en ? "Reading the section guide aloud." : "Leyendo en voz alta la guía de la sección.")
      : speaking === "description"
        ? (isImage
            ? (en ? "Reading the image description aloud." : "Leyendo en voz alta la descripción de la imagen.")
            : (en ? "Reading section description aloud." : "Leyendo en voz alta la descripción de la sección."))
        : ""

  return (
    <div className={`section-audio-guide ${className}`.trim()} data-variant={variant}>
      <button
        type="button"
        onClick={() => startNarration("description", descriptionText)}
        disabled={!supported || !descriptionText}
        aria-label={descriptionAria}
        className="section-audio-guide-button"
      >
        <Volume2 aria-hidden="true" />
        {descriptionButtonLabel}
      </button>
      {guide && (
        <button
          type="button"
          onClick={() => startNarration("guide", guideText)}
          disabled={!supported || !guideText}
          aria-label={en ? `Listen to the ${guideLabel} guide` : `Escuchar la guía de ${guideLabel}`}
          className="section-audio-guide-button"
          data-guide="true"
        >
          <Compass aria-hidden="true" />
          {speaking === "guide"
            ? (en ? "Replay guide" : "Repetir guía")
            : (en ? "Listen to guide" : "Escuchar guía")}
        </button>
      )}
      {speaking && (
        <button
          type="button"
          onClick={stopNarration}
          className="section-audio-guide-stop"
        >
          <Square aria-hidden="true" />
          {en ? "Stop audio" : "Detener audio"}
        </button>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </span>
    </div>
  )
}
