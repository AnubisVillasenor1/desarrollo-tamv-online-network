import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  analyze,
  collectFiles,
  extractEnvUsage,
  parseExampleKeys,
} from "../scripts/check-env-example.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("parseExampleKeys ignora comentarios, duplicados y líneas vacías", () => {
  const keys = parseExampleKeys([
    "# DATABASE_URL=no-cuenta",
    "DATABASE_URL=postgresql://x",
    "",
    "APP_URL=http://localhost:3000",
    "APP_URL=http://localhost:3001",
    "no-es-clave=1",
  ].join("\n"));
  assert.deepEqual(keys, ["APP_URL", "DATABASE_URL"]);
});

test("extractEnvUsage reconoce acceso por punto y por corchetes", () => {
  const keys = extractEnvUsage('process.env.FOO; process.env["BAR"]; process.env[`BAZ`]; process.env[dynamic]');
  assert.deepEqual(keys.sort(), ["BAR", "BAZ", "FOO"]);
});

test("analyze separa variables no documentadas de las documentadas sin uso", () => {
  const report = analyze({
    exampleText: "DOCUMENTED=1\nUNUSED=2\nBETTER_AUTH_SECRET=x\n",
    sources: [{ path: "lib/x.ts", text: "process.env.DOCUMENTED; process.env.UNDOCUMENTED; process.env.NODE_ENV" }],
  });
  assert.deepEqual(report.undocumented, ["UNDOCUMENTED"]);
  assert.deepEqual(report.unused, ["UNUSED"]);
  assert.ok(!report.used.includes("NODE_ENV"), "las claves de plataforma no cuentan como uso propio");
});

test("el repositorio no usa variables fuera de .env.example", () => {
  const sources = [];
  for (const dir of ["app", "components", "lib", "scripts"]) {
    for (const file of collectFiles(join(root, dir))) {
      sources.push({ path: file, text: readFileSync(file, "utf8") });
    }
  }
  const report = analyze({
    exampleText: readFileSync(join(root, ".env.example"), "utf8"),
    sources,
  });
  assert.deepEqual(report.undocumented, [], "toda variable leída debe estar en .env.example");
  assert.deepEqual(report.unused, [], "no debe haber variables documentadas sin uso");
  assert.deepEqual(report.duplicates, [], "no debe haber variables duplicadas en la plantilla");
});

test("analyze detecta claves duplicadas en la plantilla", () => {
  const report = analyze({
    exampleText: "FOO=1\nBAR=2\nFOO=3\n",
    sources: [{ path: "lib/x.ts", text: "process.env.FOO; process.env.BAR" }],
  });
  assert.deepEqual(report.duplicates, ["FOO"]);
});

test("las variables opcionales de Vercel se publican sin valores", () => {
  const lines = readFileSync(join(root, ".env.example"), "utf8").split(/\r?\n/);
  for (const key of ["VERCEL_TOKEN", "VERCEL_PROJECT_ID", "VERCEL_PROJECT", "VERCEL_TEAM_ID"]) {
    const assignments = lines.filter((line) => new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`).test(line));
    assert.equal(assignments.length, 1, `${key} debe tener una sola asignación activa`);
    assert.ok(/^\s*$/.test(assignments[0].slice(assignments[0].indexOf("=") + 1)), `${key} debe quedar vacía`);
  }
});
