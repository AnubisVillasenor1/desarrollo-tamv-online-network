import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const guide = readFileSync("app/guia/page.tsx", "utf8");
const navigation = readFileSync("lib/navigation.ts", "utf8");
const shell = readFileSync("components/tamv-app-shell.tsx", "utf8");
const home = readFileSync("components/tamv-institutional-site.tsx", "utf8");
const sitemap = readFileSync("app/sitemap.ts", "utf8");
const css = readFileSync("app/globals.css", "utf8");
const siteGuide = readFileSync("components/tamv-site-guide.tsx", "utf8");

test("TAMV guide explains the initiative, gives a practical route, and preserves evidence boundaries", () => {
  for (const heading of [
    "WHAT IT IS",
    "HOW TO USE IT",
    "READ STATUS RESPONSIBLY",
    "CONTINUE",
  ]) assert.ok(guide.includes(heading), `missing guide section: ${heading}`);

  // The practical route itself is TamvSiteGuide, connected on /guia
  // (it replaced the duplicated destination cards that lived in the page).
  assert.match(guide, /<TamvSiteGuide locale=\{locale\} \/>/);
  assert.doesNotMatch(guide, /tamv-guide-cards|getGuideCards/);
  for (const route of [
    'localizedPath("/proyectos", locale)',
    'localizedPath("/hcu", locale)',
    'localizedPath("/fuentes", locale)',
    'localizedPath("/comunidad", locale)',
  ]) assert.ok(siteGuide.includes(route), `missing guide destination: ${route}`);
  assert.match(siteGuide, /does not imply formal affiliation/);
  assert.match(guide, /localizedPath\("\/desarrolladores", locale\)/);

  assert.match(siteGuide, /no garantiza aceptación|not a promise of acceptance/i);
  assert.match(guide, /no demuestra|does not prove/i);
  assert.match(guide, /TAMV es una iniciativa mexicana independiente|TAMV Online Network is an independent Mexican initiative/i);
});

test("tutorial is reachable from the primary navigation, home, shared footer and sitemap", () => {
  assert.match(navigation, /href: "\/guia"/);
  assert.match(navigation, /href: "\/ecosistema"/);
  assert.match(home, /<TamvNavigationChrome locale=\{locale\} \/>/);
  assert.match(home, /<TamvSovereignConsole locale={locale} \/>/);
  assert.match(shell, /localizedPath\("\/guia", locale\)/);
  assert.match(sitemap, /"\/guia"/);
});

test("the readability pass uses a larger base font and light button surfaces with dark text", () => {
  assert.match(css, /body \{\n {2}color: #142a3b;\n {2}font-size: 16px;/);
  assert.match(css, /\.button-copper, \.button-copper:visited \{\n {2}border-color: #b98b6c;\n {2}background: #f3e5da;\n {2}color: #142a3b;/);
  assert.match(css, /\.button-outline-light, \.button-outline-dark \{\n {2}border: 1px solid #9eafb6;\n {2}background: #fffefa;\n {2}color: #142a3b;/);
  assert.match(css, /\.tamv-support-link--inline \{\n {2}border-color: #b8c4c8;\n {2}background: #fffefa;\n {2}color: #142a3b;/);
});
