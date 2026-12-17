import test from "node:test";
import assert from "node:assert/strict";
import { sendAuthMail, AuthMailConfigurationError } from "../lib/email/auth-mail.ts";

const env = {
  RESEND_API_KEY: "re_test_key",
  AUTH_EMAIL_FROM: "TAMV <auth@example.com>",
  BETTER_AUTH_URL: "https://tamv.online",
  NODE_ENV: "test",
};

test("auth email fails closed when provider configuration is missing", async () => {
  await assert.rejects(
    sendAuthMail({ kind: "verify-email", to: "user@example.com", actionUrl: "https://tamv.online/verify" }, {}),
    AuthMailConfigurationError,
  );
});

test("auth email rejects malformed recipients, insecure URLs, and foreign origins", async () => {
  await assert.rejects(
    sendAuthMail({ kind: "verify-email", to: "not-an-email", actionUrl: "https://tamv.online/verify" }, env, async () => new Response("{}", { status: 200 })),
    TypeError,
  );
  await assert.rejects(
    sendAuthMail({ kind: "reset-password", to: "user@example.com", actionUrl: "http://attacker.example/reset" }, env, async () => new Response("{}", { status: 200 })),
    /HTTPS/,
  );
  await assert.rejects(
    sendAuthMail({ kind: "reset-password", to: "user@example.com", actionUrl: "https://attacker.example/reset" }, env, async () => new Response("{}", { status: 200 })),
    /configured authentication origin/,
  );
});

test("auth mail origin precedence matches the canonical auth runtime", async () => {
  const envWithConflictingOrigins = {
    ...env,
    APP_URL: "https://tamv.online",
    BETTER_AUTH_URL: "https://legacy.example",
  };
  let requested = false;
  await sendAuthMail({
    kind: "verify-email",
    to: "user@example.com",
    actionUrl: "https://tamv.online/verify",
  }, envWithConflictingOrigins, async () => {
    requested = true;
    return new Response("{}", { status: 200 });
  });
  assert.equal(requested, true);
});

test("auth mail falls back to the next valid canonical origin when APP_URL is invalid", async () => {
  let requested = false;
  await sendAuthMail({
    kind: "verify-email",
    to: "user@example.com",
    actionUrl: "https://tamv.online/verify",
  }, {
    ...env,
    APP_URL: "://invalid",
    BETTER_AUTH_URL: "https://tamv.online",
  }, async () => {
    requested = true;
    return new Response("{}", { status: 200 });
  });
  assert.equal(requested, true);
});

test("auth email sends a bounded server-side request without exposing provider details", async () => {
  let request;
  const fetcher = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
  };
  await sendAuthMail({
    kind: "reset-password",
    to: "user@example.com",
    actionUrl: "https://tamv.online/reset?token=opaque&source=mail",
  }, env, fetcher);

  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization, "Bearer re_test_key");
  assert.equal(request.options.cache, "no-store");
  const payload = JSON.parse(request.options.body);
  assert.equal(payload.to[0], "user@example.com");
  assert.match(payload.subject, /Restablece tu contraseña/);
  assert.ok(payload.text.includes("https://tamv.online/reset?token=opaque&source=mail"));
  assert.ok(payload.html.includes('href="https://tamv.online/reset?token=opaque&amp;source=mail"'));
  assert.ok(!payload.html.includes('href="https://tamv.online/reset?token=opaque&source=mail"'));
});

test("Resend domain integration supplies a safe sender and the exact v0 origin", async () => {
  let payload;
  await sendAuthMail({
    kind: "verify-email",
    to: "user@example.com",
    actionUrl: "https://preview-example.v0.build/api/auth/verify-email?token=opaque",
  }, {
    RESEND_API_KEY: "re_test_key",
    RESEND_EMAIL_DOMAIN: "mail.example.com",
    V0_RUNTIME_URL: "https://preview-example.v0.build",
    NODE_ENV: "development",
  }, async (_url, options) => {
    payload = JSON.parse(options.body);
    return new Response("{}", { status: 200 });
  });
  assert.equal(payload.from, "TAMV Online Network <no-reply@mail.example.com>");
});

test("provider errors expose status only, not upstream response bodies", async () => {
  await assert.rejects(
    sendAuthMail({ kind: "verify-email", to: "user@example.com", actionUrl: "https://tamv.online/verify" }, env, async () => new Response("private upstream diagnostic", { status: 429 })),
    (error) => error instanceof Error && error.message === "Auth email delivery failed with provider status 429." && !error.message.includes("private upstream diagnostic"),
  );
});

test("configured sender must match the verified Resend domain", async () => {
  await assert.rejects(
    sendAuthMail({
      kind: "verify-email",
      to: "user@example.com",
      actionUrl: "https://visitarealdelmonte.online/api/auth/verify-email?token=opaque",
    }, {
      RESEND_API_KEY: "re_test_key",
      RESEND_EMAIL_DOMAIN: "visitarealdelmonte.online",
      AUTH_EMAIL_FROM: "TAMV <no-reply@other.example>",
      APP_URL: "https://visitarealdelmonte.online",
      NODE_ENV: "production",
    }, async () => new Response("{}", { status: 200 })),
    AuthMailConfigurationError,
  );
});

test("visitarealdelmonte sender is generated from the configured domain", async () => {
  let payload;
  await sendAuthMail({
    kind: "verify-email",
    to: "user@example.com",
    actionUrl: "https://visitarealdelmonte.online/api/auth/verify-email?token=opaque",
  }, {
    RESEND_API_KEY: "re_test_key",
    RESEND_EMAIL_DOMAIN: "visitarealdelmonte.online",
    APP_URL: "https://visitarealdelmonte.online",
    NODE_ENV: "production",
  }, async (_url, options) => {
    payload = JSON.parse(options.body);
    return new Response("{}", { status: 200 });
  });
  assert.equal(payload.from, "TAMV Online Network <no-reply@visitarealdelmonte.online>");
});
