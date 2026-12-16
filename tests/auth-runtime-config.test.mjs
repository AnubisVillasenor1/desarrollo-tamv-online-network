import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  AuthConfigurationError,
  AUTH_SECRET_MIN_LENGTH,
  assertAuthRuntimeConfig,
  createAuthRuntimeConfig,
  resolveAuthBaseURL,
} from "../lib/auth-runtime-config.ts";

const SECRET = "a".repeat(AUTH_SECRET_MIN_LENGTH + 8);

function env(overrides = {}) {
  return {
    NODE_ENV: "production",
    APP_URL: "https://tamv.online",
    BETTER_AUTH_SECRET: SECRET,
    ...overrides,
  };
}

test("production auth passes with a high-entropy secret and canonical HTTPS origin", () => {
  assert.doesNotThrow(() => assertAuthRuntimeConfig(env()));
  assert.equal(resolveAuthBaseURL(env()), "https://tamv.online");
});

test("production auth rejects a missing, short or whitespace-only secret", () => {
  for (const BETTER_AUTH_SECRET of [undefined, "", "x".repeat(AUTH_SECRET_MIN_LENGTH - 1), "   "]) {
    assert.throws(
      () => assertAuthRuntimeConfig(env({ BETTER_AUTH_SECRET })),
      AuthConfigurationError,
    );
  }
});

test("production auth rejects missing, non-HTTPS or credential-bearing origins", () => {
  for (const APP_URL of [undefined, "", "http://tamv.online", "https://user:pw@tamv.online", "not a url"]) {
    assert.throws(
      () => assertAuthRuntimeConfig(env({ APP_URL, BETTER_AUTH_URL: undefined, VERCEL_URL: undefined, VERCEL_PROJECT_PRODUCTION_URL: undefined })),
      AuthConfigurationError,
    );
  }
});

test("Vercel origins are accepted as canonical HTTPS fallbacks", () => {
  const candidate = env({
    APP_URL: undefined,
    BETTER_AUTH_URL: undefined,
    VERCEL_PROJECT_PRODUCTION_URL: "tamv-online-network.vercel.app",
  });
  assert.equal(resolveAuthBaseURL(candidate), "https://tamv-online-network.vercel.app");
  assert.doesNotThrow(() => assertAuthRuntimeConfig(candidate));
});

test("development uses the exact v0 runtime URL when it is the only canonical origin", () => {
  const candidate = env({
    NODE_ENV: "development",
    APP_URL: undefined,
    BETTER_AUTH_URL: undefined,
    VERCEL_URL: undefined,
    VERCEL_PROJECT_PRODUCTION_URL: undefined,
    V0_RUNTIME_URL: "https://preview-example.v0.build",
  });
  assert.equal(resolveAuthBaseURL(candidate), "https://preview-example.v0.build");
});

test("development permits localhost HTTP but never exposes the secret", () => {
  const candidate = env({ NODE_ENV: "development", APP_URL: "http://localhost:3000", BETTER_AUTH_SECRET: undefined });
  assert.equal(resolveAuthBaseURL(candidate), "http://localhost:3000");
  assert.doesNotThrow(() => assertAuthRuntimeConfig(candidate));
  assert.equal(JSON.stringify(createAuthRuntimeConfig(candidate)).includes(SECRET), false);
});

test("construction never falls back to Better Auth's default secret and never throws during build", () => {
  const unconfigured = env({ BETTER_AUTH_SECRET: undefined, APP_URL: undefined, BETTER_AUTH_URL: undefined, VERCEL_URL: undefined, VERCEL_PROJECT_PRODUCTION_URL: undefined });
  const first = createAuthRuntimeConfig(unconfigured);
  const second = createAuthRuntimeConfig(unconfigured);

  assert.equal(first.ephemeralSecret, true);
  assert.equal(first.placeholderBaseURL, true);
  assert.ok(first.secret.length >= AUTH_SECRET_MIN_LENGTH);
  assert.notEqual(first.secret, second.secret);
  assert.throws(() => assertAuthRuntimeConfig(unconfigured), AuthConfigurationError);
});

test("lib/auth.ts wires the runtime guard into the Better Auth object", () => {
  const source = readFileSync(resolve("lib/auth.ts"), "utf8");
  assert.match(source, /assertAuthRuntimeConfig/);
  assert.match(source, /secret: authRuntime\.secret/);
  assert.match(source, /baseURL: authRuntime\.baseURL/);
  assert.match(source, /property === "handler"/);
  assert.match(source, /property === "api"/);
});
