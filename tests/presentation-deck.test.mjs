import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  HTML_PATH,
  MARKDOWN_PATH,
  buildFacts,
  buildPresentation,
  parseScorecard,
  renderHtml,
  renderMarkdown,
} from "../scripts/build-presentation.mjs";
import { buildDeck } from "../lib/skills/packs/presentation.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

test("parseScorecard lee los cuatro estados del marcador", () => {
  const parsed = parseScorecard(read("docs/production/readiness-scorecard.md"));
  assert.ok(parsed.verified && parsed.declared && parsed.unknown && parsed.missing);
  assert.equal(parsed.verified.total, 100);
  assert.equal(
    parsed.verified.points + parsed.declared.points + parsed.unknown.points + parsed.missing.points,
    100,
  );
});

test("buildFacts sólo marca como verificado lo que tiene artefacto", () => {
  const facts = buildFacts({
    scorecardText: read("docs/production/readiness-scorecard.md"),
    deployment: JSON.parse(read("docs/production/deployment-verification.json")),
    testFiles: 87,
    packageJson: JSON.parse(read("package.json")),
  });
  const verified = facts.filter((fact) => fact.verified);
  const unverified = facts.filter((fact) => !fact.verified);
  assert.ok(verified.length >= 3);
  assert.ok(unverified.some((fact) => /GitHub Actions/.test(fact.claim)));
  assert.ok(unverified.some((fact) => /certificación externa/.test(fact.claim)));
  assert.ok(verified.every((fact) => fact.source.length > 0));
});

test("el renderizado HTML escapa contenido no confiable", () => {
  const deck = buildDeck({
    title: "TAMV",
    audience: "Consejo",
    facts: [{ claim: "<script>alert(1)</script>", source: "fuente", verified: true }],
  });
  const html = renderHtml(deck, "prueba");
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /scroll-snap-type/);
  assert.match(html, /color-scheme: light/);
  assert.match(html, /--bg:#f7f9fc/);
  assert.doesNotMatch(html, /color-scheme: dark|--bg:#0b1020/);
});

test("parseScorecard rejects missing rows, mixed denominators, and non-conserving totals", () => {
  const valid = read("docs/production/readiness-scorecard.md");
  assert.equal(parseScorecard(valid).verified.points, 65);
  assert.equal(parseScorecard(valid.replace("| Ausente | 0 / 100 | 0 % |", "")), null);
  assert.equal(parseScorecard(valid.replace("| Ausente | 0 / 100 | 0 % |", "| Ausente | 0 / 99 | 0 % |")), null);
  assert.equal(parseScorecard(valid.replace("| Ausente | 0 / 100 | 0 % |", "| Ausente | 1 / 100 | 1 % |")), null);
});

test("el Markdown conserva fuentes y declara los límites", () => {
  const deck = buildDeck({
    title: "TAMV",
    audience: "Consejo",
    facts: [
      { claim: "Hecho verificado", source: "docs/a.md", verified: true },
      { claim: "Hecho pendiente", source: "nota", verified: false },
    ],
  });
  const markdown = renderMarkdown(deck);
  assert.match(markdown, /Fuentes: docs\/a\.md/);
  assert.match(markdown, /Sin verificar: Hecho pendiente/);
  assert.match(markdown, /No es una certificación/);
});

test("la presentación versionada coincide con lo que genera el script", () => {
  const { html, markdown } = buildPresentation();
  assert.equal(read(HTML_PATH), html);
  assert.equal(read(MARKDOWN_PATH), markdown);
});
