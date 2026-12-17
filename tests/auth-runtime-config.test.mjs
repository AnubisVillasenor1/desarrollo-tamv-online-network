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
  isGitHubOAuthConfigured,
} from "../lib/auth-runtime-config.ts";

const SECRET = "a".repeat(AUTH_SECRET_MIN_LENGTH + 8);
const authFormSource = readFileSync(resolve("components/auth-form.tsx"), "utf8");
const signUpPageSource = readFileSync(resolve("app/sign-up/page.tsx"), "utf8");
const githubLinkPanelSource = readFileSync(resolve("components/portal/github-connection-panel.tsx"), "utf8");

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

test("GitHub OAuth is enabled only with both credentials and never implicitly links accounts", () => {
  assert.equal(isGitHubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: "secret" }), true);
  assert.equal(isGitHubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: " " }), false);
  assert.equal(isGitHubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: undefined, GITHUB_OAUTH_CLIENT_SECRET: "secret" }), false);
  const source = readFileSync(resolve("lib/auth.ts"), "utf8");
  assert.match(source, /requireEmailVerification: true/);
  assert.match(source, /disableImplicitLinking: true/);
});

test("GitHub signup requires policy acceptance, verified email proof and a consent callback", () => {
  assert.match(signUpPageSource, /githubEnabled=\{isGitHubOAuthConfigured\(process\.env\)\}/);
  assert.match(authFormSource, /authClient\.signIn\.social\(\{ provider: "github", callbackURL: callbackURL\.toString\(\) \}\)/);
  assert.match(authFormSource, /if \(!acceptedPolicy\)/);
  assert.match(authFormSource, /emailInput\?\.checkValidity\(\)/);
  assert.match(authFormSource, /proofResponse = await fetch\("\/api\/account\/consent\/proof"/);
  assert.match(authFormSource, /callbackURL = new URL\("\/portal\/consent"/);
});

test("existing TAMV users link GitHub only from a verified account session", () => {
  assert.match(githubLinkPanelSource, /authClient\.linkSocial\(\{\s*provider: "github"/);
  assert.match(githubLinkPanelSource, /if \(busy \|\| linked \|\| !emailVerified\) return/);
  assert.match(githubLinkPanelSource, /\/portal\/perfil\?github=linked/);
  assert.doesNotMatch(githubLinkPanelSource, /accessToken|clientSecret|refreshToken/);
});
