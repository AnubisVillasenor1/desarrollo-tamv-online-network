"use client";

import { Volume2 } from "lucide-react";
import type { NotificationPreferences } from "@/lib/notifications/preferences";
import { playNotificationSound } from "@/lib/notifications/sound-engine";
import {
  NOTIFICATION_SOUNDS,
  NOTIFICATION_SOUND_CATEGORIES,
  type NotificationSoundCategory,
} from "@/lib/notifications/sounds";

const SOUND_PREFERENCE_KEY: Readonly<Record<NotificationSoundCategory, keyof NotificationPreferences>> = {
  social: "soundSocial",
  mensajeria: "soundMensajeria",
  sistema: "soundSistema",
  economia: "soundEconomia",
  seguridad: "soundSeguridad",
};

type Props = {
  preferences: NotificationPreferences;
  disabled: boolean;
  onToggle: (key: keyof NotificationPreferences, value: boolean) => void;
};

/** Interruptor general y mute por categoría; cada fila permite escuchar su sonido. */
export function NotificationSoundSettings({ preferences, disabled, onToggle }: Props) {
  return (
    <fieldset className="mt-4 border-t border-border pt-3" disabled={disabled}>
      <legend className="text-sm font-semibold">Sonidos de notificación</legend>
      <label className="mt-2 flex items-center justify-between gap-3 text-sm">
        <span>Sonidos en la plataforma</span>
        <input
          type="checkbox"
          checked={preferences.soundEnabled}
          onChange={(event) => onToggle("soundEnabled", event.target.checked)}
        />
      </label>
      <ul className="mt-2 space-y-2">
        {NOTIFICATION_SOUND_CATEGORIES.map((category) => {
          const sound = NOTIFICATION_SOUNDS[category];
          const key = SOUND_PREFERENCE_KEY[category];
          return (
            <li key={category} className="flex items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={preferences[key]}
                  disabled={!preferences.soundEnabled}
                  onChange={(event) => onToggle(key, event.target.checked)}
                />
                <span>{sound.label}</span>
              </label>
              <button
                type="button"
                onClick={() => playNotificationSound(category, { force: true })}
                className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
                aria-label={`Probar sonido ${sound.label}`}
              >
                <Volume2 size={14} aria-hidden="true" /> Probar
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Cada categoría tiene su propio sonido. Silencia las que no quieras oír.
      </p>
    </fieldset>
  );
}
