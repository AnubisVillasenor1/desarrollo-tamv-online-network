import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";

// Every runtime dependency must be imported somewhere in the tracked source.
// `react-dom` is required implicitly by Next.js and is never imported by name.
// next/font/local carga las fuentes por ruta de archivo desde app/layout.tsx.
const IMPLICIT = new Set(["react-dom", "@fontsource-variable/dm-sans", "@fontsource/instrument-serif"]);

function collectFiles(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git", "public", "out", "build"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, files);
    else if ([".ts", ".tsx", ".mjs", ".js", ".css"].includes(extname(entry.name))) files.push(full);
  }
  return files;
}

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test("every runtime dependency is imported by tracked source", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const source = collectFiles(".").map((file) => readFileSync(file, "utf8")).join("\n");

  const unused = Object.keys(pkg.dependencies ?? {}).filter((dependency) => {
    if (IMPLICIT.has(dependency)) return false;
    const name = escape(dependency);
    const pattern = new RegExp(
      `(from\\s*['"]${name}(['"/])|import\\s*\\(\\s*['"]${name}(['"/])|require\\(['"]${name}(['"/])|@import\\s+['"]${name}|url\\(['"]?${name})`,
    );
    return !pattern.test(source);
  });

  assert.deepEqual(
    unused,
    [],
    `Dependencias de runtime sin importación: ${unused.join(", ")}. Elimínalas o justifícalas en IMPLICIT.`,
  );
});
