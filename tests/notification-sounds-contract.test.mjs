import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  NOTIFICATION_SOUNDS,
  NOTIFICATION_SOUND_CATEGORIES,
  NOTIFICATION_SOUND_THROTTLE_MS,
  soundCategoryForNotificationType,
} from "../lib/notifications/sounds.ts";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  isNotificationSoundEnabled,
  parseNotificationPreferencePatch,
  preferencesFromRow,
} from "../lib/notifications/preferences.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("five distinct notification sounds are catalogued and shipped as mp3 assets", () => {
  assert.equal(NOTIFICATION_SOUND_CATEGORIES.length, 5);
  assert.equal(Object.keys(NOTIFICATION_SOUNDS).length, 5);
  const sources = new Set();
  for (const category of NOTIFICATION_SOUND_CATEGORIES) {
    const sound = NOTIFICATION_SOUNDS[category];
    assert.equal(sound.id, category);
    assert.match(sound.src, /^\/sounds\/notifications\/[a-z]+\.mp3$/);
    assert.ok(sound.label.length > 0);
    assert.ok(sound.volume > 0 && sound.volume <= 1);
    sources.add(sound.src);
    const file = fileURLToPath(new URL(`../public${sound.src}`, import.meta.url));
    assert.ok(existsSync(file), `missing ${sound.src}`);
    assert.ok(statSync(file).size > 10_000, `empty ${sound.src}`);
  }
  assert.equal(sources.size, 5);
});

test("notification types map to semantic sound categories", () => {
  assert.equal(soundCategoryForNotificationType("reply"), "mensajeria");
  assert.equal(soundCategoryForNotificationType("accepted"), "social");
  assert.equal(soundCategoryForNotificationType("moderation"), "seguridad");
  assert.equal(soundCategoryForNotificationType("report_resolved"), "sistema");
  assert.equal(soundCategoryForNotificationType("unknown"), "sistema");
});

test("sound preferences default on and can be muted per category", () => {
  assert.equal(DEFAULT_NOTIFICATION_PREFERENCES.soundEnabled, true);
  for (const category of NOTIFICATION_SOUND_CATEGORIES) {
    assert.equal(isNotificationSoundEnabled(DEFAULT_NOTIFICATION_PREFERENCES, category), true);
  }
  const muted = { ...DEFAULT_NOTIFICATION_PREFERENCES, soundSocial: false };
  assert.equal(isNotificationSoundEnabled(muted, "social"), false);
  assert.equal(isNotificationSoundEnabled(muted, "seguridad"), true);
  assert.equal(isNotificationSoundEnabled({ ...DEFAULT_NOTIFICATION_PREFERENCES, soundEnabled: false }, "seguridad"), false);
  assert.deepEqual(parseNotificationPreferencePatch({ soundEnabled: false }), { ok: true, patch: { soundEnabled: false } });
  assert.equal(parseNotificationPreferencePatch({ soundSocial: "no" }).ok, false);
  assert.equal(preferencesFromRow({ sound_seguridad: false }).soundSeguridad, false);
  assert.equal(preferencesFromRow({ sound_seguridad: null }).soundSeguridad, true);
});

test("sound engine preloads, throttles and respects preferences", () => {
  const engine = read("../lib/notifications/sound-engine.ts");
  assert.match(engine, /preloadNotificationSounds/);
  assert.match(engine, /unlockNotificationAudio/);
  assert.match(engine, /NOTIFICATION_SOUND_THROTTLE_MS/);
  assert.match(engine, /isNotificationSoundEnabled/);
  assert.match(engine, /new Audio\(/);
  assert.ok(NOTIFICATION_SOUND_THROTTLE_MS >= 400 && NOTIFICATION_SOUND_THROTTLE_MS <= 600);
});

test("sound engine preloads once, throttles per category and honors preferences", async () => {
  const played = [];
  class FakeAudio {
    constructor(src) { this.src = src; this.preload = ""; this.volume = 1; this.currentTime = 0; }
    play() { played.push({ src: this.src, volume: this.volume }); return Promise.resolve(); }
    pause() {}
  }
  globalThis.window = {};
  globalThis.Audio = FakeAudio;
  try {
    const engine = await import("../lib/notifications/sound-engine.ts");
    engine.preloadNotificationSounds();
    assert.equal(played.length, 0, "preload must not play");
    const prefs = { ...DEFAULT_NOTIFICATION_PREFERENCES };
    assert.equal(engine.playNotificationSound("social", { preferences: prefs, now: 1000 }), true);
    assert.equal(played.length, 1);
    assert.equal(played[0].src, "/sounds/notifications/social.mp3");
    assert.equal(engine.playNotificationSound("social", { preferences: prefs, now: 1200 }), false, "throttled");
    assert.equal(played.length, 1);
    assert.equal(engine.playNotificationSound("social", { preferences: prefs, now: 1600 }), true);
    assert.equal(played.length, 2);
    assert.equal(engine.playNotificationSound("seguridad", { preferences: { ...prefs, soundSeguridad: false }, now: 5000 }), false);
    assert.equal(engine.playNotificationSound("seguridad", { preferences: { ...prefs, soundEnabled: false }, now: 5000 }), false);
    assert.equal(engine.playNotificationSound("seguridad", { preferences: { ...prefs, soundEnabled: false }, force: true, now: 5000 }), true);
    assert.equal(played.at(-1).src, "/sounds/notifications/seguridad.mp3");
  } finally {
    delete globalThis.window;
    delete globalThis.Audio;
  }
});

test("migration 0057 and the preferences API persist sound preferences", () => {
  const migration = read("../migrations/0057_notification_sound_preferences.sql");
  for (const column of ["sound_enabled", "sound_social", "sound_mensajeria", "sound_sistema", "sound_economia", "sound_seguridad"]) {
    assert.match(migration, new RegExp(`ADD COLUMN IF NOT EXISTS ${column} boolean NOT NULL DEFAULT true`));
  }
  const route = read("../app/api/forum/notifications/preferences/route.ts");
  assert.match(route, /sound_enabled/);
  assert.match(route, /sound_seguridad/);
  const inbox = read("../components/forum/forum-notifications.tsx");
  assert.match(inbox, /preloadNotificationSounds/);
  assert.match(inbox, /playNotificationSound/);
  assert.match(inbox, /soundCategoryForNotificationType/);
  assert.match(inbox, /NotificationSoundSettings/);
});
