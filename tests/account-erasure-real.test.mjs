import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  ACCOUNT_ERASURE_POLICY_VERSION,
  ACCOUNT_ERASED_DISPLAY_NAME,
  AccountErasureError,
  eraseAccount,
  erasedEmailFor,
} from "../lib/account-erasure.ts";
import { ACCOUNT_ERASURE_BLOCKED_CODE, accountErasureGate } from "../lib/account-erasure-gate.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("compuerta de baja: cerrada por defecto, abierta solo con la variable explícita", () => {
  const closed = accountErasureGate({});
  assert.equal(closed.enabled, false);
  assert.equal(closed.code, ACCOUNT_ERASURE_BLOCKED_CODE);
  assert.ok(closed.blockers.length >= 3);
  assert.match(closed.blockers.join(" "), /RESTRICT/);
  assert.match(closed.nextSteps.join(" "), /retención/);

  assert.equal(accountErasureGate({ TAMV_ACCOUNT_ERASURE_ENABLED: "false" }).enabled, false);
  assert.equal(accountErasureGate({ TAMV_ACCOUNT_ERASURE_ENABLED: "1" }).enabled, false);
  const open = accountErasureGate({ TAMV_ACCOUNT_ERASURE_ENABLED: "true" });
  assert.equal(open.enabled, true);
  assert.deepEqual(open.blockers, []);
});

test("seudónimo de correo es determinista, único y no reversible", () => {
  const first = erasedEmailFor("user-1");
  assert.equal(first, erasedEmailFor("user-1"));
  assert.notEqual(first, erasedEmailFor("user-2"));
  assert.match(first, /^deleted\+[a-f0-9]{32}@deleted\.invalid$/);
  assert.equal(first.includes("user-1"), false);
});

function fakeErasureClient({ userRow, failOnUpdate = false, tables = new Set([
  "session",
  "account",
  "verification",
  "web_push_subscriptions",
  "notification_preferences",
  "account_erasure_log",
]) } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (/^BEGIN$/.test(sql.trim()) || /^COMMIT$/.test(sql.trim()) || /^ROLLBACK$/.test(sql.trim())) {
        return { rows: [], rowCount: 0 };
      }
      if (/to_regclass/.test(sql)) {
        const table = String(values[0] ?? "").replace(/^public\./, "");
        return { rows: [{ present: tables.has(table) }], rowCount: 1 };
      }
      if (/SELECT id, email, deleted_at FROM public\."user"/.test(sql)) {
        return { rows: userRow ? [userRow] : [], rowCount: userRow ? 1 : 0 };
      }
      if (/DELETE FROM public\.verification/.test(sql)) return { rows: [], rowCount: 2 };
      if (/DELETE FROM public\."session"/.test(sql)) return { rows: [], rowCount: 3 };
      if (/DELETE FROM public\."account"/.test(sql)) return { rows: [], rowCount: 1 };
      if (/DELETE FROM public\."web_push_subscriptions"/.test(sql)) return { rows: [], rowCount: 4 };
      if (/DELETE FROM public\."notification_preferences"/.test(sql)) return { rows: [], rowCount: 1 };
      if (/UPDATE public\."user"/.test(sql)) {
        if (failOnUpdate) throw new Error("fallo simulado de escritura");
        return { rows: [], rowCount: 1 };
      }
      if (/INSERT INTO public\.account_erasure_log/.test(sql)) return { rows: [], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
  };
}

test("eraseAccount borra datos personales y anonimiza la cuenta en una transacción", async () => {
  const client = fakeErasureClient({
    userRow: { id: "user-1", email: "persona@example.org", deleted_at: null },
  });
  const report = await eraseAccount(client, { userId: "user-1", now: new Date("2026-12-27T12:00:00Z") });

  const sqls = client.calls.map((call) => call.sql.trim());
  assert.equal(sqls[0], "BEGIN");
  assert.equal(sqls[sqls.length - 1], "COMMIT");
  assert.equal(sqls.includes("ROLLBACK"), false);

  assert.deepEqual(report.deleted, {
    verification: 2,
    session: 3,
    account: 1,
    web_push_subscriptions: 4,
    notification_preferences: 1,
  });
  assert.equal(report.anonymized, true);
  assert.equal(report.policyVersion, ACCOUNT_ERASURE_POLICY_VERSION);
  assert.equal(report.completedAt, "2026-12-27T12:00:00.000Z");

  const verificationDelete = client.calls.find((call) => /DELETE FROM public\.verification/.test(call.sql));
  assert.deepEqual(verificationDelete.values, ["persona@example.org"]);

  const update = client.calls.find((call) => /UPDATE public\."user"/.test(call.sql));
  assert.equal(update.values[0], "user-1");
  assert.equal(update.values[1], ACCOUNT_ERASED_DISPLAY_NAME);
  assert.match(update.values[2], /^deleted\+[a-f0-9]{32}@deleted\.invalid$/);
  assert.equal(update.values[2].includes("persona@example.org"), false);
  assert.match(update.sql, /"emailVerified" = false/);
  assert.match(update.sql, /deleted_at = COALESCE\(deleted_at/);

  const log = client.calls.find((call) => /INSERT INTO public\.account_erasure_log/.test(call.sql));
  assert.equal(log.values[0], "user-1");
  const loggedReport = JSON.parse(log.values[2]);
  assert.equal(loggedReport.anonymized, true);
  assert.equal(JSON.stringify(loggedReport).includes("persona@example.org"), false);
});

test("eraseAccount revierte todo si la cuenta no existe o falla la escritura", async () => {
  const missing = fakeErasureClient({ userRow: null });
  await assert.rejects(
    () => eraseAccount(missing, { userId: "fantasma" }),
    (error) => error instanceof AccountErasureError && error.code === "ACCOUNT_ERASURE_NOT_FOUND",
  );
  assert.ok(missing.calls.some((call) => call.sql.trim() === "ROLLBACK"));
  assert.equal(missing.calls.some((call) => call.sql.trim() === "COMMIT"), false);

  const broken = fakeErasureClient({
    userRow: { id: "user-1", email: "persona@example.org", deleted_at: null },
    failOnUpdate: true,
  });
  await assert.rejects(
    () => eraseAccount(broken, { userId: "user-1" }),
    (error) => error instanceof AccountErasureError && error.code === "ACCOUNT_ERASURE_FAILED",
  );
  assert.ok(broken.calls.some((call) => call.sql.trim() === "ROLLBACK"));
  assert.equal(broken.calls.some((call) => call.sql.trim() === "COMMIT"), false);
});

test("migración 0070 y ruta mantienen el contrato declarado", () => {
  const migration = read("migrations/0070_account_erasure.sql");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS deleted_at timestamptz/);
  assert.match(migration, /ON DELETE SET NULL/);
  assert.match(migration, /confdeltype IN \('r', 'a'\)/);
  assert.match(migration, /NOT att\.attnotnull/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.account_erasure_log/);

  const route = read("app/api/account/delete/route.ts");
  assert.match(route, /accountErasureGate\(\)/);
  assert.match(route, /eraseAccount\(client, \{ userId: session\.user\.id \}\)/);
  assert.match(route, /deleted: true/);
  assert.match(route, /deleted: false/);
  assert.match(route, /409/);
  assert.match(route, /client\?\.release\(\)/);

  const policy = read("docs/governance/POLITICA-RETENCION-ELIMINACION-CUENTAS.md");
  assert.match(policy, /anonimizan/);
  assert.match(policy, /TAMV_ACCOUNT_ERASURE_ENABLED=true/);
  assert.match(read(".env.example"), /^TAMV_ACCOUNT_ERASURE_ENABLED=false$/m);
});
