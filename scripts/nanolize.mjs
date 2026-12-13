#!/usr/bin/env node
/**
 * Verifica que un candidato más pequeño conserve la conducta de una referencia.
 *
 * Uso: pnpm nanolize <carpeta>   (con baseline.mjs, candidate.mjs y cases.json)
 *
 * EJECUTA ambos módulos con los permisos de quien lo lanza: úsalo sólo con
 * código que ya revisaste. Nunca se invoca desde una petición web.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { freezeSpec, judge } from "../lib/nanolize/harness.ts";

const self = fileURLToPath(import.meta.url);

/** Proceso hijo: ejecuta un módulo contra los casos y emite sus resultados. */
async function observe(modulePath, casesPath) {
  const { exportName, cases } = JSON.parse(readFileSync(casesPath, "utf8"));
  const module = await import(pathToFileURL(modulePath).href);
  const run = module[exportName];
  if (typeof run !== "function") throw new Error(`El módulo no exporta la función ${exportName}.`);
  const outcomes = {};
  for (const item of cases) {
    try {
      outcomes[item.id] = { ok: true, value: await run(...structuredClone(item.args)) };
    } catch (error) {
      outcomes[item.id] = { ok: false, error: error?.constructor?.name ?? "Error" };
    }
  }
  const { stable } = await import("../lib/nanolize/harness.ts");
  process.stdout.write(`\n__NANOLIZE__${stable(outcomes)}`);
}

function runIsolated(modulePath, casesPath) {
  // Entorno vacío: el código observado no hereda credenciales.
  const child = spawnSync(process.execPath, [self, "--observe", modulePath, casesPath], { encoding: "utf8", timeout: 10_000, env: {} });
  const marker = child.stdout?.lastIndexOf("__NANOLIZE__") ?? -1;
  if (child.status !== 0 || marker < 0) throw new Error(`No se pudo observar ${modulePath}: ${child.error?.message ?? child.stderr.slice(0, 400)}`);
  return JSON.parse(child.stdout.slice(marker + "__NANOLIZE__".length));
}

export function nanolize(directory) {
  const baselinePath = join(directory, "baseline.mjs");
  const candidatePath = join(directory, "candidate.mjs");
  const casesPath = join(directory, "cases.json");
  const { task, exportName, cases } = JSON.parse(readFileSync(casesPath, "utf8"));
  const baselineSource = readFileSync(baselinePath, "utf8");
  const reference = runIsolated(baselinePath, casesPath);
  const spec = freezeSpec({ task, exportName, baselineSource, cases: cases.map((item) => ({ ...item, expected: reference[item.id] })) });
  return judge({ spec, baselineSource, candidateSource: readFileSync(candidatePath, "utf8"), outcomes: runIsolated(candidatePath, casesPath) });
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  if (process.argv[2] === "--observe") {
    await observe(process.argv[3], process.argv[4]);
  } else if (!process.argv[2]) {
    process.stderr.write("Uso: pnpm nanolize <carpeta con baseline.mjs, candidate.mjs y cases.json>\n");
    process.exitCode = 2;
  } else {
    const verdict = nanolize(resolve(process.argv[2]));
    process.stdout.write(`${JSON.stringify(verdict, null, 2)}\n`);
    process.exitCode = verdict.status === "delivered_with_failures" ? 1 : 0;
  }
}
