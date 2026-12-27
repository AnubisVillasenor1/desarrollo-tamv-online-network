import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  canonicalizeJson,
  sha256Hex,
  createBookPiEntry,
  verifyBookPiChain,
  validateMdX4Contract,
  redactMexicanPii,
  evaluateRbacAbac,
} from "../lib/atlas-soberano/governance.ts";
import { summarizeAtlasDataset, validateAtlasDataset } from "../lib/atlas-soberano/summary.ts";
import { createSeedState, verifyLedger, appendReceipt, transmitToNode, computeMerkleRoot, buildSignedAuditBundle, hmacSha256, loadState, STATE_PATH, validateMdX4Contract as kernelValidateMdX4 } from "../lib/atlas-soberano/kernel.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataset = JSON.parse(fs.readFileSync(path.join(root, "data/ecosystem/atlas-soberano-2026-12-27.json"), "utf8"));

test("Atlas Soberano: snapshot íntegro (27 proyectos, 163 repos, F1–F7)", () => {
  const res = validateAtlasDataset(dataset);
  assert.equal(res.ok, true, res.issues.join("; "));
  const s = summarizeAtlasDataset(dataset);
  assert.equal(s.proyectos, 27);
  assert.equal(s.repositorios, 163);
  assert.equal(s.federaciones, 7);
  assert.equal(s.subsistemas, 24);
  assert.equal(s.funciones, 66);
  assert.equal(s.puentes, 3);
  assert.equal(s.corte, "2026-12-27");
});

test("Atlas Soberano: el validador detecta duplicados y federaciones faltantes", () => {
  const broken = structuredClone(dataset);
  broken.ecosistema.proyectos.push(broken.ecosistema.proyectos[0]);
  broken.federaciones.lecturas.isabella = broken.federaciones.lecturas.isabella.filter((f) => f.id !== "F7");
  const res = validateAtlasDataset(broken);
  assert.equal(res.ok, false);
  assert.ok(res.issues.some((i) => i.includes("duplicado")));
  assert.ok(res.issues.some((i) => i.includes("F7")));
});

test("Atlas Soberano: JSON canónico y SHA-256", async () => {
  assert.equal(canonicalizeJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
  const digest = await sha256Hex("tamv");
  assert.match(digest, /^[a-f0-9]{64}$/);
});

test("Atlas Soberano: cadena BookPI íntegra y detecta alteración", async () => {
  const a = await createBookPiEntry(null, { actor: "Operador", federation: "F5", action: "rdm:crear", payloadSummary: "Expediente territorial" });
  const b = await createBookPiEntry(a, { actor: "Auditor", federation: "F3", action: "rdm:revisar", payloadSummary: "Revisión" });
  assert.equal(a.index, 0);
  assert.equal(b.index, 1);
  assert.equal(b.prevHash, a.hash);
  assert.equal((await verifyBookPiChain([a, b])).valid, true);

  const tampered = { ...b, payloadSummary: "Revisión alterada" };
  const check = await verifyBookPiChain([a, tampered]);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAt, 1);
});

test("Atlas Soberano: contrato MD-X4 fail-closed", () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  const valid = {
    tenant: "rdm-real-del-monte",
    federation: "F3",
    action: "create_expediente",
    consentGranted: true,
    humanApproved: true,
    sovereigntyMode: "territorial-mx",
    expiresAt: future,
  };
  assert.equal(validateMdX4Contract(JSON.stringify(valid)).decision, "PERMIT");
  assert.equal(validateMdX4Contract(valid).decision, "PERMIT");
  assert.equal(kernelValidateMdX4(valid).decision, "PERMIT");
  assert.equal(validateMdX4Contract({ ...valid, humanApproved: false }).decision, "DENY");
  assert.equal(validateMdX4Contract("{ no es json").decision, "DENY");
});

test("Atlas Soberano: redacción de PII mexicana", () => {
  const res = redactMexicanPii("Contacto: ana@example.mx tel 771 123 4567 CURP GODE561231HDFRRN09");
  assert.ok(res.redactedText.includes("[CORREO_REDACTADO]"));
  assert.ok(res.redactedText.includes("[CURP_REDACTADA]"));
  assert.ok(res.findings.some((f) => f.type === "CURP"));
});

test("Atlas Soberano: RBAC/ABAC — la IA no aprueba y el modo isla no exporta", () => {
  const ia = evaluateRbacAbac({ role: "agente_ia", resource: "contratos_mdx4", action: "aprobar", consentActive: true, islandMode: false });
  assert.equal(ia.allowed, false);
  assert.equal(ia.ruleId, "CONST-HITL-01");
  const isla = evaluateRbacAbac({ role: "investigador", resource: "datos_territoriales", action: "exportar", consentActive: true, islandMode: true });
  assert.equal(isla.allowed, false);
  assert.equal(isla.ruleId, "ABAC-ISLAND-EGRESS");
  const visita = evaluateRbacAbac({ role: "visitante", resource: "catalogo_publico", action: "leer", consentActive: false, islandMode: false });
  assert.equal(visita.allowed, true);
});

test("Atlas Soberano: kernel — cadena BookPI firmada y bundle de auditoría", () => {
  process.env.TAMV_HMAC_SECRET = "clave-de-prueba-local-con-mas-de-32-caracteres";
  const state = createSeedState();
  assert.equal(state.ledger.length, 6);
  assert.equal(verifyLedger(state.ledger).valid, true);

  const receipt = appendReceipt(state, { actor: "Prueba", federation: "F3", action: "gobernanza:test", kind: "gobernanza", payloadSummary: "Recibo de prueba" });
  assert.equal(receipt.index, 6);
  assert.equal(verifyLedger(state.ledger).valid, true);

  state.ledger[2].payloadSummary = "alterado";
  const broken = verifyLedger(state.ledger);
  assert.equal(broken.valid, false);
  assert.equal(broken.brokenAt, 2);

  const fresh = createSeedState();
  const bundle = buildSignedAuditBundle(fresh);
  assert.equal(bundle.integridad.valid, true);
  assert.equal(bundle.merkleRootSha256.length, 64);
  assert.equal(bundle.firmaPaquete.bundleHashSha256.length, 64);
});

test("Atlas Soberano: kernel — Merkle determinista y circuit breaker F5", () => {
  process.env.TAMV_HMAC_SECRET = "clave-de-prueba-local-con-mas-de-32-caracteres";
  assert.equal(computeMerkleRoot(["a", "b", "c"]), computeMerkleRoot(["a", "b", "c"]));
  assert.notEqual(computeMerkleRoot(["a", "b"]), computeMerkleRoot(["a", "c"]));

  const state = createSeedState();
  assert.equal(transmitToNode(state, "F5", { mensaje: "hola", simularFallo: true }).ok, false);
  assert.equal(transmitToNode(state, "F5", { mensaje: "hola", simularFallo: true }).estadoNodo, "cerrado");
  const third = transmitToNode(state, "F5", { mensaje: "hola", simularFallo: true });
  assert.equal(third.estadoNodo, "abierto");
  const blocked = transmitToNode(state, "F5", { mensaje: "hola" });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.intentos, 0);

  const node = state.nodos.find((n) => n.id === "F5");
  node.abiertoHasta = Date.now() - 1;
  const recovered = transmitToNode(state, "F5", { mensaje: "recuperado" });
  assert.equal(recovered.ok, true);
  assert.equal(recovered.estadoNodo, "cerrado");
});

test("Atlas Soberano: kernel — HMAC fail-closed sin secreto configurado", () => {
  const previous = process.env.TAMV_HMAC_SECRET;
  delete process.env.TAMV_HMAC_SECRET;
  try {
    assert.throws(() => hmacSha256("x"), /TAMV_HMAC_SECRET/);
  } finally {
    if (previous !== undefined) process.env.TAMV_HMAC_SECRET = previous;
  }
});

test("Atlas Soberano: kernel — persistencia round-trip en STATE_PATH", () => {
  process.env.TAMV_HMAC_SECRET = "clave-de-prueba-local-con-mas-de-32-caracteres";
  const state = loadState();
  assert.ok(state.ledger.length >= 1);
  assert.equal(fs.existsSync(STATE_PATH), true);
  assert.equal(verifyLedger(state.ledger).valid, true);
});
