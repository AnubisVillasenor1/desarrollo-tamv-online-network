import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../app/membresias/page.tsx", import.meta.url), "utf8");
const formation = await readFile(new URL("../app/formacion/page.tsx", import.meta.url), "utf8");
const readiness = await readFile(new URL("../lib/billing/checkout-readiness.ts", import.meta.url), "utf8");
const checkout = await readFile(new URL("../components/membership-checkout.tsx", import.meta.url), "utf8");

test("membership checkout remains fail-closed across all entry points", () => {
  for (const marker of [
    'billingMode === "live"',
    'process.env.VERCEL_ENV === "production"',
    'Boolean(secret?.startsWith("sk_live_"))',
    'Boolean(webhookSecret)',
    "approvalsPresent",
    "taxConfigurationValid",
  ]) assert.ok(readiness.includes(marker), "missing live gate marker: " + marker);
  for (const marker of [
    "export function isTestMembershipCheckoutReady()",
    "export function isLiveMembershipCheckoutReady()",
    "export function isMembershipCheckoutReady()",
    'billingMode === "test"',
    'secret?.startsWith("sk_test_")',
  ]) assert.ok(readiness.includes(marker), "missing readiness marker: " + marker);

  assert.match(page, /isMembershipCheckoutReady\(\)/);
  assert.match(formation, /isMembershipCheckoutReady\(\)/);
  assert.match(page, /enabled=\{checkoutReady\}/);
  assert.match(formation, /enabled=\{checkoutReady\}/);
  assert.match(page, /El checkout no está habilitado en esta configuración de despliegue/);
  assert.match(formation, /El checkout no está habilitado en este despliegue/);
  assert.match(checkout, /enabled = false/);
  assert.match(checkout, /disabled=\{!available \|\| !enabled \|\| busy \|\| !termsAccepted \|\| \(planId === "business" && businessName\.trim\(\)\.length < 2\)\}/);
  assert.match(checkout, /Cobro live no habilitado/);
});

test("business membership does not promise unimplemented team seats", () => {
  assert.match(page, /Employee seats, invitations, corporate roles, shared workspaces/);
  assert.match(page, /asientos para empleados, invitaciones, roles corporativos/);
});
