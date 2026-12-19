"use client"

import { isNotificationSoundEnabled, type NotificationPreferences } from "./preferences.ts"
import {
  NOTIFICATION_SOUNDS,
  NOTIFICATION_SOUND_THROTTLE_MS,
  NOTIFICATION_SOUND_CATEGORIES,
  type NotificationSoundCategory,
} from "./sounds.ts"

const audioCache = new Map<NotificationSoundCategory, HTMLAudioElement>()
const lastPlayedAt = new Map<NotificationSoundCategory, number>()
let unlocked = false

function getAudio(category: NotificationSoundCategory): HTMLAudioElement | null {
  if (typeof window === "undefined") return null
  const cached = audioCache.get(category)
  if (cached) return cached
  const definition = NOTIFICATION_SOUNDS[category]
  const audio = new Audio(definition.src)
  audio.preload = "auto"
  audio.volume = definition.volume
  audioCache.set(category, audio)
  return audio
}

/** Precarga los cinco sonidos una sola vez, sin reproducirlos. */
export function preloadNotificationSounds(): void {
  if (typeof window === "undefined") return
  for (const category of NOTIFICATION_SOUND_CATEGORIES) getAudio(category)
}

/**
 * Los navegadores bloquean el autoplay hasta el primer gesto del usuario.
 * Reproducir en silencio una vez tras ese gesto deja los audios listos para
 * sonar cuando llegue una notificación.
 */
export function unlockNotificationAudio(): void {
  if (typeof window === "undefined" || unlocked) return
  unlocked = true
  for (const category of NOTIFICATION_SOUND_CATEGORIES) {
    const audio = getAudio(category)
    if (!audio) continue
    const previousVolume = audio.volume
    audio.volume = 0
    const playPromise = audio.play()
    if (playPromise) {
      playPromise
        .then(() => {
          audio.pause()
          audio.currentTime = 0
          audio.volume = previousVolume
        })
        .catch(() => {
          audio.volume = previousVolume
        })
    } else {
      audio.pause()
      audio.currentTime = 0
      audio.volume = previousVolume
    }
  }
}

export type PlayNotificationSoundOptions = {
  preferences?: NotificationPreferences | null
  /** Ignora preferencias y throttle (vista previa desde ajustes). */
  force?: boolean
  now?: number
}

/**
 * Reproduce el sonido de una categoría. Devuelve false si las preferencias lo
 * silencian, si se está dentro de la ventana de throttle o si el navegador
 * bloquea la reproducción.
 */
export function playNotificationSound(
  category: NotificationSoundCategory,
  options: PlayNotificationSoundOptions = {},
): boolean {
  if (typeof window === "undefined") return false
  const { preferences, force = false, now = Date.now() } = options
  if (!force && preferences && !isNotificationSoundEnabled(preferences, category)) return false
  const last = lastPlayedAt.get(category) ?? 0
  if (!force && now - last < NOTIFICATION_SOUND_THROTTLE_MS) return false
  const audio = getAudio(category)
  if (!audio) return false
  lastPlayedAt.set(category, now)
  try {
    audio.currentTime = 0
    const playPromise = audio.play()
    if (playPromise) playPromise.catch(() => undefined)
  } catch {
    return false
  }
  return true
}
