import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { isLocalLmModel, type LocalLmModel } from "./char-lm.ts";

let cached: LocalLmModel | null | undefined;

/** Carga perezosa del artefacto entrenado; devuelve null si falta o está corrupto. */
export function loadLocalLm(): LocalLmModel | null {
  if (cached !== undefined) return cached;
  try {
    const raw = readFileSync(resolve(process.cwd(), "data/isabella/lm/model.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    cached = isLocalLmModel(parsed) ? parsed : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function clearLocalLmCache(): void {
  cached = undefined;
}
