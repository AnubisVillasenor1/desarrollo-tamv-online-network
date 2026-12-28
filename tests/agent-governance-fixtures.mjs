// Fixture compartido por las pruebas de TAMV Genesis Protocol v4.
// Copia la configuración real a un directorio temporal para mutarla sin tocar el repositorio.

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const COPIED_PATHS = [
  "genesis",
  ".agents",
  "config/federations",
  ".github",
  ".claude",
  ".codex",
  ".cursor",
  ".opencode",
  ".entire",
  ".captain",
  ".rwx",
  ".depot",
  ".octopus",
  "AGENTS.md",
  ".mcp.json",
  ".coderabbit.yaml",
  "skills-lock.json",
];

export function createRepositoryFixture(upstreamRoot) {
  const root = mkdtempSync(join(tmpdir(), "tamv-genesis-fixture-"));
  for (const relativePath of COPIED_PATHS) {
    const source = join(upstreamRoot, relativePath);
    if (!existsSync(source)) continue;
    cpSync(source, join(root, relativePath), { recursive: true });
  }
  writeFileSync(join(root, "package.json"), "{\n  \"name\": \"tamv-genesis-fixture\",\n  \"private\": true\n}\n", "utf8");
  return {
    root,
    cleanup() {
      rmSync(root, { recursive: true, force: true });
    },
    write(relativePath, content) {
      const target = join(root, relativePath);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content, "utf8");
    },
    read(relativePath) {
      return readFileSync(join(root, relativePath), "utf8");
    },
    edit(relativePath, transform) {
      const target = join(root, relativePath);
      writeFileSync(target, transform(readFileSync(target, "utf8")), "utf8");
    },
  };
}

export function findingCodes(findings) {
  return findings.map((finding) => finding.code);
}

export function hasFinding(findings, code, severity = null) {
  return findings.some((finding) => finding.code === code && (severity === null || finding.severity === severity));
}
