import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  anchorEvents,
  cursorToMs,
  heatByNode,
  rawNodeId,
  safeInternalHref,
  sanitizeActivityEvents,
  timelineBuckets,
  tokenize,
  unitHash,
} from "../lib/hcu/activity.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const DAY = 86_400_000;
const NOW = Date.parse("2026-12-17T12:00:00Z");

const graph = {
  domains: [
    { id: "public:d-sec", nameEs: "Seguridad", nameEn: "Security", descriptionEs: "Ciberseguridad y defensa", descriptionEn: "Cybersecurity and defense" },
    { id: "public:d-ia", nameEs: "Inteligencia", nameEn: "Intelligence", descriptionEs: "Modelos de aprendizaje", descriptionEn: "Learning models" },
  ],
  atoms: [
    { id: "public:cc", domainId: "public:d-sec", nameEs: "Ciberseguridad", nameEn: "Cybersecurity", descriptionEs: "Protección de sistemas digitales", descriptionEn: "Protection of digital systems" },
    { id: "public:ia", domainId: "public:d-ia", nameEs: "IA Generativa", nameEn: "Generative AI", descriptionEs: "Modelos generativos de lenguaje", descriptionEn: "Generative language models" },
    { id: "federation:cc", domainId: "federation:d-sec", nameEs: "Ciberseguridad federada", nameEn: "Federated cybersecurity", descriptionEs: "", descriptionEn: "" },
  ],
};

const event = (over) => ({ id: "e1", source: "tamv", kind: "forum", at: new Date(NOW - DAY).toISOString(), titleEs: "Foro", titleEn: "Forum", ...over });

test("tokenize ignora acentos, mayúsculas, palabras vacías y términos cortos", () => {
  const tokens = tokenize("La Ciberseguridad de los Sistemas, con IA");
  assert.ok(tokens.includes("ciberseguridad".slice(0, 13)));
  assert.ok(tokens.includes("sistemas".slice(0, 7)));
  assert.ok(!tokens.includes("con"));
  assert.ok(!tokens.includes("ia"));
});

test("rawNodeId quita sólo los prefijos de perfil conocidos", () => {
  assert.equal(rawNodeId("public:cc"), "cc");
  assert.equal(rawNodeId("federation:cc"), "cc");
  assert.equal(rawNodeId("otro:cc"), "otro:cc");
});

test("anclaje explícito: el átomo nombrado gana y el perfil público prevalece", () => {
  const [anchored] = anchorEvents([event({ atomIds: ["cc"], titleEs: "Cualquier cosa" })], graph);
  assert.equal(anchored.anchor, "explicit");
  assert.equal(anchored.atomId, "public:cc");
  assert.equal(anchored.domainId, "public:d-sec");
});

test("anclaje léxico: coincidencia de nombre con puntaje suficiente", () => {
  const [anchored] = anchorEvents([event({ titleEs: "Publicación: marco de ciberseguridad para sistemas digitales" })], graph);
  assert.equal(anchored.anchor, "keyword");
  assert.equal(anchored.atomId, "public:cc");
  assert.ok(anchored.score >= 2);
});

test("anclaje léxico cae al dominio cuando ningún átomo alcanza el umbral", () => {
  const [anchored] = anchorEvents([event({ titleEs: "Seguridad y defensa", hint: "agenda regional" })], graph);
  assert.equal(anchored.anchor, "keyword");
  assert.equal(anchored.atomId, "");
  assert.equal(anchored.domainId, "public:d-sec");
});

test("un evento sin coincidencia queda sin ancla y no se inventa una posición", () => {
  const [anchored] = anchorEvents([event({ titleEs: "Reunión de convivencia comunitaria" })], graph);
  assert.equal(anchored.anchor, "none");
  assert.equal(anchored.atomId, "");
  assert.equal(anchored.domainId, "");
});

test("fechas inválidas se descartan y el resultado se ordena por tiempo", () => {
  const result = anchorEvents([
    event({ id: "b", at: new Date(NOW - 2 * DAY).toISOString() }),
    event({ id: "x", at: "no-es-fecha" }),
    event({ id: "a", at: new Date(NOW - 5 * DAY).toISOString() }),
  ], graph);
  assert.deepEqual(result.map((item) => item.id), ["a", "b"]);
});

test("el anclaje es determinista", () => {
  const input = [event({ titleEs: "modelos generativos de lenguaje" })];
  assert.deepEqual(anchorEvents(input, graph), anchorEvents(input, graph));
});

test("calor: decae con la edad, respeta ventana y cursor, y excluye eventos sin ancla", () => {
  const anchored = anchorEvents([
    event({ id: "new", atomIds: ["cc"], at: new Date(NOW - DAY).toISOString() }),
    event({ id: "old", atomIds: ["cc"], at: new Date(NOW - 60 * DAY).toISOString() }),
    event({ id: "future", atomIds: ["cc"], at: new Date(NOW + DAY).toISOString() }),
    event({ id: "none", titleEs: "Reunión de convivencia comunitaria" }),
    event({ id: "mine", source: "project", atomIds: ["ia"], at: new Date(NOW - DAY).toISOString() }),
  ], graph);
  const heat = heatByNode(anchored, NOW, { windowMs: 30 * DAY });
  const entry = heat.get("public:cc");
  assert.ok(entry && entry.count === 1, "sólo el evento reciente y pasado cuenta en 30 días");
  assert.ok(entry.heat > 0.8 && entry.heat <= 1);
  assert.ok(heat.get("public:ia").projectHeat > 0);
  assert.equal(heat.get("public:ia").tamvHeat, 0);
  const wide = heatByNode(anchored, NOW, { windowMs: 90 * DAY }).get("public:cc");
  assert.equal(wide.count, 2);
  assert.ok(wide.heat > entry.heat - 0.2);
});

test("timelineBuckets reparte eventos por origen y descarta los de fuera de rango", () => {
  const events = [
    event({ id: "1", at: new Date(NOW - DAY).toISOString() }),
    event({ id: "2", source: "project", at: new Date(NOW - DAY).toISOString() }),
    event({ id: "3", at: new Date(NOW - 400 * DAY).toISOString() }),
  ];
  const buckets = timelineBuckets(events, NOW - 30 * DAY, NOW, 30);
  assert.equal(buckets.length, 30);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.tamv, 0), 1);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.project, 0), 1);
});

test("cursorToMs acota la fracción al intervalo", () => {
  assert.equal(cursorToMs(1, NOW, 30 * DAY), NOW);
  assert.equal(cursorToMs(0, NOW, 30 * DAY), NOW - 30 * DAY);
  assert.equal(cursorToMs(5, NOW, 30 * DAY), NOW);
  assert.equal(cursorToMs(Number.NaN, NOW, 30 * DAY), NOW);
});

test("safeInternalHref sólo admite rutas internas", () => {
  assert.equal(safeInternalHref("/foro/abc"), "/foro/abc");
  for (const bad of ["//evil.example", "https://evil.example", "javascript:alert(1)", "/\\evil", "foro/abc", ""]) {
    assert.equal(safeInternalHref(bad), undefined, bad);
  }
});

test("sanitizeActivityEvents descarta formas inválidas y acota pesos y enlaces", () => {
  const clean = sanitizeActivityEvents([
    { id: "ok", source: "tamv", kind: "forum", at: "2026-12-01T00:00:00Z", titleEs: "Hola", weight: 99, href: "https://evil.example" },
    { id: "bad-kind", source: "tamv", kind: "otra", at: "2026-12-01T00:00:00Z", titleEs: "x" },
    { id: "bad-source", source: "otro", kind: "forum", at: "2026-12-01T00:00:00Z", titleEs: "x" },
    { id: "bad-date", source: "tamv", kind: "forum", at: "ayer", titleEs: "x" },
    null,
    "texto",
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].weight, 3);
  assert.equal(clean[0].href, undefined);
  assert.equal(clean[0].titleEn, "Hola");
  assert.deepEqual(sanitizeActivityEvents("no-es-lista"), []);
});

test("unitHash es estable y está en [0, 1)", () => {
  assert.equal(unitHash("evento-1"), unitHash("evento-1"));
  assert.notEqual(unitHash("evento-1"), unitHash("evento-2"));
  for (const id of ["a", "b", "mine:run:1", ""]) {
    const value = unitHash(id);
    assert.ok(value >= 0 && value < 1);
  }
});

test("la API separa el ámbito público del propio y exige sesión para lo propio", () => {
  const route = read("../app/api/v1/hcu/activity/route.ts");
  assert.match(route, /scope !== "mine"/);
  assert.match(route, /auth\.api\.getSession/);
  assert.match(route, /401/);
  assert.match(route, /hcu_activity_scope_invalid/);
});

test("las consultas públicas sólo leen registros públicos y las propias se acotan al usuario", () => {
  const queries = read("../lib/hcu/activity-queries.ts");
  const publicPart = queries.slice(queries.indexOf("getPublicHcuActivity"), queries.indexOf("export type HcuProjectOption"));
  const minePart = queries.slice(queries.indexOf("getUserHcuActivity"));
  assert.match(publicPart, /eq\(researchProposals\.visibility, "public"\)/);
  assert.match(publicPart, /eq\(researchProposals\.status, "published"\)/);
  assert.match(publicPart, /eq\(researchProposals\.shareConsent, true\)/);
  assert.match(publicPart, /eq\(researchProjects\.visibility, "public"\)/);
  assert.match(publicPart, /eq\(hcuAtoms\.visibility, "public"\)/);
  assert.doesNotMatch(publicPart, /proposalEvents|hcuRuns|hcuShocks/);
  for (const table of ["researchProposals", "proposalEvents", "hcuRuns", "hcuShocks", "hcuAtoms"]) {
    assert.match(minePart, new RegExp(`eq\\(${table}\\.userId, userId\\)`), table);
  }
});

test("el canvas y el grafo conectan la capa de pulso sin competir con el campo 3D", () => {
  const canvas = read("../components/hcu/hcu-3d-canvas.tsx");
  const graphSource = read("../components/hcu/hcu-graph.tsx");
  const page = read("../app/hcu/page.tsx");
  assert.match(canvas, /drawPulseLayer\(ctx, pulseNodes, pulseLayer/);
  assert.match(canvas, /pulse\?: PulseLayerData/);
  assert.match(graphSource, /<HcuPulsePanel/);
  assert.match(graphSource, /pulse=\{pulseLayer\}/);
  assert.match(graphSource, /ANCHOR_STORAGE_KEY/);
  assert.match(page, /getUserHcuActivity\(session\.user\.id\)/);
  assert.match(page, /getPublicHcuActivity\(\)\.catch/);
});