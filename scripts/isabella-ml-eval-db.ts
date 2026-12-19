// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { buildAibomDocument, generateEd25519KeyPair, importPrivateKeyB64, sha256Hex, signAibom } from "../lib/isabella/aibom-generator.ts";
import { rowsOf, type Db } from "../lib/isabella/db-util.ts";
import type { FederationId } from "../lib/isabella/failure-flow-map.ts";
import { consumeNonce, registrationMsrTx } from "../lib/isabella/governance-service.ts";
import { getMeshStatus, ingestHeartbeat, signHeartbeat, sweepStaleFederations } from "../lib/isabella/heartbeat.ts";
import { loadRuntimeConfig } from "../lib/isabella/runtime.ts";
import { claimJob, runWorkerOnce } from "../services/isabella/worker-mlops.ts";

const URL_ = process.env["TEST_DATABASE_URL"];
if (!URL_) {
  console.error("TEST_DATABASE_URL no definida: no se ejecutan las pruebas de integración.");
  process.exit(2);
}
const dbName = new globalThis.URL(URL_).pathname.replace(/^\//, "");
if (!/test|eval|tmp|ci/i.test(dbName) && process.env["ISABELLA_EVAL_ALLOW_ANY_DB"] !== "1") {
  console.error(`Base "${dbName}" no parece de pruebas. Usa una base desechable o define ISABELLA_EVAL_ALLOW_ANY_DB=1.`);
  process.exit(2);
}

const FEDS: FederationId[] = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"];
const schema = `isabella_eval_${randomBytes(4).toString("hex")}`;
let passed = 0;
let failed = 0;
const failures: string[] = [];

async function check(name: string, fn: () => Promise<void>): Promise<void> {
  try { await fn(); passed++; console.log(`PASS  ${name}`); }
  catch (e) { failed++; const m = e instanceof Error ? e.message : String(e); failures.push(`${name}: ${m}`); console.log(`FAIL  ${name} -> ${m}`); }
}
const expect = (c: boolean, m: string): void => { if (!c) throw new Error(m); };

async function rejects(p: Promise<unknown>, contains?: string): Promise<void> {
  try { await p; }
  catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    const text = `${err.message ?? ""} ${err.cause?.message ?? ""}`;
    if (contains && !text.includes(contains)) throw new Error(`mensaje inesperado: ${text.slice(0, 200)}`);
    return;
  }
  throw new Error("la operación debía rechazarse");
}

function relocate(text: string): string {
  const out = text
    .replace(/"public"\./gi, `"${schema}".`)
    .replace(/\bpublic\./gi, `${schema}.`)
    .replace(/(search_path\s*(?:=|TO)\s*)public\b/gi, `$1${schema}`);
  if (/\bpublic\./i.test(out)) throw new Error("quedaron referencias a public. tras reubicar");
  return out;
}

function migrationFiles(): string[] {
  if (process.env["ISABELLA_EVAL_MIGRATIONS"]) return process.env["ISABELLA_EVAL_MIGRATIONS"].split(",").map((s) => s.trim());
  const files = readdirSync("migrations");
  const pick = (prefix: string): string[] => files.filter((f) => f.startsWith(prefix) && f.endsWith(".sql")).sort().map((f) => `migrations/${f}`);
  return [...pick("0054"), ...pick("0055"), ...pick("0056")];
}

const REQUIRED: Readonly<Record<string, readonly string[]>> = {
  isabella_models: ["id", "model_name", "model_version", "weights_sha256", "status", "is_active"],
  isabella_aibom_manifests: ["id", "model_id", "spdx_id", "manifest_json", "ed25519_signature", "signed_payload_hash", "signer_key_id", "verified_at", "created_at"],
  isabella_drift_events: ["model_id", "ks_statistic", "ks_p_value", "psi_score", "mmd_distance", "drift_detected", "status", "sample_size", "created_at"],
  isabella_ml_jobs: ["id", "job_type", "model_id", "payload", "status", "priority", "attempts", "max_attempts", "lease_owner", "lease_expires_at", "locked_at", "available_at", "idempotency_key", "last_error", "created_at", "updated_at", "completed_at"],
  isabella_cryptographic_receipts: ["id", "model_id", "operation_type", "crown_verdict", "allow_equation_passed", "allow_factors", "msr_transaction_id", "receipt_hash", "receipt_signature", "created_at"],
  isabella_replay_nonces: ["scope", "nonce", "seen_at"],
  isabella_federation_state: ["federation", "last_verified_at", "last_seq", "operational", "updated_at"],
};

async function main(): Promise<void> {
  const admin = new pg.Pool({ connectionString: URL_, max: 1 });
  const publicCount = async (): Promise<number> => {
    const r = await admin.query(
      `SELECT (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname LIKE 'isabella\\_%')
            + (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'isabella%') AS n`);
    return Number((r.rows[0] as { n: string }).n);
  };
  const publicBefore = await publicCount();
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString: URL_, max: 12, options: `-c search_path=${schema}` });
  const db = drizzle(pool) as unknown as Db;

  try {
    const files = migrationFiles();
    await check(`MIGRACIONES: ${files.join(", ")} se aplican dos veces reubicadas en ${schema}`, async () => {
      expect(files.length >= 2, `se esperaban al menos 2 migraciones, hay ${files.length}`);
      for (let round = 0; round < 2; round++) for (const f of files) await pool.query(relocate(readFileSync(f, "utf8")));
    });
    await check("AISLAMIENTO: nada de isabella_* se creó ni cambió en public", async () => {
      expect((await publicCount()) === publicBefore, "el recuento en public cambió");
    });
    await check("ESQUEMA: tablas y columnas que exige el runtime existen", async () => {
      const r = await pool.query(`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = $1`, [schema]);
      const have = new Map<string, Set<string>>();
      for (const row of r.rows as { table_name: string; column_name: string }[]) {
        if (!have.has(row.table_name)) have.set(row.table_name, new Set());
        have.get(row.table_name)?.add(row.column_name);
      }
      const missing: string[] = [];
      for (const [t, cols] of Object.entries(REQUIRED)) {
        const got = have.get(t);
        if (!got) { missing.push(`tabla ${t}`); continue; }
        for (const c of cols) if (!got.has(c)) missing.push(`${t}.${c}`);
      }
      expect(missing.length === 0, `faltan: ${missing.join(", ")}`);
    });

    if (failed === 0) await runSuite(pool, db);
    else console.log("Se omite el resto: el esquema no cumple los requisitos del runtime.");
  } finally {
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }

  console.log(`\nResultado DB: ${passed} aprobados, ${failed} fallidos`);
  if (failed > 0) { console.error(failures.join("\n")); process.exit(1); }
}

async function runSuite(pool: pg.Pool, db: Db): Promise<void> {
  const insertModel = (id: string, ver: string, w: string, status: string, active: boolean) =>
    pool.query(`INSERT INTO isabella_models (id, model_name, model_version, weights_sha256, status, is_active) VALUES ($1,'isabella-core',$2,$3,$4,$5)`, [id, ver, w, status, active]);
  const A = randomUUID();
  const B = randomUUID();
  const wA = sha256Hex("pesos-A");
  const wB = sha256Hex("pesos-B");

  await check("RESTRICCIONES: activo solo en PRODUCTION y hash hexadecimal", async () => {
    await rejects(insertModel(randomUUID(), "x1", sha256Hex("x"), "STAGING", true));
    await rejects(insertModel(randomUUID(), "x2", "no-es-hex", "STAGING", false));
  });
  await insertModel(A, "1.0.0", wA, "PRODUCTION", true);
  await insertModel(B, "1.1.0", wB, "DEPRECATED", false);
  await check("RESTRICCIONES: un solo activo por nombre y (nombre, versión) únicos", async () => {
    await rejects(insertModel(randomUUID(), "2.0.0", sha256Hex("c"), "PRODUCTION", true));
    await rejects(insertModel(randomUUID(), "1.0.0", sha256Hex("d"), "STAGING", false));
  });
  await check("RECIBOS: veredicto y booleano deben ser consistentes", async () => {
    await rejects(pool.query(
      `INSERT INTO isabella_cryptographic_receipts (id, model_id, operation_type, crown_verdict, allow_equation_passed, msr_transaction_id, receipt_hash, receipt_signature)
       VALUES ($1,$2,'INFERENCE','ALLOW',false,'msr-v2:x',$3,'s')`, [randomUUID(), A, sha256Hex("r")]));
  });
  await check("RECIBOS: UPDATE/DELETE bloqueados por el trigger y modelo con recibos no se borra", async () => {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO isabella_cryptographic_receipts (id, model_id, operation_type, crown_verdict, allow_equation_passed, msr_transaction_id, receipt_hash, receipt_signature)
       VALUES ($1,$2,'INFERENCE','DENY',false,$3,$4,'s')`, [id, A, `msr-v2:${id}`, sha256Hex(id)]);
    await rejects(pool.query(`UPDATE isabella_cryptographic_receipts SET crown_verdict = 'ALLOW', allow_equation_passed = true WHERE id = $1`, [id]), "append-only");
    await rejects(pool.query(`DELETE FROM isabella_cryptographic_receipts WHERE id = $1`, [id]), "append-only");
    await rejects(pool.query(`DELETE FROM isabella_models WHERE id = $1`, [A]));
  });

  await check("COLA: 8 workers concurrentes reclaman 8 trabajos distintos (SKIP LOCKED)", async () => {
    await pool.query(`DELETE FROM isabella_ml_jobs`);
    for (let i = 0; i < 20; i++) await pool.query(`INSERT INTO isabella_ml_jobs (job_type, payload, priority) VALUES ('EVALUATE','{}'::jsonb,$1)`, [i]);
    const got = await Promise.all(Array.from({ length: 8 }, (_, i) => claimJob(db, `w${i}`, 60)));
    const ids = got.map((g) => g?.id ?? null);
    expect(ids.every((x) => x !== null) && new Set(ids).size === 8, "hubo nulos o duplicados");
    const r = await pool.query(`SELECT count(*)::int AS n FROM isabella_ml_jobs WHERE status = 'LEASED' AND attempts = 1`);
    expect((r.rows[0] as { n: number }).n === 8, "estado de lease incorrecto");
  });
  await check("COLA: prioridad, lease vencido, intentos agotados e idempotencia", async () => {
    await pool.query(`DELETE FROM isabella_ml_jobs`);
    await pool.query(`INSERT INTO isabella_ml_jobs (job_type, payload, priority) VALUES ('EVALUATE','{"n":"bajo"}'::jsonb,50),('EVALUATE','{"n":"alto"}'::jsonb,1)`);
    expect(((await claimJob(db, "w", 60))?.payload as { n?: string } | undefined)?.n === "alto", "no respetó prioridad");

    await pool.query(`DELETE FROM isabella_ml_jobs`);
    await pool.query(`INSERT INTO isabella_ml_jobs (job_type, payload, status, lease_owner, lease_expires_at, attempts) VALUES ('EVALUATE','{}'::jsonb,'LEASED','caido', now() - interval '1 minute', 1)`);
    const re = await claimJob(db, "w2", 60);
    expect(re !== null && re.attempts === 2, "no reclamó el lease vencido");

    await pool.query(`DELETE FROM isabella_ml_jobs`);
    await pool.query(`INSERT INTO isabella_ml_jobs (job_type, payload, status, lease_owner, lease_expires_at, attempts, max_attempts) VALUES ('EVALUATE','{}'::jsonb,'LEASED','caido', now() - interval '1 minute', 5, 5)`);
    const none = await claimJob(db, "w3", 60);
    const st = await pool.query(`SELECT status FROM isabella_ml_jobs`);
    expect(none === null && (st.rows[0] as { status: string }).status === "DEAD", "debía quedar DEAD");

    await pool.query(`DELETE FROM isabella_ml_jobs`);
    const ins = () => pool.query(`INSERT INTO isabella_ml_jobs (job_type, payload, idempotency_key) VALUES ('RETRAIN','{}'::jsonb,'k1')`);
    await ins();
    await rejects(ins());
  });
  await check("NONCES: 10 consumos concurrentes del mismo nonce, gana exactamente uno", async () => {
    const n = randomBytes(16).toString("hex");
    const res = await Promise.all(Array.from({ length: 10 }, () => consumeNonce(db, "ACTOR:eval", n)));
    expect(res.filter(Boolean).length === 1, `ganadores: ${res.filter(Boolean).length}`);
  });

  const pairs = FEDS.map((f) => [f, generateEd25519KeyPair()] as const);
  const aibomKeys = generateEd25519KeyPair();
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    TAMV_ISABELLA_FEDERATED_EXECUTION: "true",
    ISABELLA_AIBOM_PUBLIC_KEY_B64: aibomKeys.publicKeyB64,
    ISABELLA_AIBOM_PRIVATE_KEY_B64: aibomKeys.privateKeyB64,
    TAMV_PASS_PUBLIC_KEY_B64: generateEd25519KeyPair().publicKeyB64,
    MSR_V2_SIGNING_PRIVATE_KEY_B64: generateEd25519KeyPair().privateKeyB64,
    ISABELLA_GRANTS_JSON: JSON.stringify([{ actorId: "svc:f3-worker", operation: "ROLLBACK", modelId: "*", expiresAt: null }]),
  };
  for (const [f, k] of pairs) env[`TAMV_${f}_NODE_PUBLIC_KEY_B64`] = k.publicKeyB64;
  const cfg = loadRuntimeConfig(env);
  const f3Pair = pairs.find(([f]) => f === "F3")?.[1];
  const f3Pub = cfg.nodeKeys.get("F3");
  if (!f3Pair || !f3Pub) throw new Error("falta el par de F3");
  const identity = { actorId: "svc:f3-worker", privateKey: importPrivateKeyB64(f3Pair.privateKeyB64), publicKey: f3Pub };

  const beat = async (seq: number) => {
    const out = [];
    for (const [f, k] of pairs) {
      const hb = signHeartbeat({ federation: f, nodeId: `n-${f}`, seq, timestamp: new Date().toISOString(), nonce: randomBytes(16).toString("hex") }, importPrivateKeyB64(k.privateKeyB64));
      out.push(await ingestHeartbeat(db, hb, cfg.nodeKeys, new Date()));
    }
    return out;
  };

  await check("LATIDOS: 7 federaciones aceptadas -> malla operativa", async () => {
    const r = await beat(1000);
    expect(r.every((x) => x.accepted), JSON.stringify(r));
    const m = await getMeshStatus(db, new Date());
    expect(m.operational && m.stale.length === 0, JSON.stringify(m));
  });
  await check("LATIDOS: replay y seq no monótono se rechazan", async () => {
    const first = pairs[0];
    if (!first) throw new Error("sin pares");
    const priv = importPrivateKeyB64(first[1].privateKeyB64);
    const fields = { federation: "F1" as FederationId, nodeId: "n-F1", seq: 2000, timestamp: new Date().toISOString(), nonce: randomBytes(16).toString("hex") };
    const hb = signHeartbeat(fields, priv);
    const a = await ingestHeartbeat(db, hb, cfg.nodeKeys, new Date());
    const replay = await ingestHeartbeat(db, hb, cfg.nodeKeys, new Date());
    const old = await ingestHeartbeat(db, signHeartbeat({ ...fields, seq: 1500, nonce: randomBytes(16).toString("hex") }, priv), cfg.nodeKeys, new Date());
    expect(a.accepted, "el primero debía aceptarse");
    expect(!replay.accepted && replay.reasons.includes("HEARTBEAT_REPLAY"), JSON.stringify(replay));
    expect(!old.accepted && old.reasons.includes("HEARTBEAT_SEQ_NOT_MONOTONIC"), JSON.stringify(old));
  });
  await check("LATIDOS: >120 s -> stale; sweep marca operational=false; se recupera con latido nuevo", async () => {
    const future = new Date(Date.now() + 130_000);
    const m = await getMeshStatus(db, future);
    expect(!m.operational && m.stale.length === 7, JSON.stringify(m));
    expect((await sweepStaleFederations(db, future)) === 7, "sweep no marcó las 7");
    expect(!(await getMeshStatus(db, new Date())).operational, "con la bandera en false debía seguir no operativa");
    await beat(3000);
    expect((await getMeshStatus(db, new Date())).operational, "no se recuperó");
  });
  await check("LATIDOS: 120 s exactos vigentes, 120.001 s no", async () => {
    const r = await pool.query(`SELECT last_verified_at FROM isabella_federation_state WHERE federation = 'F1'`);
    const last = new Date((r.rows[0] as { last_verified_at: Date }).last_verified_at).getTime();
    expect((await getMeshStatus(db, new Date(last + 120_000), ["F1"])).operational, "120 s debía valer");
    expect(!(await getMeshStatus(db, new Date(last + 120_001), ["F1"])).operational, "120.001 s debía fallar");
  });

  const doc = buildAibomDocument({
    modelName: "isabella-core", modelVersion: "1.1.0", weightsSha256: wB, architecture: "x", license: "L", domain: "d", hyperparameters: {},
    datasets: [], createdBy: "eval", createdAtIso: new Date().toISOString(), federationDomain: "F5", nodeId: "n", nonce: randomBytes(8).toString("hex"),
    msrTransactionId: null, svpBundleDigest: sha256Hex("bundle-B"),
  });
  const signed = signAibom(doc, importPrivateKeyB64(aibomKeys.privateKeyB64));
  await pool.query(
    `INSERT INTO isabella_aibom_manifests (model_id, spdx_id, manifest_json, ed25519_signature, signed_payload_hash, signer_key_id) VALUES ($1,'urn:eval',$2::jsonb,$3,$4,$5)`,
    [B, JSON.stringify(signed.document), signed.signature, signed.canonicalSha256, signed.signerKeyId]);
  await pool.query(
    `INSERT INTO isabella_cryptographic_receipts (id, model_id, operation_type, crown_verdict, allow_equation_passed, msr_transaction_id, receipt_hash, receipt_signature)
     VALUES ($1,$2,'AIBOM_REGISTER','ALLOW',true,'msr-v2:fixture-B',$3,'fixture')`, [randomUUID(), B, sha256Hex("fixture")]);

  await check("EVIDENCIA: registrationMsrTx devuelve el recibo ALLOW de registro", async () => {
    expect((await registrationMsrTx(db, B)) === "msr-v2:fixture-B" && (await registrationMsrTx(db, A)) === null, "recibo incorrecto");
  });

  const rollbackJob = async (): Promise<string> => {
    await pool.query(`DELETE FROM isabella_ml_jobs`);
    const r = await pool.query(`INSERT INTO isabella_ml_jobs (job_type, model_id, payload, priority) VALUES ('ROLLBACK',$1,$2::jsonb,1) RETURNING id`,
      [A, JSON.stringify({ fromModelId: A, toModelId: B, reason: "eval" })]);
    return (r.rows[0] as { id: string }).id;
  };
  const states = async () => rowsOf<{ id: string; status: string; is_active: boolean }>((await pool.query(`SELECT id, status, is_active FROM isabella_models WHERE id IN ($1,$2)`, [A, B])).rows);

  await check("WORKER E2E: ROLLBACK con malla sana -> ALLOW, intercambia modelo activo y registra recibo", async () => {
    await beat(4000);
    const jobId = await rollbackJob();
    const res = await runWorkerOnce({ db, cfg, identity, workerId: "eval-worker", leaseSeconds: 60, now: () => new Date() });
    expect(res === "PROCESSED", `resultado=${res}`);
    const s = await states();
    const a = s.find((x) => x.id === A);
    const b = s.find((x) => x.id === B);
    expect(a?.is_active === false && a.status === "DEPRECATED" && b?.is_active === true && b.status === "PRODUCTION", JSON.stringify(s));
    const j = await pool.query(`SELECT status, payload->'result'->>'rolledBackTo' AS to_id FROM isabella_ml_jobs WHERE id = $1`, [jobId]);
    const jr = j.rows[0] as { status: string; to_id: string };
    expect(jr.status === "SUCCEEDED" && jr.to_id === B, "trabajo no completado");
    const rc = await pool.query(`SELECT crown_verdict FROM isabella_cryptographic_receipts WHERE model_id = $1 AND operation_type = 'ROLLBACK'`, [B]);
    expect(rc.rows.length === 1 && (rc.rows[0] as { crown_verdict: string }).crown_verdict === "ALLOW", "falta recibo ALLOW");
  });
  await check("WORKER E2E: latido perdido -> DENY fail-closed, estado intacto, trabajo reencolado y recibo DENY", async () => {
    await pool.query(`UPDATE isabella_models SET is_active = FALSE, status = 'DEPRECATED' WHERE id = $1`, [B]);
    await pool.query(`UPDATE isabella_models SET status = 'PRODUCTION', is_active = TRUE WHERE id = $1`, [A]);
    const jobId = await rollbackJob();
    const res = await runWorkerOnce({ db, cfg, identity, workerId: "eval-worker", leaseSeconds: 60, now: () => new Date(Date.now() + 130_000) });
    expect(res === "FAILED", `resultado=${res}`);
    const s = await states();
    expect(s.find((x) => x.id === A)?.is_active === true && s.find((x) => x.id === B)?.is_active === false, "el estado cambió pese a la denegación");
    const j = await pool.query(`SELECT status, attempts, last_error FROM isabella_ml_jobs WHERE id = $1`, [jobId]);
    const row = j.rows[0] as { status: string; attempts: number; last_error: string };
    expect(row.status === "QUEUED" && row.attempts === 1 && row.last_error.includes("SAFETY_HEARTBEAT_LOSS"), JSON.stringify(row));
    const rc = await pool.query(`SELECT count(*)::int AS n FROM isabella_cryptographic_receipts WHERE model_id = $1 AND operation_type = 'ROLLBACK' AND crown_verdict = 'DENY'`, [B]);
    expect((rc.rows[0] as { n: number }).n === 1, "falta recibo DENY");
  });
}

main().catch((e: unknown) => {
  console.error("Error fatal en la evaluación de integración:", e);
  process.exit(1);
});
