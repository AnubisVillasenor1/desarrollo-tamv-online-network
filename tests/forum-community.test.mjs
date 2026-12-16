import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { computeForumLevel, forumCapabilities, TRUST_THRESHOLDS } from "../lib/forum/trust.ts";
import { contentSha256, countLinks, formatCitation, parseTags, parseTopicMetadata } from "../lib/forum/content.ts";

const base = { role: "member", silencedUntil: null, accountAgeDays: 0, visiblePosts: 0, likesReceived: 0, recentModerationActions: 0 };
const now = Date.parse("2026-12-10T12:00:00Z");
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("el nivel sólo sube con antigüedad y actividad reales", () => {
  assert.equal(computeForumLevel(base, now), "new");
  assert.equal(computeForumLevel({ ...base, accountAgeDays: 400 }, now), "new");
  assert.equal(computeForumLevel({ ...base, ...TRUST_THRESHOLDS.member }, now), "member");
  assert.equal(computeForumLevel({ ...base, ...TRUST_THRESHOLDS.trusted }, now), "trusted");
  assert.equal(computeForumLevel({ ...base, ...TRUST_THRESHOLDS.trusted, recentModerationActions: 1 }, now), "member");
});

test("el silencio vence solo y no afecta a moderación", () => {
  assert.equal(computeForumLevel({ ...base, silencedUntil: "2026-12-11T00:00:00Z" }, now), "silenced");
  assert.equal(computeForumLevel({ ...base, silencedUntil: "2026-12-09T00:00:00Z" }, now), "new");
  assert.equal(computeForumLevel({ ...base, role: "editor", silencedUntil: "2026-12-11T00:00:00Z" }, now), "staff");
});

test("matriz de permisos conserva los límites base publicados", () => {
  const fresh = forumCapabilities("new");
  assert.deepEqual([fresh.topicsPerHour, fresh.repliesPerHour, fresh.publishPublication, fresh.publishAnnouncement], [5, 20, false, false]);
  assert.equal(forumCapabilities("silenced").write, false);
  assert.equal(forumCapabilities("staff", "reviewer").sanction, false);
  assert.equal(forumCapabilities("staff", "admin").sanction, true);
});

test("etiquetas, licencia, DOI, evento y encuesta se validan", () => {
  assert.deepEqual(parseTags(["Ciencia Abierta", "ciencia-abierta", "México"]).value, ["ciencia-abierta", "mexico"]);
  assert.equal(parseTags(["<script>"]).ok, false);
  assert.equal(parseTopicMetadata({ kind: "publication" }).ok, false);
  assert.equal(parseTopicMetadata({ externalDoi: "no-es-doi" }).ok, false);
  assert.equal(parseTopicMetadata({ externalDoi: "https://doi.org/10.5281/zenodo.123" }).value.externalDoi, "10.5281/zenodo.123");
  assert.equal(parseTopicMetadata({ kind: "event", eventStartsAt: "2020-01-01T00:00:00Z" }, now).ok, false);
  assert.equal(parseTopicMetadata({ kind: "event", eventStartsAt: "2027-01-01T00:00:00Z", eventUrl: "http://a.example" }, now).ok, false);
  assert.equal(parseTopicMetadata({ pollOptions: ["una"] }).ok, false);
});

test("la huella depende del texto exacto y la cita no inventa DOI", () => {
  assert.equal(contentSha256("a", "b"), contentSha256("a", "b"));
  assert.notEqual(contentSha256("a", "b"), contentSha256("a", "b "));
  assert.equal(countLinks("ver https://a.example y www.b.example"), 2);
  const source = { id: "12345678-aaaa", title: "Título {x}", authorName: "Autora", createdAt: "2026-12-01T00:00:00Z", updatedAt: null, version: 2, license: "CC-BY-4.0", externalDoi: null, contentSha256: "f".repeat(64), url: "https://tamv.example/foro/1" };
  for (const format of ["text", "bibtex", "csl"]) assert.doesNotMatch(formatCitation(source, format).body, /doi/i);
  assert.match(formatCitation(source, "bibtex").body, /Título \\\{x\\\}/);
});

test("la migración 0031 es aditiva", () => {
  const sql = read("migrations/0031_forum_community_features.sql");
  assert.doesNotMatch(sql, /\bDROP\s+(TABLE|COLUMN)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
});

test("el bootstrap delega al migrador canónico y protege el estado preexistente con comprobación transaccional", () => {
  const bootstrap = read("scripts/db-bootstrap.mjs");
  const runner = read("scripts/db-migrate.mjs");
  assert.match(bootstrap, /db-migrate\.mjs/u);
  assert.match(bootstrap, /--bootstrap-only/u);
  assert.match(bootstrap, /--plan-digest/u);
  assert.match(bootstrap, /Plan digest/u);
  assert.match(runner, /to_regclass/u);
  assert.match(runner, /information_schema\.tables/u);
  assert.match(runner, /bootstrapOnly && baselineMode !== "bootstrap"/u);
  assert.match(runner, /BEGIN/u);
  assert.match(runner, /ROLLBACK/u);
  assert.match(runner, /untracked-existing-schema/u);
});

test("la prueba de extremo a extremo sólo admite hosts locales", () => {
  assert.match(read("scripts/smoke-forum.mjs"), /LOCAL\.has\(new URL\(databaseUrl\)\.hostname\)/);
});
