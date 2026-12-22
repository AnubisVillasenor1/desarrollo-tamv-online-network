import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const route = readFileSync(resolve(process.cwd(), "app/api/auth/[...all]/route.ts"), "utf8");

test("sensitive authentication endpoints use the shared distributed limiter", () => {
  for (const path of [
    "sign-in\\/email",
    "sign-up\\/email",
    "forget-password",
    "reset-password",
    "send-verification-email",
    "change-password",
    "verify-email",
  ]) {
    assert.ok(route.includes(path), "missing sensitive auth route matcher: " + path);
  }
  assert.match(route, /scope:\s*"auth-sensitive"/);
  assert.match(route, /limit:\s*20\b/);
  assert.match(route, /windowMs:\s*10 \* 60 \* 1000/);
  assert.match(route, /if \(rateLimited\) return rateLimited/);
});

test("non-sensitive auth requests are delegated without the sensitive-operation limiter", () => {
  assert.match(route, /const requiresAbuseLimit = SENSITIVE_AUTH_PATHS\.some/);
  assert.match(route, /if \(requiresAbuseLimit\) \{/);
  assert.match(route, /return authHandler\.POST\(request\)/);
  assert.match(route, /export async function GET\(request: Request\)/);
});

test("session reads fail closed to anonymous when the database is unreachable", () => {
  assert.match(route, /await authHandler\.GET\(request\)/);
  assert.match(route, /async function databaseReachable\(\)/);
  assert.match(route, /pool\.query\("select 1"\)/);
  assert.match(route, /pathname\.endsWith\("\/get-session"\)/);
  assert.match(route, /return Response\.json\(null, \{ status: 200, headers: NO_STORE \}\)/);
});
