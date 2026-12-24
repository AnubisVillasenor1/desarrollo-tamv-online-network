import { readFileSync } from "node:fs";
import { parseMaestroCatalog, type MaestroCatalog } from "./catalog.ts";

let cached: MaestroCatalog | null = null;

/** Loads and validates the committed canonical Manual Maestro catalog once. */
export function loadMaestroCatalog(): MaestroCatalog {
  if (cached === null) {
    cached = parseMaestroCatalog(
      JSON.parse(readFileSync(new URL("../../config/maestro/controls.v1.json", import.meta.url), "utf8")),
    );
  }
  return cached;
}
