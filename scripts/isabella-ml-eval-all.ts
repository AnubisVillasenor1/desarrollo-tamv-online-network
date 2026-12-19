// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
//
// Ejecuta las tres suites de Isabella. Si falta TEST_DATABASE_URL, la suite de
// PostgreSQL se marca OMITIDA y el resultado global es distinto de cero:
// omitida no equivale a aprobada ni a producción.
//
// Uso: node --experimental-strip-types scripts/isabella-ml-eval-all.ts
import { spawnSync } from "node:child_process";

interface Suite { readonly name: string; readonly file: string; readonly needsDb: boolean }
const suites: readonly Suite[] = [
  { name: "Motor criptográfico y gobernanza (sección 2)", file: "scripts/isabella-ml-eval-core.ts", needsDb: false },
  { name: "Runtime, API, latidos y parches (secciones 3 y 4)", file: "scripts/isabella-ml-eval-s34.ts", needsDb: false },
  { name: "Integración PostgreSQL y worker extremo a extremo", file: "scripts/isabella-ml-eval-db.ts", needsDb: true },
];

type Outcome = "APROBADA" | "FALLIDA" | "OMITIDA";
const results: { name: string; outcome: Outcome }[] = [];

for (const s of suites) {
  if (s.needsDb && !process.env["TEST_DATABASE_URL"]) {
    results.push({ name: s.name, outcome: "OMITIDA" });
    continue;
  }
  console.log(`\n=== ${s.name} ===`);
  const r = spawnSync(process.execPath, ["--experimental-strip-types", s.file], { stdio: "inherit", env: process.env });
  results.push({ name: s.name, outcome: r.status === 0 ? "APROBADA" : "FALLIDA" });
}

console.log("\n=== Resumen ===");
for (const r of results) console.log(`${r.outcome.padEnd(9)} ${r.name}`);
const allGreen = results.every((r) => r.outcome === "APROBADA");
console.log(allGreen ? "\nTodas las suites aprobadas." : "\nHay suites fallidas u omitidas: NO declarar producción.");
process.exit(allGreen ? 0 : 1);
