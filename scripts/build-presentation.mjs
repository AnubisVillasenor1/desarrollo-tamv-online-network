#!/usr/bin/env node
/**
 * Genera el guion ejecutivo de TAMV a partir de artefactos verificables.
 *
 * Adopta el método del skill `pptx` (entender el material → planear narrativa →
 * páginas con fuente → marcar lo no verificado) sin depender de su motor MCP.
 * La salida es HTML autocontenido y Markdown, no un .pptx: así el contenido es
 * reproducible, revisable en diff y no exige binarios externos.
 *
 * Uso:
 *   node --experimental-strip-types scripts/build-presentation.mjs
 *   node --experimental-strip-types scripts/build-presentation.mjs --check
 *   node --experimental-strip-types scripts/build-presentation.mjs --json
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { buildDeck } from "../lib/skills/packs/presentation.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
export const HTML_PATH = "docs/presentation/tamv-executive-brief.html";
export const MARKDOWN_PATH = "docs/presentation/tamv-executive-brief.md";

const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null);

export function parseScorecard(text) {
  if (typeof text !== "string" || text.length === 0) return null;

  const labels = {
    verified: "Verificado en el repositorio",
    declared: "Declarado, sin ejecución comprobable",
    unknown: "Desconocido: requiere sistema vivo",
    missing: "Ausente",
  };
  const lines = text.split(/\r?\n/u).map((line) => line.trim());
  const result = {};

  for (const [key, label] of Object.entries(labels)) {
    const line = lines.find((candidate) => candidate.split("|").map((column) => column.trim())[1] === label);
    if (!line) return null;

    const columns = line.split("|").map((column) => column.trim());
    const match = /^(\d+)\s*\/\s*(\d+)$/u.exec(columns[2] ?? "");
    if (!match) return null;

    const points = Number(match[1]);
    const total = Number(match[2]);
    if (!Number.isSafeInteger(points) || !Number.isSafeInteger(total) || total < 1 || points < 0 || points > total) {
      return null;
    }
    result[key] = { points, total };
  }

  const rows = Object.values(result);
  const expectedTotal = result.verified.total;
  if (rows.some((row) => row.total !== expectedTotal) ||
      rows.reduce((sum, row) => sum + row.points, 0) !== expectedTotal) {
    return null;
  }
  return result;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildFacts({ scorecardText, deployment, testFiles, packageJson }) {
  const facts = [];
  const scorecard = scorecardText ? parseScorecard(scorecardText) : null;
  if (scorecardText && !scorecard) {
    throw new TypeError("El marcador de preparación está incompleto o sus puntos no suman el total declarado.");
  }

  if (scorecard) {
    const total = scorecard.verified.total;
    const pct = (value) => {
      if (!Number.isSafeInteger(value) || total < 1 || value < 0 || value > total) {
        throw new RangeError("El marcador contiene un numerador o denominador inválido.");
      }
      return `${(Math.round((value / total) * 1000) / 10).toString().replace(".", ",")} %`;
    };
    facts.push({
      claim: `Marcador de preparación: ${pct(scorecard.verified.points)} verificado, ${pct(
        scorecard.verified.points + scorecard.declared.points,
      )} techo condicional y ${pct(scorecard.unknown.points)} pendiente de sistemas vivos.`,
      source: "docs/production/readiness-scorecard.md",
      verified: true,
    });
  }

  if (deployment?.summary?.ok === true) {
    facts.push({
      claim: `Observación HTTP histórica: ${deployment.baseUrl} servía el commit ${String(
        deployment.expectedCommit,
      ).slice(0, 7)}; esta evidencia no acredita el commit candidato actual.`,
      source: "docs/production/deployment-verification.json",
      verified: true,
    });
    facts.push({
      claim: `${deployment.summary.passed} de ${deployment.summary.total} comprobaciones HTTP aprobaron el ${deployment.generatedAt}; es una observación puntual, no una validación del HEAD actual.`,
      source: "docs/production/deployment-verification.json",
      verified: true,
    });
  }

  if (Number.isInteger(testFiles) && testFiles > 0) {
    facts.push({
      claim: `${testFiles} archivos de prueba automatizados en el repositorio.`,
      source: "tests/",
      verified: true,
    });
  }

  if (packageJson?.version) {
    facts.push({
      claim: `Versión declarada del paquete: ${packageJson.version}, con Node ${packageJson.engines?.node ?? "sin declarar"}.`,
      source: "package.json",
      verified: true,
    });
  }

  facts.push({
    claim: "El resultado remoto de GitHub Actions del commit candidato se mantiene pendiente de verificación en el proveedor.",
    source: "docs/production/readiness-scorecard.md",
    verified: false,
  });
  facts.push({
    claim: "El repositorio no contiene evidencia versionada suficiente para afirmar una certificación externa vigente de WEF, OSF, ISNI, ROR, Zenodo, DOAJ o revisión por pares.",
    source: "docs/security/release-readiness.md",
    verified: false,
  });

  return facts;
}

export function renderMarkdown(deck) {
  const lines = [`# ${deck.title}`, "", `Audiencia: ${deck.audience}`, ""];
  for (const slide of deck.slides) {
    lines.push(`## ${slide.title}`, "");
    for (const bullet of slide.bullets) lines.push(`- ${bullet}`);
    if (slide.sources.length > 0) lines.push("", `Fuentes: ${slide.sources.join(", ")}`);
    lines.push("");
  }
  lines.push(
    "> Generado desde artefactos del repositorio. No es una certificación, no valida producción y no sustituye la verificación en un entorno vivo.",
    "",
  );
  return `${lines.join("\n")}\n`;
}

export function renderHtml(deck, generatedFrom) {
  const slides = deck.slides
    .map(
      (slide) => `      <section class="slide" id="slide-${slide.index + 1}">
        <p class="eyebrow">${escapeHtml(deck.title)} · ${slide.index + 1}/${deck.slides.length}</p>
        <h2>${escapeHtml(slide.title)}</h2>
        <ul>
${slide.bullets.map((bullet) => `          <li>${escapeHtml(bullet)}</li>`).join("\n")}
        </ul>
${slide.sources.length > 0 ? `        <p class="sources">Fuentes: ${slide.sources.map(escapeHtml).join(" · ")}</p>` : ""}
      </section>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="scripts/build-presentation.mjs">
  <meta name="tamv:source" content="${escapeHtml(generatedFrom)}">
  <title>${escapeHtml(deck.title)} — guion ejecutivo</title>
  <style>
    :root { color-scheme: light; --bg:#f7f9fc; --surface:#ffffff; --fg:#14243a; --muted:#56657a; --accent:#1759a8; --line:#d9e2ed; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--fg); font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }
    main { scroll-snap-type: y mandatory; height: 100vh; overflow-y: auto; }
    .slide { scroll-snap-align: start; min-height: 100vh; padding: 8vh 8vw; display: flex; flex-direction: column; justify-content: center; background: linear-gradient(135deg, var(--surface) 0%, #f0f4fa 100%); border-bottom: 1px solid var(--line); }
    .eyebrow { color: var(--accent); text-transform: uppercase; letter-spacing: .14em; font-size: .8rem; font-weight: 700; margin: 0 0 1.2rem; }
    h2 { font-size: clamp(1.8rem, 4vw, 3.2rem); margin: 0 0 2rem; line-height: 1.15; max-width: 22ch; }
    ul { margin: 0; padding-left: 1.2rem; display: grid; gap: .9rem; max-width: 70ch; }
    li { font-size: clamp(1rem, 1.6vw, 1.35rem); line-height: 1.5; }
    .sources { color: var(--muted); font-size: .9rem; margin-top: 2.2rem; }
    footer { padding: 2rem 8vw 3rem; color: var(--muted); font-size: .85rem; }
    @media print { main { height: auto; overflow: visible; } .slide { min-height: auto; page-break-after: always; } }
  </style>
</head>
<body>
  <main>
${slides}
  </main>
  <footer>Generado desde artefactos del repositorio. No es una certificación, no valida producción y no sustituye la verificación en un entorno vivo.</footer>
</body>
</html>
`;
}

export function buildPresentation() {
  const scorecardText = read("docs/production/readiness-scorecard.md");
  const deploymentText = read("docs/production/deployment-verification.json");
  let deployment = null;
  if (deploymentText) {
    try {
      deployment = JSON.parse(deploymentText);
    } catch {
      deployment = null;
    }
  }
  const packageJson = JSON.parse(read("package.json") ?? "{}");
  const testDir = join(root, "tests");
  const testFiles = existsSync(testDir)
    ? readdirSync(testDir).filter((name) => name.endsWith(".test.mjs")).length
    : 0;

  const facts = buildFacts({ scorecardText, deployment, testFiles, packageJson });
  const deck = buildDeck({
    title: "TAMV Online Network — informe ejecutivo verificable",
    audience: "Consejo Latinoamericano de Ética, Tecnología e IA",
    facts,
  });
  const generatedFrom = [
    "docs/production/readiness-scorecard.md",
    deployment ? "docs/production/deployment-verification.json" : null,
    "package.json",
    "tests/",
  ]
    .filter(Boolean)
    .join(", ");

  return { deck, facts, markdown: renderMarkdown(deck), html: renderHtml(deck, generatedFrom) };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const { deck, facts, markdown, html } = buildPresentation();

  if (args.has("--json")) {
    process.stdout.write(`${JSON.stringify({ deck, facts }, null, 2)}\n`);
    return;
  }

  if (args.has("--check")) {
    const currentHtml = read(HTML_PATH);
    const currentMarkdown = read(MARKDOWN_PATH);
    if (currentHtml !== html || currentMarkdown !== markdown) {
      process.stderr.write("La presentación está desactualizada. Ejecuta: pnpm presentation:build\n");
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`Presentación actualizada: ${deck.slides.length} páginas, ${facts.length} hechos.\n`);
    return;
  }

  mkdirSync(join(root, "docs", "presentation"), { recursive: true });
  writeFileSync(join(root, HTML_PATH), html, "utf8");
  writeFileSync(join(root, MARKDOWN_PATH), markdown, "utf8");
  process.stdout.write(`Presentación escrita: ${HTML_PATH} y ${MARKDOWN_PATH} (${deck.slides.length} páginas).\n`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
