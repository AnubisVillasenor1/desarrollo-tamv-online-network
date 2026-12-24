import assert from "node:assert/strict";
import test from "node:test";
import { buildAccountErasureReport, deleteActionFrom, scanSqlUserReferences, scanDrizzleUserReferences } from "../scripts/audit-account-erasure.mjs";

test("classifies foreign-key delete actions conservatively", () => {
  assert.equal(deleteActionFrom("REFERENCES public.user(id) ON DELETE RESTRICT"), "RESTRICT");
  assert.equal(deleteActionFrom('REFERENCES "user"(id) ON DELETE SET NULL'), "SET NULL");
  assert.equal(deleteActionFrom("REFERENCES public.user(id)"), "NO ACTION");
});

test("finds restrictive SQL and Drizzle references to the user identity", () => {
  const sql = 'actor_user_id text NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT;\nuser_id text REFERENCES "user"(id) ON DELETE CASCADE;';
  const sqlRefs = scanSqlUserReferences(sql, "fixture.sql");
  assert.equal(sqlRefs.length, 2);
  assert.deepEqual(sqlRefs.map((item) => item.action), ["RESTRICT", "CASCADE"]);
  const drizzle = 'export const auditEvents = pgTable("audit_events", {\n actorUserId: text("actor_user_id").notNull().references(() => user.id, { onDelete: "restrict" }),\n})';
  const tsRefs = scanDrizzleUserReferences(drizzle, "fixture.ts");
  assert.equal(tsRefs.length, 1);
  assert.equal(tsRefs[0].table, "auditEvents");
  assert.equal(tsRefs[0].action, "RESTRICT");
});

test("blocks physical deletion when restrictive references or missing endpoint remain", () => {
  const report = buildAccountErasureReport({
    schemaFiles: [{ path: "schema.ts", content: 'export const auditEvents = pgTable("audit_events", { actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "restrict" }) })' }],
    migrationFiles: [{ path: "0001.sql", content: 'actor_user_id text REFERENCES public."user"(id) ON DELETE RESTRICT;' }],
    endpointExists: false,
  });
  assert.equal(report.decision, "BLOCKED_PENDING_ERASURE_POLICY");
  assert.equal(report.blockers.length, 2);
  assert.equal(report.endpointExists, false);
});

test("strict readiness remains blocked until retention policy is explicitly verified", () => {
  const report = buildAccountErasureReport({
    schemaFiles: [],
    migrationFiles: [],
    endpointExists: true,
    retentionPolicyVerified: false,
  });
  assert.equal(report.decision, "BLOCKED_PENDING_ERASURE_POLICY");
  assert.equal(report.retentionPolicyVerified, false);
});

test("does not borrow a neighboring foreign key's ON DELETE action", () => {
  const sql = 'owner_id text REFERENCES public."user"(id), actor_id text REFERENCES public."user"(id) ON DELETE RESTRICT;';
  const refs = scanSqlUserReferences(sql, "adjacent.sql");
  assert.deepEqual(refs.map((item) => item.action), ["NO ACTION", "RESTRICT"]);
});

test("explicitly verified retention policy only advances to manual validation", () => {
  const report = buildAccountErasureReport({
    schemaFiles: [],
    migrationFiles: [],
    endpointExists: true,
    retentionPolicyVerified: true,
  });
  assert.equal(report.decision, "READY_FOR_MANUAL_VALIDATION");
  assert.equal(report.retentionPolicyVerified, true);
  assert.ok(report.caveats.some((item) => item.includes("production foreign keys")));
});
