/**
 * Genera la tabla de funciones del README desde data/production/functional-status.json.
 *
 *   node scripts/functional-status.mjs --write   actualiza el README
 *   node scripts/functional-status.mjs --check   falla si está desactualizado
 */
import { readFileSync, writeFileSync } from "node:fs";

const START = "<!-- functional-status:start -->";
const END = "<!-- functional-status:end -->";
const root = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

export function summarize(registry) {
  const total = registry.functions.length;
  const count = (level) => registry.functions.filter((item) => item.level === level).length;
  const percent = (value) => Math.round((value / total) * 100);
  const levels = Object.keys(registry.levels).map((level) => ({ level, count: count(level), percent: percent(count(level)) }));
  const built = count("e2e") + count("tested") + count("external");
  return { total, levels, e2ePercent: percent(count("e2e")), builtPercent: percent(built), built };
}

export function render(registry, eol = "\n") {
  const { total, levels, e2ePercent, builtPercent, built } = summarize(registry);
  const lines = [
    START,
    `Corte documental ${registry.reviewedAt}. **${total} funciones registradas**: ${built} construidas según el inventario (**${builtPercent} %**), de ellas ${levels[0].count} comprobadas en un servidor local (**${e2ePercent} %** del total). El conteo no está ponderado por tamaño ni importancia y no mide por sí solo el estado de producción.`,
    "",
    "| Estado | Funciones | % del inventario |",
    "|---|---:|---:|",
    ...levels.map((item) => `| ${registry.levels[item.level]} | ${item.count} | ${item.percent} % |`),
    "",
    "| Área | Función | Estado | Evidencia |",
    "|---|---|---|---|",
    ...registry.functions.map((item) => `| ${item.area} | ${item.name} | ${registry.levels[item.level]} | \`${item.evidence}\` |`),
    END,
  ];
  return lines.join(eol);
}

export function apply(readme, registry) {
  const from = readme.indexOf(START);
  const to = readme.indexOf(END);
  if (from < 0 || to < from) throw new Error("El README no tiene los marcadores de estado funcional.");
  const eol = readme.includes("\r\n") ? "\r\n" : "\n";
  return readme.slice(0, from) + render(registry, eol) + readme.slice(to + END.length);
}

if (process.argv[1]?.endsWith("functional-status.mjs")) {
  const registry = JSON.parse(read("data/production/functional-status.json"));
  const readme = read("README.md");
  const next = apply(readme, registry);
  if (process.argv.includes("--write")) writeFileSync(new URL("README.md", root), next);
  else if (next !== readme) {
    console.error("README desactualizado: ejecuta pnpm status:functions.");
    process.exit(1);
  }
  console.log(JSON.stringify(summarize(registry)));
}
