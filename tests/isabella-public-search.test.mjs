import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("public corpus search exists as a bounded, same-origin, rate-limited POST route", () => {
  assert.ok(existsSync(new URL("../app/api/isabella/search/route.ts", import.meta.url)));
  const route = read("app/api/isabella/search/route.ts");
  assert.match(route, /isSameOriginRequest\(request\)/);
  assert.match(route, /enforcePublicRateLimit\(request/);
  assert.match(route, /scope: "isabella-search"/);
  assert.match(route, /readJsonBody\(request, 8_192\)/);
  assert.match(route, /\.strict\(\)/);
  // Fail-closed without the corpus, and no external model/session dependency.
  assert.match(route, /loadCorpus\(\)/);
  assert.match(route, /searchCorpus\(corpus/);
  assert.doesNotMatch(route, /auth\.api\.getSession/);
  assert.doesNotMatch(route, /chatWithModel|loadModelConfig|TAMV_ISABELLA_MODEL/);
});

test("public corpus search widget is wired to the route and offers speech playback", () => {
  const widget = read("components/isabella/isabella-search.tsx");
  assert.match(widget, /\/api\/isabella\/search/);
  assert.match(widget, /ListenButton/);
  assert.match(widget, /credentials: "same-origin"/);
  assert.doesNotMatch(widget, /\.mp3|\.wav|\.ogg/);
  const page = read("app/isabella/page.tsx");
  assert.match(page, /<IsabellaSearch locale=\{locale\} \/>/);
});

test("Isabella console reads assistant replies aloud with browser speech", () => {
  const consoleComponent = read("components/isabella/isabella-console.tsx");
  assert.match(consoleComponent, /import \{ ListenButton \}/);
  assert.match(consoleComponent, /item\.role === "assistant" && \(/);
  assert.match(consoleComponent, /<ListenButton/);
});

test("HCU page degrades to the declared federation model when the database is unavailable", () => {
  const page = read("app/hcu/page.tsx");
  assert.match(page, /getPublicHcuGraph\(\)\.catch\(\(\) => null\)/);
  assert.match(page, /getServerSession\(\)\.catch\(\(\) => null\)/);
  assert.match(page, /getHcuFederationModel\(\)/);
  assert.match(page, /usingDeclaredFallback/);
  assert.match(page, /synthetic hypotheses, not observations/);
});
