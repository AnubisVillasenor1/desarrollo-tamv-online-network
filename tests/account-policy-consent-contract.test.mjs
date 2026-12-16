import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const policy = readFileSync(resolve(process.cwd(), "lib/account-policy.ts"), "utf8");
const schema = readFileSync(resolve(process.cwd(), "lib/db/schema.ts"), "utf8");
const migration = readFileSync(resolve(process.cwd(), "migrations/0010_account_policy_consents.sql"), "utf8");
const route = readFileSync(resolve(process.cwd(), "app/api/account/consent/route.ts"), "utf8");
const form = readFileSync(resolve(process.cwd(), "components/auth-form.tsx"), "utf8");
const confirmation = readFileSync(resolve(process.cwd(), "components/portal/consent-confirmation.tsx"), "utf8");

test("account policy consent has a stable, explicit version marker", () => {
  assert.match(policy, /TAMV-PRIVACY-PARTICIPATION-2026-12-01-v1/);
  assert.match(policy, /not a claim of legal approval/i);
});

test("consent schema binds acceptance to the authenticated account and one policy version", () => {
  assert.match(schema, /accountPolicyConsents = pgTable\("account_policy_consents"/);
  assert.match(schema, /account_policy_consents_user_policy_version_uq/);
  assert.match(migration, /REFERENCES public\."user"\(id\) ON DELETE CASCADE/);
  assert.match(migration, /UNIQUE INDEX IF NOT EXISTS account_policy_consents_user_policy_version_uq/);
});

test("consent endpoint enforces same-origin, authenticated session and server-side timestamp", () => {
  assert.match(route, /isSameOriginRequest\(request\)/);
  assert.match(route, /auth\.api\.getSession\(\{ headers: request\.headers \}\)/);
  assert.match(route, /policyVersion: z\.literal\(ACCOUNT_POLICY_VERSION\)/);
  assert.match(route, /acceptedAt: new Date\(\)/);
  assert.match(route, /\.onConflictDoNothing\(\)/);
  assert.doesNotMatch(route, /acceptedAt:\s*parsed\.data/);
});

test("registration creates a signed consent proof and final confirmation can be retried without resubmitting signup", () => {
  assert.match(form, /fetch\("\/api\/account\/consent\/proof"/);
  assert.match(form, /accepted: true, email: normalizedEmail, policyVersion: ACCOUNT_POLICY_VERSION/);
  assert.match(form, /verificationCallback\.searchParams\.set\("proof", proofPayload\.proof\)/);
  assert.match(form, /authClient\.signUp\.email\(\{ email: normalizedEmail, password, name: normalizedName, callbackURL \}\)/);
  assert.match(form, /setVerificationSent\(true\)/);
  assert.doesNotMatch(form, /fetch\("\/api\/account\/consent"/);
  assert.match(confirmation, /fetch\("\/api\/account\/consent"/);
  assert.match(confirmation, /credentials: "same-origin"/);
  assert.match(confirmation, /finally \{\s*setPending\(false\)/);
  assert.match(confirmation, /disabled=\{pending\}/);
});
