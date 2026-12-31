import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { dispatchToFacebook, facebookDispatchGate, unsupportedNetworkDispatch } from "../lib/social-relay-dispatch.ts";
import { buildPushPayload, pushGateStatus, validatePushSubscription, validateVapidConfig } from "../lib/push/vapid-gate.ts";
import { buildDoiDepositPackage, buildMerkleAnchor, validateDoiSyntax, verifyMerkleProof } from "../lib/research/doi-anchor.ts";
import { hybridOpen, hybridSeal, pqcAvailability } from "../lib/crypto/pqc-hybrid.ts";
import { ATLAS_COGNITIVO_GRAPH, hypergraphSummary, reachableFrom, validateHypergraph } from "../lib/atlas/hypergraph.ts";
import { appendVersion, buildNexusDraft, NEXUS_DECLARED_IDS, verifyVersionHistory } from "../lib/community/nexus-workspaces.ts";

test("Social Relay dispatch es fail-closed sin credenciales Facebook", async () => {
  assert.deepEqual(facebookDispatchGate({}), ["TAMV_SOCIAL_FACEBOOK_PAGE_ID", "TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN"]);
  const result = await dispatchToFacebook({ text: "hola", config: {} });
  assert.equal(result.ok, false); assert.equal(result.code, "BLOCKED_MISSING_CREDENTIALS");
  assert.equal(result.verifiedByPlatform, false);
  assert.equal(unsupportedNetworkDispatch("threads").code, "BLOCKED_NO_CREDENTIALS_FOR_NETWORK");
});

test("Social Relay dispatch publica solo con id de plataforma (fetch inyectado)", async () => {
  const ok = await dispatchToFacebook({
    text: "Publicación TAMV", config: { pageId: "123", pageAccessToken: "token-de-prueba" },
    fetchFn: async (url, init) => {
      assert.match(url, /^https:\/\/graph\.facebook\.com\/v21\.0\/123\/feed$/);
      assert.match(init.body, /message=Publicaci/);
      return { ok: true, status: 200, json: async () => ({ id: "123_456" }) };
    },
  });
  assert.equal(ok.ok, true); assert.equal(ok.externalPostId, "123_456"); assert.equal(ok.verifiedByPlatform, true);
  const rejected = await dispatchToFacebook({
    text: "x", config: { pageId: "123", pageAccessToken: "t" },
    fetchFn: async () => ({ ok: false, status: 400, json: async () => ({ error: { message: "permiso denegado" } }) }),
  });
  assert.equal(rejected.ok, false); assert.equal(rejected.code, "PLATFORM_REJECTED");
});

test("Push VAPID gated y validación real de claves/suscripción", () => {
  assert.equal(pushGateStatus().ready, false);
  assert.equal(pushGateStatus().failClosed, true);
  const pub = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString("base64url");
  const priv = Buffer.alloc(32, 9).toString("base64url");
  assert.equal(validateVapidConfig({ publicKey: pub, privateKey: priv, subject: "mailto:ops@example.org" }).ready, true);
  assert.equal(validateVapidConfig({ publicKey: "corto", privateKey: priv, subject: "x" }).ready, false);
  const sub = { endpoint: "https://push.example.org/abc", keys: { p256dh: pub, auth: Buffer.alloc(16, 3).toString("base64url") } };
  assert.equal(validatePushSubscription(sub).valid, true);
  assert.equal(validatePushSubscription({ endpoint: "http://inseguro", keys: {} }).valid, false);
  assert.match(buildPushPayload({ title: "TAMV", body: "Aviso", url: "https://evil.example" }), /"url":"\/"/);
});

test("DOI: paquete listo, identificador local no es DOI, sintaxis real validada", () => {
  const pkg = buildDoiDepositPackage({ title: "LATAMV", creators: ["Edwin Oswaldo Castillo Trejo"], publisher: "METAVERSO TAMV", publicationYear: 2026 });
  assert.equal(pkg.valid, true); assert.equal(pkg.isDoi, false);
  assert.match(pkg.localIdentifier, /^tamv:pending-doi:/);
  assert.equal(validateDoiSyntax(pkg.localIdentifier), false);
  assert.equal(validateDoiSyntax("10.5281/zenodo.1234567"), true);
  assert.equal(buildDoiDepositPackage({ title: "", creators: [], publisher: "", publicationYear: 1200 }).valid, false);
});

test("Anclaje Merkle verificable offline, sello externo gated", () => {
  const anchor = buildMerkleAnchor(["a", "b", "c", "d", "e"]);
  for (const entry of anchor.proofs) assert.equal(verifyMerkleProof(entry.value, entry.proof, anchor.root), true);
  assert.equal(verifyMerkleProof("alterado", anchor.proofs[0].proof, anchor.root), false);
  assert.equal(anchor.externalTimestamp.status, "gated");
});

test("Sobre híbrido X25519+AES-GCM abre; PQC exigida falla cerrada si gated", () => {
  const pair = generateKeyPairSync("x25519");
  const pubPem = pair.publicKey.export({ type: "spki", format: "pem" }).toString();
  const privPem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const envelope = hybridSeal(pubPem, "evidencia TAMV");
  assert.equal(hybridOpen(privPem, envelope), "evidencia TAMV");
  const availability = pqcAvailability();
  if (!availability.mlKem) {
    assert.equal(envelope.pqc, "gated");
    assert.throws(() => hybridSeal(pubPem, "x", { requirePqc: true }), /PQC_REQUIRED_BUT_GATED/);
  }
});

test("Atlas Cognitivo hipergrafo valida y recorre con límites de evidencia", () => {
  assert.deepEqual(validateHypergraph(ATLAS_COGNITIVO_GRAPH), []);
  assert.equal(hypergraphSummary().errors.length, 0);
  assert.ok(reachableFrom(ATLAS_COGNITIVO_GRAPH, "gobernanza").includes("bookpi"));
  const broken = structuredClone(ATLAS_COGNITIVO_GRAPH);
  broken.edges[0].to = ["inexistente"]; broken.edges[0].evidenceLimit = "";
  assert.ok(validateHypergraph(broken).length >= 2);
});

test("Nexus declarados: borrador local con huella y pendiente honesto; Cosmic cadena verificable", () => {
  assert.deepEqual([...NEXUS_DECLARED_IDS].sort(), ["cosmic", "design", "ink", "nextgen", "papercraft"]);
  const draft = buildNexusDraft({ moduleId: "nextgen", title: "DreamSpace Nodo Cero", items: ["plaza", "archivo"], ownerLabel: "Edwin" });
  assert.equal(draft.valid, true); assert.match(draft.draftId, /^tamv-nexus-draft:/);
  assert.match(draft.pending, /Presencia multiusuario/);
  assert.equal(buildNexusDraft({ moduleId: "nope", title: "", items: [], ownerLabel: "" }).valid, false);
  let history = appendVersion([], "v1", "contenido-1");
  history = appendVersion(history, "v2", "contenido-2");
  assert.equal(verifyVersionHistory(history, ["contenido-1", "contenido-2"]), true);
  assert.equal(verifyVersionHistory(history, ["contenido-1", "alterado"]), false);
});

import { evaluateAbsorbPlan, federativeStatus } from "../lib/evolution-engine/absorb-gate.ts";
test("Motor evolución: absorción solo a revisión humana, nunca PR automático", () => {
  const plan = evaluateAbsorbPlan([
    { slot: "a", action: "absorb", candidateRepo: "x/y", scoreBefore: 50, scoreAfter: 70 },
    { slot: "b", action: "absorb", candidateRepo: null, scoreBefore: 50, scoreAfter: 40 },
  ]);
  assert.equal(plan.readyForHumanReview, 1); assert.equal(plan.autoOpenPr, false);
  assert.equal(plan.verdicts[1].readyForHumanReview, false);
});
test("Estado federativo F1-F7 sin heartbeats inventados", () => {
  const now = Date.parse("2026-12-24T14:00:00Z");
  const status = federativeStatus({ F1: "2026-12-24T13:55:00Z" }, now);
  assert.equal(status.total, 7); assert.equal(status.alive, 1);
  assert.equal(status.federations[1].alive, false);
});
