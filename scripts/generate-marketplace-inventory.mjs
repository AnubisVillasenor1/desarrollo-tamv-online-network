#!/usr/bin/env node
/**
 * Genera `lib/marketplace/generated-inventory.json` desde el filesystem real:
 *  - skills de `.agents/skills` y `.claude/skills` (deduplicadas por nombre;
 *    se registra en qué espejos existe cada una),
 *  - grupos de rutas API de `app/api/**` (conteo y patrones por grupo).
 *
 * Determinista: sin marcas de tiempo. Ejecutar tras añadir/quitar skills o
 * rutas API: `node scripts/generate-marketplace-inventory.mjs`.
 * El test `tests/marketplace-catalog.test.mjs` verifica que el JSON coincide
 * con el filesystem; si difiere, el test falla y pide regenerar.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const INVENTORY_PATH = path.join(root, "lib/marketplace/generated-inventory.json");

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---/);
  const fields = {};
  if (!match) return fields;
  let inMetadata = false;
  let lastKey = null;
  for (const line of match[1].split("\n")) {
    if (/^metadata:\s*$/.test(line)) { inMetadata = true; lastKey = null; continue; }
    const top = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    const nested = line.match(/^\s+([A-Za-z_-]+):\s*(.*)$/);
    if (top && !line.startsWith(" ")) {
      inMetadata = false;
      lastKey = top[1];
      fields[top[1]] = top[2].trim().replace(/^["']|["']$/g, "");
    } else if (nested && inMetadata) {
      lastKey = null;
      fields[`metadata.${nested[1]}`] = nested[2].trim().replace(/^["']|["']$/g, "");
    } else if (lastKey && /^\s+\S/.test(line)) {
      // Valor YAML plegado multilínea (p. ej. description: en varias líneas
      // indentadas): se une con un espacio, sin inventar texto.
      fields[lastKey] = `${fields[lastKey]} ${line.trim()}`.trim();
    }
  }
  return fields;
}

export async function scanCreatorSkills(base = root) {
  const mirrors = [".agents/skills", ".claude/skills"];
  const byName = new Map();
  for (const mirror of mirrors) {
    const dir = path.join(base, mirror);
    if (!existsSync(dir)) continue;
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const skillFile = path.join(dir, entry.name, "SKILL.md");
      if (!existsSync(skillFile)) continue;
      const fields = parseFrontmatter(await readFile(skillFile, "utf8"));
      const name = fields.name || entry.name;
      const existing = byName.get(name);
      if (existing) {
        existing.mirrors.push(mirror);
      } else {
        byName.set(name, {
          name,
          description: fields.description || "",
          license: fields.license || null,
          version: fields["metadata.version"] || null,
          pack: fields["metadata.pack"] || null,
          mirrors: [mirror],
          sourcePath: `${mirror}/${entry.name}/SKILL.md`,
        });
      }
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function walkRouteFiles(dir, base = root, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walkRouteFiles(full, base, acc);
    else if (entry.name === "route.ts") acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

export async function scanApiGroups(base = root) {
  const files = (await walkRouteFiles(path.join(base, "app/api"), base)).sort();
  const groups = new Map();
  for (const file of files) {
    // app/api/<seg>/... o app/api/v1/<seg>/... -> grupo "v1/<seg>" / "<seg>"
    const segments = file.replace(/^app\/api\//, "").replace(/\/route\.ts$/, "").split("/");
    const group = (segments[0] === "v1" || segments[0] === "v2") && segments[1]
      ? `${segments[0]}/${segments[1]}`
      : segments[0];
    const pattern = `/api/${segments.join("/")}`;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(pattern);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, routes]) => ({ group, routeCount: routes.length, routes: routes.sort() }));
}

export async function buildInventory(base = root) {
  const [creatorSkills, apiGroups] = await Promise.all([scanCreatorSkills(base), scanApiGroups(base)]);
  return {
    generatedBy: "scripts/generate-marketplace-inventory.mjs",
    sources: [".agents/skills", ".claude/skills", "app/api"],
    creatorSkills,
    apiGroups,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const inventory = await buildInventory();
  await writeFile(INVENTORY_PATH, `${JSON.stringify(inventory, null, 2)}\n`, "utf8");
  const routes = inventory.apiGroups.reduce((sum, group) => sum + group.routeCount, 0);
  console.log(`marketplace inventory: ${inventory.creatorSkills.length} creator skills, ${inventory.apiGroups.length} API groups, ${routes} routes -> lib/marketplace/generated-inventory.json`);
}
