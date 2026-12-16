import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const form = readFileSync(resolve(process.cwd(), "components/auth-form.tsx"), "utf8");
const auth = readFileSync(resolve(process.cwd(), "lib/auth.ts"), "utf8");
const signupPage = readFileSync(resolve(process.cwd(), "app/sign-up/page.tsx"), "utf8");
const portalPage = readFileSync(resolve(process.cwd(), "app/portal/page.tsx"), "utf8");

test("registration requires a matching confirmation and sends a verified consent callback", () => {
  assert.match(form, /confirmPassword/);
  assert.match(form, /password !== confirmPassword/);
  assert.match(form, /if \(isSignUp && password !== confirmPassword\)/);
  assert.match(form, /authClient\.signUp\.email\(\{ email: normalizedEmail, password, name: normalizedName, callbackURL \}\)/);
  assert.match(form, /\/api\/account\/consent\/proof/);
  assert.match(form, /setVerificationSent\(true\)/);
  assert.doesNotMatch(form, /fetch\("\/api\/account\/consent"/);
});

test("registration normalizes email and trims the account name before submission", () => {
  assert.match(form, /email\.trim\(\)\.toLowerCase\(\)/);
  assert.match(form, /name\.trim\(\)/);
  assert.match(form, /normalizedEmail/);
  assert.match(form, /normalizedName/);
});

test("registration requires privacy policy acceptance in the UI and keeps the policy link available", () => {
  assert.match(form, /if \(isSignUp && !acceptedPolicy\)/);
  assert.match(form, /acceptedPolicy/);
  assert.match(form, /\/privacidad/);
});

test("signup keeps the safe internal redirect and sends authenticated users away from signup", () => {
  assert.match(signupPage, /resolveInternalRedirect/);
  assert.match(signupPage, /getServerSession/);
  assert.match(signupPage, /if \(session\?\.user\) redirect\(redirectTo\)/);
});

test("the portal requires a real server session and scopes user data to the account", () => {
  assert.match(portalPage, /await requireUser\(\)/);
  assert.match(portalPage, /getUserResearchProfile\(account\.id\)/);
  assert.match(portalPage, /getPortalCounts\(account\.id\)/);
});

test("policy acceptance is finalized only for a verified session with a matching signed proof", () => {
  const consentApi = readFileSync(resolve(process.cwd(), "app/api/account/consent/route.ts"), "utf8");
  const completionPage = readFileSync(resolve(process.cwd(), "app/portal/consent/page.tsx"), "utf8");
  assert.match(consentApi, /session\.user\.emailVerified/);
  assert.match(consentApi, /verifyAccountPolicyProof\(parsed\.data\.proof, session\.user\.email\)/);
  assert.match(completionPage, /requireUser\(callbackPath\)/);
  assert.match(completionPage, /verifyAccountPolicyProof\(proof, account\.email\)/);
});

test("authentication remains configured for email/password with explicit verification and safe sign-in defaults", () => {
  assert.match(auth, /emailAndPassword:\s*\{/);
  assert.match(auth, /enabled:\s*true/);
  assert.match(auth, /autoSignIn:\s*false/);
  assert.match(auth, /requireEmailVerification:\s*true/);
  assert.match(auth, /sendResetPassword:\s*async/);
  assert.match(auth, /emailVerification:\s*\{/);
  assert.match(auth, /sendVerificationEmail:\s*async/);
});
