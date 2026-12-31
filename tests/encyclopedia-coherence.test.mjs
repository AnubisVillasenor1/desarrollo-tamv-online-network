import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const dir = resolve(root, "docs/encyclopedia");
const registry = JSON.parse(readFileSync(resolve(dir, "evidence/chapter-registry.json"), "utf8"));
const readme = readFileSync(resolve(dir, "README.md"), "utf8");
const route = readFileSync(resolve(root, "app/enciclopedia/[slug]/page.tsx"), "utf8");
const library = readFileSync(resolve(root, "components/encyclopedia/encyclopedia-library.tsx"), "utf8");
const sitemap = readFileSync(resolve(root, "app/sitemap.ts"), "utf8");

test("registry lists 25 canonical chapters numbered 00 to 24 without gaps", () => {
  assert.equal(registry.canonicalCount, 25);
  assert.equal(registry.canonical.length, 25);
  registry.canonical.forEach((c, i) => assert.equal(c.number, String(i).padStart(2, "0")));
});

test("every canonical file exists and its H1 number matches the registry", () => {
  for (const c of registry.canonical) {
    const path = resolve(dir, c.file);
    assert.ok(existsSync(path), "missing " + c.file);
    const h1 = readFileSync(path, "utf8").split("\n")[0];
    assert.match(h1, new RegExp("^# " + c.number + "\\."), c.file + " H1 must start with " + c.number);
  }
});

test("README index links exactly the canonical files", () => {
  const linked = [...readme.matchAll(/^\| \[(\d{2})\. [^\]]+\]\(([^)]+\.md)\)/gm)].map((m) => m[2]);
  assert.deepEqual([...new Set(linked)].sort(), registry.canonical.map((c) => c.file).sort());
});

test("reader route, library and sitemap cover the same 25 slugs", () => {
  const slugs = [...route.matchAll(/slug: "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(slugs.length, 25);
  for (const c of registry.canonical) {
    const id = c.number;
    assert.ok(route.includes('id: "' + id + '"'), "route missing " + id);
    assert.ok(library.includes('id: "' + id + '"'), "library missing " + id);
    assert.ok(route.includes('file: "' + c.file + '"'), "route file mismatch for " + id);
  }
  assert.ok(library.includes('"17": "17-hcu-perfiles-reproducibilidad"'));
  assert.ok(sitemap.includes('"/enciclopedia/17-hcu-perfiles-reproducibilidad"'));
});

test("no document states a stale chapter count", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  for (const f of files) {
    const text = readFileSync(resolve(dir, f), "utf8");
    assert.doesNotMatch(text, /\b19 (capítulos|chapters)\b/i, f + " states 19 chapters");
    assert.doesNotMatch(text, /\b(17|18|19) (capítulos|chapters)\b/i, f + " states a stale chapter count");
  }
});

test("legacy files were retired and their full content is archived in chapter 20", () => {
  const annex = readFileSync(resolve(dir, registry.archivedIn), "utf8");
  for (const f of registry.archivedFiles) {
    assert.ok(!existsSync(resolve(dir, f)), "retired file must not remain: " + f);
    assert.ok(annex.includes("`" + f + "`"), "annex 20 must archive " + f);
  }
  assert.equal(registry.legacy.length, 0);
});

test("HCU domain counts are always qualified as historical seed or federated profile", () => {
  const offenders = [];
  for (const c of registry.canonical) {
    const lines = readFileSync(resolve(dir, c.file), "utf8").split("\n");
    lines.forEach((line, i) => {
      if (/\b(seis|6) dominios\b/i.test(line) && !/hist[oó]ric|semilla hist|hist\. ?/i.test(line)) offenders.push(c.file + ":" + (i + 1));
      if (/\b(siete|7) dominios\b/i.test(line) && /\bHCU\b/.test(line) && !/federa|sint[eé]tic|canónic|canonic|federations-v1|simulaci/i.test(line)) offenders.push(c.file + ":" + (i + 1));
    });
  }
  assert.deepEqual(offenders, []);
});
