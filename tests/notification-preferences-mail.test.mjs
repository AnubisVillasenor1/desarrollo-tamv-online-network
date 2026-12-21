import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  mergeNotificationPreferences,
  parseNotificationPreferencePatch,
  preferencesFromRow,
  shouldCreateInAppNotification,
  shouldQueueNotificationEmail,
} from "../lib/notifications/preferences.ts";
import {
  isNotificationMailConfigured,
  NotificationMailConfigurationError,
  sendNotificationMail,
} from "../lib/email/notification-mail.ts";
import { dispatchPendingNotificationEmails } from "../lib/notifications/dispatch.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const mailEnv = {
  RESEND_API_KEY: "re_test_key",
  AUTH_EMAIL_FROM: "TAMV <auth@example.com>",
  APP_URL: "https://tamv.online",
  NODE_ENV: "test",
};

test("defaults: in-app on, email opt-in off; moderation/report always in-app", () => {
  assert.equal(DEFAULT_NOTIFICATION_PREFERENCES.inAppEnabled, true);
  assert.equal(DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled, false);
  const muted = { ...DEFAULT_NOTIFICATION_PREFERENCES, inAppEnabled: false };
  assert.equal(shouldCreateInAppNotification(muted, "reply"), false);
  assert.equal(shouldCreateInAppNotification(muted, "accepted"), false);
  assert.equal(shouldCreateInAppNotification(muted, "moderation"), true);
  assert.equal(shouldCreateInAppNotification(muted, "report_resolved"), true);
});

test("email queueing requires opt-in, per-type opt-in and verified email", () => {
  const on = { ...DEFAULT_NOTIFICATION_PREFERENCES, emailEnabled: true };
  assert.equal(shouldQueueNotificationEmail(on, "reply", true), true);
  assert.equal(shouldQueueNotificationEmail(on, "reply", false), false);
  assert.equal(shouldQueueNotificationEmail({ ...on, emailReply: false }, "reply", true), false);
  assert.equal(shouldQueueNotificationEmail(DEFAULT_NOTIFICATION_PREFERENCES, "moderation", true), false);
});

test("preference patch validation is strict", () => {
  assert.deepEqual(parseNotificationPreferencePatch({ emailEnabled: true }), {
    ok: true,
    patch: { emailEnabled: true },
  });
  assert.equal(parseNotificationPreferencePatch({ emailEnabled: "yes" }).ok, false);
  assert.equal(parseNotificationPreferencePatch({ unknown: true }).ok, false);
  assert.equal(parseNotificationPreferencePatch({}).ok, false);
  assert.equal(parseNotificationPreferencePatch(null).ok, false);
  assert.equal(parseNotificationPreferencePatch([true]).ok, false);
  const merged = mergeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES, { emailEnabled: true });
  assert.equal(merged.emailEnabled, true);
  assert.equal(merged.inAppEnabled, true);
  assert.deepEqual(preferencesFromRow(null), DEFAULT_NOTIFICATION_PREFERENCES);
  assert.equal(preferencesFromRow({ email_enabled: true }).emailEnabled, true);
  assert.equal(preferencesFromRow({ email_enabled: null }).emailEnabled, false);
});

test("notification mail fails closed without Resend configuration", async () => {
  assert.equal(isNotificationMailConfigured({}), false);
  assert.equal(isNotificationMailConfigured({ RESEND_API_KEY: "re_x" }), false);
  assert.equal(isNotificationMailConfigured(mailEnv), true);
  let called = false;
  await assert.rejects(
    sendNotificationMail(
      { to: "user@example.com", title: "Hola", body: "Cuerpo", idempotencyKey: "n1" },
      {},
      async () => { called = true; return new Response("{}", { status: 200 }); },
    ),
    NotificationMailConfigurationError,
  );
  assert.equal(called, false);
});

test("notification mail sends escaped 3S template with idempotency key", async () => {
  let request;
  await sendNotificationMail(
    {
      to: "user@example.com",
      title: "Nueva respuesta: <script>alert(1)</script>",
      body: "Hay una respuesta & más.",
      actionUrl: "https://tamv.online/foro/abc",
      idempotencyKey: "notif-123",
    },
    mailEnv,
    async (url, options) => { request = { url, options }; return new Response("{}", { status: 200 }); },
  );
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.headers["Idempotency-Key"], "tamv-notification-notif-123");
  const payload = JSON.parse(request.options.body);
  assert.deepEqual(payload.to, ["user@example.com"]);
  assert.match(payload.html, /#0B0D11/);
  assert.match(payload.html, /#38B7A6/);
  assert.doesNotMatch(payload.html, /<script\b/i);
  assert.match(payload.html, /&lt;script&gt;/);
  assert.match(payload.text, /https:\/\/tamv\.online\/foro\/abc/);
});

test("notification mail drops unsafe action URLs and surfaces provider status only", async () => {
  let payload;
  await sendNotificationMail(
    { to: "user@example.com", title: "T", body: "B", actionUrl: "http://attacker.example/x", idempotencyKey: "n2" },
    mailEnv,
    async (_url, options) => { payload = JSON.parse(options.body); return new Response("{}", { status: 200 }); },
  );
  assert.doesNotMatch(payload.html, /attacker\.example/);
  await assert.rejects(
    sendNotificationMail(
      { to: "user@example.com", title: "T", body: "B", idempotencyKey: "n3" },
      mailEnv,
      async () => new Response("secret provider detail", { status: 422 }),
    ),
    (error) => /status 422/.test(error.message) && !/secret provider/.test(error.message),
  );
});

function fakeDb(claimedRows) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (/count\(\*\)::int AS queued/.test(sql)) return { rows: [{ queued: 7 }], rowCount: 1 };
      if (/SET email_status = 'sending'/.test(sql)) return { rows: claimedRows, rowCount: claimedRows.length };
      return { rows: [], rowCount: 1 };
    },
  };
}

const claimedRow = (overrides = {}) => ({
  id: "11111111-1111-4111-8111-111111111111",
  type: "reply",
  title: "Nueva respuesta",
  body: "Hay una respuesta nueva.",
  topicId: "topic-1",
  email: "user@example.com",
  emailVerified: true,
  in_app_enabled: true,
  email_enabled: true,
  email_reply: true,
  email_accepted: true,
  email_moderation: true,
  email_report_resolved: true,
  ...overrides,
});

test("dispatch without configuration leaves the queue untouched and declares it", async () => {
  const db = fakeDb([]);
  const result = await dispatchPendingNotificationEmails(db, { env: {} });
  assert.deepEqual(result, {
    configured: false, queued: 7, claimed: 0, sent: 0, failed: 0,
    skippedOptOut: 0, skippedUnverified: 0,
  });
  assert.equal(db.calls.length, 1);
  assert.doesNotMatch(db.calls[0].sql, /UPDATE/);
});

test("dispatch sends claimed rows and marks them sent", async () => {
  const db = fakeDb([claimedRow()]);
  let sentPayload;
  const result = await dispatchPendingNotificationEmails(db, {
    env: mailEnv,
    fetcher: async (_url, options) => { sentPayload = JSON.parse(options.body); return new Response("{}", { status: 200 }); },
  });
  assert.equal(result.sent, 1);
  assert.equal(result.claimed, 1);
  assert.match(sentPayload.text, /https:\/\/tamv\.online\/foro\/topic-1/);
  assert.ok(db.calls.some((call) => /email_status = 'sent'/.test(call.sql)));
  // Claim is concurrency-safe and bounded.
  assert.match(db.calls[0].sql, /FOR UPDATE SKIP LOCKED/);
  assert.match(db.calls[0].sql, /email_attempts < \$2/);
});

test("dispatch honors opt-out and unverified email at send time", async () => {
  const db = fakeDb([
    claimedRow({ id: "a", email_enabled: false }),
    claimedRow({ id: "b", emailVerified: false }),
  ]);
  let fetches = 0;
  const result = await dispatchPendingNotificationEmails(db, {
    env: mailEnv,
    fetcher: async () => { fetches += 1; return new Response("{}", { status: 200 }); },
  });
  assert.equal(fetches, 0);
  assert.equal(result.skippedOptOut, 1);
  assert.equal(result.skippedUnverified, 1);
  assert.ok(db.calls.some((call) => /skipped_opt_out/.test(call.sql)));
  assert.ok(db.calls.some((call) => /skipped_unverified/.test(call.sql)));
});

test("dispatch marks provider failures as failed with declared error", async () => {
  const db = fakeDb([claimedRow()]);
  const result = await dispatchPendingNotificationEmails(db, {
    env: mailEnv,
    fetcher: async () => new Response("nope", { status: 500 }),
  });
  assert.equal(result.failed, 1);
  assert.equal(result.sent, 0);
  const failure = db.calls.find((call) => /email_status = 'failed'/.test(call.sql));
  assert.ok(failure);
  assert.match(failure.values[1], /status 500/);
});

test("migration 0048 and endpoints keep the declared contract", () => {
  const migration = read("../migrations/0048_notification_preferences_email_outbox.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.notification_preferences/);
  assert.match(migration, /email_enabled boolean NOT NULL DEFAULT false/);
  assert.match(migration, /email_status IN \(\s*'not_requested', 'queued', 'sending', 'sent', 'failed'/);
  const prefsRoute = read("../app/api/forum/notifications/preferences/route.ts");
  assert.match(prefsRoute, /getRequestSession\(request\.headers\)/);
  assert.match(prefsRoute, /isSameOriginRequest\(request\)/);
  assert.match(prefsRoute, /emailDeliveryConfigured/);
  const cron = read("../app/api/cron/notifications/route.ts");
  assert.match(cron, /verifyBearer\(request\.headers\.get\("authorization"\), process\.env\.CRON_SECRET\)/);
  assert.match(cron, /status: 503/);
  const notify = read("../lib/forum/notify.ts");
  assert.match(notify, /notification_preferences/);
  assert.match(notify, /'queued'/);
  assert.match(notify, /input\.recipientId === input\.actorId\) return false/);
});
