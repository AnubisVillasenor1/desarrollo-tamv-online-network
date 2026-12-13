import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("password auth requires email verification and configures reset delivery", () => {
  const auth = read("../lib/auth.ts");
  assert.match(auth, /requireEmailVerification:\s*true/);
  assert.match(auth, /from "next\\/server"/);
  assert.match(auth, /after\\(async/);
  assert.match(auth, /sendResetPassword:\s*async/);
  assert.match(auth, /emailVerification:\s*\{[\s\S]*sendVerificationEmail:\s*async/);
  assert.match(auth, /scheduleAuthMail\(\{ kind: "verify-email"/);
  assert.match(auth, /scheduleAuthMail\(\{ kind: "reset-password"/);
});

test("Isabella lexical search uses the versioned local corpus without a database lookup", () => {
  const route = read("../app/api/isabella/search/route.ts");
  assert.match(route, /loadCorpus\(\)/);
  assert.match(route, /data\/isabella\/corpus\.json/);
  assert.doesNotMatch(route, /from ["']@\/lib\/db/);
  assert.match(route, /limit: 30/);
});

test("Isabella lexical search has a dedicated OpenAPI contract", () => {
  const spec = read("../docs/api/openapi-isabella-search-v1.yaml");
  assert.match(spec, /\/api\/isabella\/search:/);
  assert.match(spec, /operationId: searchIsabellaLocalCorpus/);
  assert.match(spec, /"422":/);
  assert.match(spec, /"429":/);
  assert.match(spec, /"503":/);
});
