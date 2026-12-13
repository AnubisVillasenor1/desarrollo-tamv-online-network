/**
 * Recorre todas las páginas sin parámetros y comprueba que ninguna responda 5xx.
 * Sirve para verificar la degradación sin base de datos. Sólo localhost.
 *
 *   BASE_URL=http://localhost:3000 pnpm smoke:pages
 */
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.env.BASE_URL ?? "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) {
  console.error("smoke:pages sólo se ejecuta contra localhost.");
  process.exit(1);
}

const root = fileURLToPath(new URL("../app", import.meta.url));

function routes(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return routes(path);
    if (entry.name !== "page.tsx") return [];
    const segments = relative(root, directory).split(sep).filter((part) => part && !part.startsWith("("));
    return segments.some((part) => part.startsWith("[")) ? [] : [`/${segments.join("/")}`];
  });
}

const failures = [];
const pages = routes(root).sort();
for (const page of pages) {
  try {
    const response = await fetch(new URL(page, base), { redirect: "manual", signal: AbortSignal.timeout(30_000) });
    const body = await response.text();
    // Un error capturado durante el streaming llega con 200 y esta marca.
    const broken = response.status >= 500 || /data-dgst="\d/u.test(body);
    if (broken) failures.push(`${page} → ${response.status}`);
  } catch (error) {
    failures.push(`${page} → ${error instanceof Error ? error.name : "error"}`);
  }
}

console.log(`${pages.length - failures.length}/${pages.length} páginas sin error de servidor.`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
process.exit(failures.length === 0 ? 0 : 1);
