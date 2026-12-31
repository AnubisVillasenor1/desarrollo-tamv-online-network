import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const home = await readFile(new URL("../components/tamv-institutional-site.tsx", import.meta.url), "utf8");
const consoleSource = await readFile(new URL("../components/tamv-sovereign-console.tsx", import.meta.url), "utf8");
const fingerprint = await readFile(new URL("../components/tamv-sovereign-console.tsx", import.meta.url), "utf8");
const urlTokens = (source) => source.match(/https?:\/\/[^\s"'`<>)]+/g) ?? [];
const includesUrl = (source, url) => urlTokens(source).some((href) => href.startsWith(url));

test("homepage renders one Living Atlas tree and preserves bilingual institutional chrome", () => {
  assert.match(home, /<TamvNavigationChrome locale=\{locale\} \/>/);
  assert.match(home, /<TamvSovereignConsole locale=\{locale\} \/>/);
  assert.match(home, /<TamvBuildFingerprint locale=\{locale\} \/>/);
  assert.match(home, /localizedPath\("\/proyectos", locale\)/);
  assert.match(home, /localizedPath\("\/investigacion", locale\)/);
  assert.match(home, /localizedPath\("\/guia", locale\)/);
  const hasExpectedOrcidUrl = urlTokens(home).some((candidate) => {
    try {
      const parsed = new URL(candidate);
      return parsed.hostname === "orcid.org" && parsed.pathname === "/0009-0008-5050-1539";
    } catch {
      return false;
    }
  });
  assert.ok(hasExpectedOrcidUrl);
  const hasExpectedIsniUrl = (home.match(/https?:\/\/[^\s"'`<>()]+/g) ?? []).some((candidate) => {
    try {
      const parsed = new URL(candidate);
      return parsed.hostname === "isni.org" && parsed.pathname === "/isni/0000000531699229";
    } catch {
      return false;
    }
  });
  assert.ok(hasExpectedIsniUrl);
  assert.match(home, /mailto:anubiscastillo@visitarealdelmonte\.online/);
});

test("legacy landing-page body is not rendered beside the new console", () => {
  assert.doesNotMatch(home, /<section className="hero-section"/);
  assert.doesNotMatch(home, /<TamvSiteGuide/);
  assert.doesNotMatch(home, /<HomeVisualBand/);
  assert.match(consoleSource, /className="sovereign-hero" id="consola-soberana"/);
  assert.doesNotMatch(consoleSource, /id="inicio"/);
  assert.equal((home.match(/id="inicio"/g) ?? []).length, 0);
  assert.match(consoleSource, /id="contacto"/);
  assert.match(fingerprint, /sovereign-footer-integrity container" id="contacto"/);
});

test("page metadata identifies the institutional product in Spanish and English", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /TAMV — Learn, research and create together/);
  assert.match(page, /TAMV — Aprende, investiga y crea en comunidad/);
});
