import test from "node:test";
import assert from "node:assert/strict";
import { resolveDatabaseUrl } from "../lib/db/database-url.ts";

test("database URL resolver prefers DATABASE_URL when configured", () => {
  assert.equal(
    resolveDatabaseUrl({ DATABASE_URL: " postgres://primary ", POSTGRES_URL: "postgres://fallback" }),
    "postgres://primary",
  );
});

test("database URL resolver uses the injected pooled Postgres URL", () => {
  assert.equal(resolveDatabaseUrl({ POSTGRES_URL: "postgres://pooled" }), "postgres://pooled");
});

test("database URL resolver checks remaining supported aliases in order", () => {
  assert.equal(
    resolveDatabaseUrl({ POSTGRES_PRISMA_URL: "postgres://prisma", POSTGRES_URL_NON_POOLING: "postgres://direct" }),
    "postgres://prisma",
  );
  assert.equal(resolveDatabaseUrl({ POSTGRES_URL_NON_POOLING: "postgres://direct" }), "postgres://direct");
});

test("database URL resolver ignores blank values", () => {
  assert.equal(resolveDatabaseUrl({ DATABASE_URL: "  ", POSTGRES_URL: " postgres://pooled " }), "postgres://pooled");
  assert.equal(resolveDatabaseUrl({}), undefined);
});
