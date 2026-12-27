import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = JSON.parse(
  fs.readFileSync(path.join(root, "data/archive/unificacion-paquetes-2026-12-27.json"), "utf8"),
);

test("Unificación: el registro declara las seis fuentes con hash de ZIP", () => {
  assert.equal(registry.schema, "tamv.unification.registry.v1");
  assert.equal(registry.fuentes.length, 6);
  for (const fuente of registry.fuentes) {
    assert.match(fuente.id, /^[a-z0-9.-]+$/);
    assert.match(fuente.zip_sha256, /^[a-f0-9]{64}$/);
    assert.ok(fuente.estado.length > 0);
    assert.ok(fuente.integracion.length > 20);
    assert.ok(Array.isArray(fuente.pruebas.resultado) || /pass/.test(fuente.pruebas.resultado), fuente.id);
  }
});

test("Unificación: cada archivo integrado existe con el tamaño y SHA-256 registrados", () => {
  for (const fuente of registry.fuentes) {
    assert.ok(fuente.archivos.length > 0, fuente.id);
    for (const archivo of fuente.archivos) {
      const full = path.join(root, archivo.path);
      assert.equal(fs.existsSync(full), true, `${fuente.id}: falta ${archivo.path}`);
      const content = fs.readFileSync(full);
      assert.equal(content.length, archivo.bytes, `${archivo.path}: tamaño cambió`);
      assert.equal(crypto.createHash("sha256").update(content).digest("hex"), archivo.sha256, `${archivo.path}: sha256 cambió`);
    }
  }
});

test("Unificación: no se integran cachés ni artefactos de build", () => {
  for (const fuente of registry.fuentes) {
    for (const archivo of fuente.archivos) {
      assert.equal(/__pycache__|\.pytest_cache|\.next\/|\.tamv_state\.json/.test(archivo.path), false, archivo.path);
    }
  }
});

test("Unificación: los puntos de entrada integrados son los canónicos", () => {
  const paths = new Set(registry.fuentes.flatMap((f) => f.archivos.map((a) => a.path)));
  for (const required of [
    "lib/isabella/haal/core.ts",
    "lib/atlas-soberano/governance.ts",
    "lib/atlas-soberano/kernel.ts",
    "data/ecosystem/atlas-soberano-2026-12-27.json",
    "app/atlas-soberano/page.tsx",
    "components/atlas-soberano/governance-lab.tsx",
    "services/tamv-enterprise/app/main.py",
    "services/tamv-sonic/tamv_sonic/core.py",
    "tools/tamv-evidence/tamv_evidence.py",
    "data/archive/deepseek-2026-12-27/manifest.json",
  ]) {
    assert.equal(paths.has(required), true, `falta ${required}`);
  }
});
