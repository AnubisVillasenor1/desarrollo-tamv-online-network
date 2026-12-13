import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  MemoryOracleStore,
  TokenOracle,
  computeChildReceiptHash,
} from "../lib/msr/v2/index.ts";
import { createMigrationPlan, loadMigrationFiles } from "../scripts/db-migration-contract.mjs";

const FEDERATION = 3;
const PARENT = "aa".repeat(32);
const CHILD_1 = "11".repeat(32);
const CHILD_2 = "22".repeat(32);
const CHILD_3 = "33".repeat(32);

const allow = () => ({ decision: "ALLOW", reason: "test" });

function setup(options = {}) {
  const clock = { now: 1_000_000 };
  const store = new MemoryOracleStore(() => clock.now);
  store.registerParent(FEDERATION, PARENT);
  const oracle = new TokenOracle(store, { policyCheck: allow, ...options });
  return { clock, store, oracle };
}

test("carril fuerte: un token por padre, consumo idempotente y fork bloqueado", async () => {
  const { oracle } = setup();
  const token = await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a");
  assert.notEqual(token, "DENY");
  assert.equal(token.lane, "strong_k1");
  assert.equal(token.k, 1);

  assert.equal(await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a"), "DENY");
  assert.equal(await oracle.consumeToken(token, CHILD_1), "OK");
  assert.equal(await oracle.consumeToken(token, CHILD_1), "OK");
  assert.equal(await oracle.consumeToken(token, CHILD_2), "FORK_LIMIT");
  assert.equal(await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a"), "DENY");
});

test("un token expirado no autoriza un hijo y el padre puede reutilizarse", async () => {
  const { clock, oracle } = setup({ ttlMs: 1_000 });
  const token = await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a");
  assert.notEqual(token, "DENY");

  clock.now += 1_001;
  assert.equal(await oracle.consumeToken(token, CHILD_1), "EXPIRED");

  const renewed = await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a");
  assert.notEqual(renewed, "DENY");
  assert.equal(await oracle.consumeToken(renewed, CHILD_1), "OK");
});

test("carril eventual: k hijos por padre y luego DENY", async () => {
  const { oracle } = setup({ eventualK: 2 });
  const first = await oracle.getToken(FEDERATION, PARENT, "eventual_kn", "actor-a");
  const second = await oracle.getToken(FEDERATION, PARENT, "eventual_kn", "actor-a");
  assert.notEqual(first, "DENY");
  assert.notEqual(second, "DENY");
  assert.equal(first.k, 2);

  assert.equal(await oracle.consumeToken(first, CHILD_1), "OK");
  assert.equal(await oracle.consumeToken(second, CHILD_2), "OK");
  assert.equal(await oracle.getToken(FEDERATION, PARENT, "eventual_kn", "actor-a"), "DENY");
});

test("rechaza padres desconocidos, entradas inválidas y políticas DENY", async () => {
  const { store, oracle } = setup();
  const unknown = "bb".repeat(32);
  assert.equal(await oracle.getToken(FEDERATION, unknown, "strong_k1", "actor-a"), "DENY");
  assert.equal(await oracle.getToken(0, PARENT, "strong_k1", "actor-a"), "DENY");
  assert.equal(await oracle.getToken(FEDERATION, "no-es-hash", "strong_k1", "actor-a"), "DENY");
  assert.equal(await oracle.getToken(FEDERATION, PARENT, "strong_k1", ""), "DENY");
  assert.equal(await oracle.getToken(FEDERATION, "genesis", "strong_k1", "actor-a") !== "DENY", true);

  const denied = new TokenOracle(store, {
    policyCheck: () => ({ decision: "DENY", reason: "policy" }),
  });
  assert.equal(await denied.getToken(FEDERATION, PARENT, "strong_k1", "actor-a"), "DENY");

  const token = await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a");
  assert.equal(await oracle.consumeToken(token, "no-es-hash"), "INVALID_INPUT");
  assert.equal(await oracle.consumeToken(token, CHILD_1, { sha256: "no", epoch: 1 }), "INVALID_INPUT");
  assert.equal(
    await oracle.consumeToken({ ...token, parentHash: unknown }, CHILD_1),
    "PARENT_MISMATCH",
  );
});

test("reapExpiredTokens elimina solo tokens no consumidos y vencidos", async () => {
  const { clock, store, oracle } = setup({ ttlMs: 1_000 });
  const consumed = await oracle.getToken(FEDERATION, PARENT, "strong_k1", "actor-a");
  assert.notEqual(consumed, "DENY");
  assert.equal(await oracle.consumeToken(consumed, CHILD_1), "OK");

  store.registerParent(FEDERATION, "cc".repeat(32));
  const pending = await oracle.getToken(FEDERATION, "cc".repeat(32), "strong_k1", "actor-a");
  assert.notEqual(pending, "DENY");

  clock.now += 1_001;
  assert.equal(await oracle.reapExpiredTokens(), 1);
  assert.equal(await oracle.reapExpiredTokens(), 0);
});

test("computeChildReceiptHash es determinista y separa payloads", () => {
  const input = {
    federationId: FEDERATION,
    parentHash: PARENT,
    lane: "strong_k1",
    actor: "actor-a",
    payloadHash: CHILD_1,
    seq: 1,
  };
  const digest = computeChildReceiptHash(input);
  assert.match(digest, /^[0-9a-f]{64}$/u);
  assert.equal(digest, computeChildReceiptHash({ ...input }));
  assert.notEqual(digest, computeChildReceiptHash({ ...input, seq: 2 }));
});

test("la migración 0033 es aditiva, depende de 0032 y protege tokens y reservas", async () => {
  const migration = await readFile(
    new URL("../migrations/0033_msr_v2_token_oracle.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.msr_v2_oracle_tokens/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.msr_v2_oracle_reservations/u);
  assert.match(migration, /idx_msr_v2_oracle_strong_k1/u);
  assert.match(migration, /idx_msr_v2_oracle_strong_single_child/u);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON public\.msr_v2_oracle_tokens/u);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON public\.msr_v2_oracle_reservations/u);
  assert.match(migration, /un token consumido no se borra/u);
  assert.match(migration, /un token solo puede consumirse una vez/u);
  assert.match(migration, /REFERENCES public\.msr_v2_federations\(federation_id\)/u);
  assert.doesNotMatch(
    migration,
    /ALTER TABLE public\.msr_v2_(?:votes|quorum_certs|receipt_edges|hwm_attestations)/u,
  );
});

test("el plan de migraciones acepta la colisión histórica 0031 e incluye 0033", async () => {
  const migrations = await loadMigrationFiles(fileURLToPath(new URL("../migrations/", import.meta.url)));
  const plan = createMigrationPlan({
    migrations,
    trackingTableExists: true,
    databaseIdentity: {
      database: "test",
      role: "test",
      schema: "public",
      serverAddress: "local",
      serverPort: null,
    },
  });
  assert.ok(plan.pending.some(({ name }) => name === "0033_msr_v2_token_oracle.sql"));
});
