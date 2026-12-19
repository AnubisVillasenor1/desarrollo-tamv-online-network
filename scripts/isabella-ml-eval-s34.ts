// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
//
// Arnés de evaluación de las secciones 3 y 4: heartbeat, esquemas, recibos,
// configuración de runtime, parches de política/SVP/auditoría y cobertura del
// mapa de fallos. Cubre lógica pura con dobles en memoria: NO prueba
// PostgreSQL real, concurrencia SKIP LOCKED, triggers, despliegue ni que
// alguna federación esté operativa.
//
// Uso: node --experimental-strip-types scripts/isabella-ml-eval-s34.ts
import { generateKeyPairSync, randomBytes, verify as edVerify, type KeyObject } from "node:crypto";
import {
  buildAibomDocument, canonicalize, generateEd25519KeyPair, importPublicKeyB64, keyIdOf, sha256Hex, signAibom, verifyAibom,
} from "../lib/isabella/aibom-generator.ts";
import { buildReceiptPayload, hashAndSignReceipt } from "../lib/isabella/governance-service.ts";
import { signHeartbeat, verifyHeartbeatEnvelope, type SignedHeartbeat } from "../lib/isabella/heartbeat.ts";
import { extractSvpDigest, loadRuntimeConfig } from "../lib/isabella/runtime.ts";
import { AssertionSchema, DriftRequestSchema, HeartbeatSchema, InferenceRequestSchema } from "../lib/isabella/schemas.ts";
import { classifyFailure, type FederationId } from "../lib/isabella/failure-flow-map.ts";
import { evaluatePolicy, signActorAssertion, type PolicyInput } from "../lib/isabella/policy-evaluator.ts";
import { auditText } from "../lib/isabella/static-audit.ts";
import { evaluateSvpGateFailClosed, type ArtifactBundle } from "../lib/isabella/svp-gate.ts";

let passed = 0;
let failed = 0;
const failures: string[] = [];
const check = (name: string, fn: () => void): void => {
  try { fn(); passed++; console.log(`PASS  ${name}`); }
  catch (e) { failed++; const m = e instanceof Error ? e.message : String(e); failures.push(`${name}: ${m}`); console.log(`FAIL  ${name} -> ${m}`); }
};
const expect = (c: boolean, m: string): void => { if (!c) throw new Error(m); };

const now = new Date("2026-12-18T20:00:00.000Z");
const iso = (ms: number): string => new Date(now.getTime() + ms).toISOString();
const FEDS: FederationId[] = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"];

const nodePairs = new Map(FEDS.map((f) => [f, generateKeyPairSync("ed25519")] as const));
const nodePubs = new Map<FederationId, KeyObject>(FEDS.map((f) => [f, (nodePairs.get(f) as ReturnType<typeof generateKeyPairSync>).publicKey as KeyObject]));
const nodePrivs = new Map<FederationId, KeyObject>(FEDS.map((f) => [f, (nodePairs.get(f) as ReturnType<typeof generateKeyPairSync>).privateKey as KeyObject]));
const hbFields = (fed: FederationId, seq: number, ts: string, nonce = randomBytes(16).toString("hex")) => ({ federation: fed, nodeId: `node-${fed}`, seq, timestamp: ts, nonce });

// HEARTBEAT
check("HB: latido válido", () => {
  const hb = signHeartbeat(hbFields("F3", 1, iso(0)), nodePrivs.get("F3") as KeyObject);
  expect(verifyHeartbeatEnvelope(hb, nodePubs, now).length === 0, "debía ser válido");
});
check("HB: +31 s fuera de ventana", () => {
  const hb = signHeartbeat(hbFields("F3", 1, iso(31_000)), nodePrivs.get("F3") as KeyObject);
  expect(verifyHeartbeatEnvelope(hb, nodePubs, now).includes("HEARTBEAT_TIMESTAMP_OUT_OF_WINDOW"), "sin rechazo");
});
check("HB: -29 s dentro de ventana", () => {
  const hb = signHeartbeat(hbFields("F3", 1, iso(-29_000)), nodePrivs.get("F3") as KeyObject);
  expect(verifyHeartbeatEnvelope(hb, nodePubs, now).length === 0, "debía aceptarse");
});
check("HB: firmado por otra federación", () => {
  const hb = signHeartbeat(hbFields("F3", 1, iso(0)), nodePrivs.get("F4") as KeyObject);
  expect(verifyHeartbeatEnvelope(hb, nodePubs, now).includes("HEARTBEAT_SIGNATURE_INVALID"), "sin rechazo");
});
check("HB: seq alterado invalida la firma", () => {
  const hb = signHeartbeat(hbFields("F2", 5, iso(0)), nodePrivs.get("F2") as KeyObject);
  const t: SignedHeartbeat = { ...hb, seq: 6 };
  expect(verifyHeartbeatEnvelope(t, nodePubs, now).includes("HEARTBEAT_SIGNATURE_INVALID"), "sin rechazo");
});
check("HB: nonce débil y federación desconocida", () => {
  const weak = signHeartbeat(hbFields("F1", 1, iso(0), "abc"), nodePrivs.get("F1") as KeyObject);
  expect(verifyHeartbeatEnvelope(weak, nodePubs, now).includes("HEARTBEAT_NONCE_WEAK"), "nonce débil");
  const unknown = signHeartbeat(hbFields("F1", 1, iso(0)), nodePrivs.get("F1") as KeyObject);
  expect(verifyHeartbeatEnvelope(unknown, new Map(), now).includes("HEARTBEAT_FEDERATION_UNKNOWN"), "federación desconocida");
});

// ESQUEMAS
const goodAssertion = { actorId: "a", audience: "isabella-api", issuedAt: iso(0), expiresAt: iso(60_000), nonce: randomBytes(16).toString("hex"), keyId: sha256Hex("k"), signature: Buffer.alloc(64).toString("base64") };
check("SCHEMA: assertion válida / nonce corto / campo extra", () => {
  expect(AssertionSchema.safeParse(goodAssertion).success, "válida debía pasar");
  expect(!AssertionSchema.safeParse({ ...goodAssertion, nonce: "x" }).success, "nonce corto");
  expect(!AssertionSchema.safeParse({ ...goodAssertion, extra: 1 }).success, "campo extra");
});
check("SCHEMA: inferencia rechaza prompt > 8192 y vacío", () => {
  const base = { modelId: "11111111-1111-4111-8111-111111111111", assertion: goodAssertion };
  expect(!InferenceRequestSchema.safeParse({ ...base, prompt: "x".repeat(8193) }).success, "largo");
  expect(!InferenceRequestSchema.safeParse({ ...base, prompt: "" }).success, "vacío");
  expect(InferenceRequestSchema.safeParse({ ...base, prompt: "hola" }).success, "válido");
});
check("SCHEMA: drift rechaza Infinity y series cortas", () => {
  const m = "11111111-1111-4111-8111-111111111111";
  const s = (a: number[]) => ({ scalars: a });
  expect(!DriftRequestSchema.safeParse({ modelId: m, assertion: goodAssertion, reference: s([1, Infinity]), production: s([1, 2]) }).success, "Infinity");
  expect(!DriftRequestSchema.safeParse({ modelId: m, assertion: goodAssertion, reference: s([1]), production: s([1, 2]) }).success, "corta");
});
check("SCHEMA: heartbeat federación inválida", () => {
  expect(!HeartbeatSchema.safeParse({ ...hbFields("F1", 1, iso(0)), federation: "F8", signature: Buffer.alloc(64).toString("base64") }).success, "F8");
});

// RECIBOS
const msr = generateKeyPairSync("ed25519");
check("RECIBO: hash determinista, firma verificable, sensible al veredicto", () => {
  const actorPair = generateKeyPairSync("ed25519");
  const assertion = signActorAssertion(
    { actorId: "a", audience: "isabella-api", issuedAt: iso(-1_000), expiresAt: iso(59_000), nonce: "n".repeat(16) },
    actorPair.privateKey, actorPair.publicKey,
  );
  const wSha = sha256Hex("w");
  const input: PolicyInput = {
    operation: "INFERENCE", now, actorId: "a", assertion, expectedAudience: "isabella-api", nonceAlreadyUsed: false,
    trustedActorKeys: new Map([[keyIdOf(actorPair.publicKey), actorPair.publicKey]]), declaredCapabilities: [],
    grants: [{ actorId: "a", operation: "INFERENCE", modelId: "*", expiresAt: null }], approvals: [],
    model: { id: "11111111-1111-4111-8111-111111111111", status: "PRODUCTION", isActive: true, weightsSha256: wSha },
    federatedExecutionEnabled: true, prohibitedOperations: [], aibom: { valid: true, reasons: [], payloadHash: "x", weightsSha256: wSha, signerKeyId: "k" },
    msrTransactionId: "msr-v2:x", evaluation: null, svpPassed: true, staticAuditPassed: true, driftStatus: "OK",
    heartbeat: { operational: true, lastVerifiedAt: iso(-1_000) },
  };
  const dec = evaluatePolicy(input);
  expect(dec.allow === 1, JSON.stringify(dec.factors));
  const p1 = buildReceiptPayload("id-1", "m-1", "INFERENCE", dec);
  const a = hashAndSignReceipt(p1, { msrSigner: msr.privateKey });
  const b = hashAndSignReceipt(p1, { msrSigner: msr.privateKey });
  expect(a.receiptHash === b.receiptHash, "hash no determinista");
  expect(edVerify(null, Buffer.from(canonicalize(p1 as never), "utf8"), msr.publicKey, Buffer.from(a.signature, "base64")), "firma inválida");
  const p2 = { ...p1, verdict: "DENY" as const };
  expect(hashAndSignReceipt(p2, { msrSigner: msr.privateKey }).receiptHash !== a.receiptHash, "debe cambiar con el veredicto");
});

// CONFIGURACIÓN
function fakeEnv(): NodeJS.ProcessEnv {
  const e: NodeJS.ProcessEnv = { NODE_ENV: "test", TAMV_ISABELLA_FEDERATED_EXECUTION: "true" };
  const aibom = generateEd25519KeyPair();
  const pass = generateEd25519KeyPair();
  const m = generateEd25519KeyPair();
  e["ISABELLA_AIBOM_PUBLIC_KEY_B64"] = aibom.publicKeyB64;
  e["ISABELLA_AIBOM_PRIVATE_KEY_B64"] = aibom.privateKeyB64;
  e["TAMV_PASS_PUBLIC_KEY_B64"] = pass.publicKeyB64;
  e["MSR_V2_SIGNING_PRIVATE_KEY_B64"] = m.privateKeyB64;
  for (const f of FEDS) e[`TAMV_${f}_NODE_PUBLIC_KEY_B64`] = generateEd25519KeyPair().publicKeyB64;
  return e;
}
check("CONFIG: entorno completo carga y exige las 7 claves de nodo", () => {
  const env = fakeEnv();
  const cfg = loadRuntimeConfig(env);
  expect(cfg.nodeKeys.size === 7 && cfg.federatedExecution, "config incompleta");
  delete env["TAMV_F5_NODE_PUBLIC_KEY_B64"];
  let threw = false;
  try { loadRuntimeConfig(env); } catch { threw = true; }
  expect(threw, "debía fallar sin la clave de F5");
});
check("CONFIG: grants inválidos hacen fallar el arranque", () => {
  const env = fakeEnv();
  env["ISABELLA_GRANTS_JSON"] = JSON.stringify([{ actorId: "a", operation: "HACK", modelId: "*", expiresAt: null }]);
  let threw = false;
  try { loadRuntimeConfig(env); } catch { threw = true; }
  expect(threw, "debía fallar");
});
check("CONFIG: clave pública mal formada falla", () => {
  let threw = false;
  try { importPublicKeyB64("AAAA"); } catch { threw = true; }
  expect(threw, "debía fallar");
});

// PARCHES
const wSha = sha256Hex("w");
const aibomPair = generateKeyPairSync("ed25519");
function doc(svp: string | null) {
  return buildAibomDocument({
    modelName: "m", modelVersion: "1", weightsSha256: wSha, architecture: "x", license: "L", domain: "d", hyperparameters: {},
    datasets: [], createdBy: "o", createdAtIso: now.toISOString(), federationDomain: "F5", nodeId: "n", nonce: "nn", msrTransactionId: null, svpBundleDigest: svp,
  });
}
check("PARCHE: el digest SVP viaja dentro del AIBOM firmado", () => {
  const d = sha256Hex("bundle");
  const signed = signAibom(doc(d), aibomPair.privateKey);
  expect(extractSvpDigest(signed.document) === d, "digest no extraído");
  expect(extractSvpDigest(doc(null)) === null, "debía ser null sin digest");
  const trusted = new Map([[keyIdOf(aibomPair.publicKey), aibomPair.publicKey]]);
  expect(verifyAibom(signed, trusted, wSha).valid, "AIBOM debía verificar");
});

const actor = generateKeyPairSync("ed25519");
const trusted = new Map([[keyIdOf(actor.publicKey), actor.publicKey]]);
const MID = "11111111-1111-4111-8111-111111111111";
function pin(op: PolicyInput["operation"], ttlMs = 60_000, drift: PolicyInput["driftStatus"] = "OK"): PolicyInput {
  const aibomOk = { valid: true, reasons: [], payloadHash: "x", weightsSha256: wSha, signerKeyId: "k" };
  return {
    operation: op, now, actorId: "a", expectedAudience: "isabella-api", nonceAlreadyUsed: false, trustedActorKeys: trusted, declaredCapabilities: [],
    assertion: signActorAssertion({ actorId: "a", audience: "isabella-api", issuedAt: iso(-1000), expiresAt: iso(-1000 + ttlMs), nonce: randomBytes(16).toString("hex") }, actor.privateKey, actor.publicKey),
    grants: [{ actorId: "a", operation: op, modelId: MID, expiresAt: null }], approvals: [],
    model: { id: MID, status: op === "INFERENCE" ? "PRODUCTION" : "PRODUCTION", isActive: true, weightsSha256: wSha },
    federatedExecutionEnabled: true, prohibitedOperations: [], aibom: aibomOk, msrTransactionId: "msr-v2:x", evaluation: null,
    svpPassed: true, staticAuditPassed: true, driftStatus: drift, heartbeat: { operational: true, lastVerifiedAt: iso(-1000) },
  };
}
check("PARCHE: drift CRITICAL no bloquea RETRAINING pero sí INFERENCE", () => {
  expect(evaluatePolicy(pin("RETRAINING", 60_000, "CRITICAL")).allow === 1, "RETRAINING debía pasar");
  expect(evaluatePolicy(pin("INFERENCE", 60_000, "CRITICAL")).allow === 0, "INFERENCE debía fallar");
});
check("PARCHE: assertion con TTL > 10 min se rechaza", () => {
  const d = evaluatePolicy(pin("INFERENCE", 601_000));
  expect(d.allow === 0 && d.factors.IDENTITY.reasons.includes("IDENTITY_WINDOW_TOO_LONG"), JSON.stringify(d.factors.IDENTITY));
  expect(evaluatePolicy(pin("INFERENCE", 600_000)).allow === 1, "10 min exactos debía pasar");
});

function stBundle(headerLen: number): ArtifactBundle {
  const h = Buffer.from(JSON.stringify({ w: { dtype: "F32", shape: [2], data_offsets: [0, 8] } }));
  const header = Buffer.concat([h, Buffer.alloc(headerLen - h.length, 0x20)]);
  const len = Buffer.alloc(8);
  len.writeBigUInt64LE(BigInt(headerLen));
  const w = Buffer.concat([len, header, Buffer.alloc(8)]);
  const f = { path: "model.safetensors", sizeBytes: w.length, declaredSha256: sha256Hex(w), content: w };
  return { modelName: "m", modelVersion: "1", weightsPath: "model.safetensors", declaredWeightsSha256: sha256Hex(w), files: [f] };
}
check("PARCHE SVP: safetensors legítimo con cabecera 0x0280 (bytes 80 02) no es pickle", () => {
  const v = evaluateSvpGateFailClosed(stBundle(0x0280));
  expect(v.passed, JSON.stringify(v.findings));
});
check("PARCHE SVP: safetensors con cabecera 0x5a4d (bytes 4d 5a) no es PE", () => {
  const v = evaluateSvpGateFailClosed(stBundle(0x5a4d));
  expect(v.passed, JSON.stringify(v.findings));
});
check("PARCHE AUDIT: ZWJ de emoji no bloquea; override bidi sí", () => {
  expect(auditText("Familia 👨‍👩‍👧 visita Real del Monte").passed, "ZWJ bloqueó");
  expect(!auditText("texto \u202Eoculto").passed, "bidi debía bloquear");
});

// FLUJO DE FALLO
check("MAPA: todo código que emite el evaluador tiene flujo y evento BookPI", () => {
  const scenarios: PolicyInput[] = [
    { ...pin("INFERENCE"), assertion: null },
    { ...pin("INFERENCE"), nonceAlreadyUsed: true },
    { ...pin("INFERENCE"), grants: [] },
    { ...pin("INFERENCE"), aibom: null },
    { ...pin("INFERENCE"), driftStatus: "CRITICAL" },
    { ...pin("INFERENCE"), driftStatus: "UNKNOWN" },
    { ...pin("INFERENCE"), heartbeat: { operational: false, lastVerifiedAt: null } },
    { ...pin("INFERENCE"), federatedExecutionEnabled: false },
    { ...pin("INFERENCE"), svpPassed: false, staticAuditPassed: false },
    { ...pin("INFERENCE"), msrTransactionId: null },
  ];
  const codes = new Set<string>();
  for (const s of scenarios) for (const f of Object.values(evaluatePolicy(s).factors)) for (const r of f.reasons) codes.add(r);
  expect(codes.size >= 10, `pocos códigos: ${codes.size}`);
  for (const c of codes) {
    const flow = classifyFailure(c);
    expect(flow.bookpiEvent.length > 0 && flow.propagatesTo.length > 0, `sin flujo: ${c}`);
  }
});

console.log(`\nResultado S3/S4: ${passed} aprobados, ${failed} fallidos`);
if (failed > 0) { console.error(failures.join("\n")); process.exit(1); }
