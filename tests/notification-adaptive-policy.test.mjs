import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  buildNotificationDigest,
  classifyAdaptiveNotification,
} from "../lib/notifications/adaptive-policy.ts";

test("moderation is urgent and interruptive; ordinary replies remain digest eligible", () => {
  const moderation = classifyAdaptiveNotification({ id: "1", type: "moderation" }, 1000);
  assert.equal(moderation.priority, "urgent");
  assert.equal(moderation.category, "seguridad");
  assert.equal(moderation.interruptive, true);
  assert.equal(moderation.digestEligible, false);

  const reply = classifyAdaptiveNotification({ id: "2", type: "reply" }, 1000);
  assert.equal(reply.priority, "normal");
  assert.equal(reply.category, "social");
  assert.equal(reply.interruptive, false);
  assert.equal(reply.digestEligible, true);
});

test("unknown notification types fail to a non-urgent system category", () => {
  const result = classifyAdaptiveNotification({
    id: "3", type: "future_type", createdAt: "not-a-date",
  }, 1000);
  assert.equal(result.priority, "normal");
  assert.equal(result.category, "sistema");
  assert.equal(result.ageMinutes, null);
});

test("age is non-negative and uses supplied clock for deterministic tests", () => {
  assert.equal(classifyAdaptiveNotification({
    id: "4", type: "reply", createdAt: new Date(0),
  }, 180_000).ageMinutes, 3);
  assert.equal(classifyAdaptiveNotification({
    id: "5", type: "reply", createdAt: new Date(10_000),
  }, 0).ageMinutes, 0);
});

test("digest aggregates total, unread, category, priority and digest-eligible counts", () => {
  const digest = buildNotificationDigest([
    { id: "1", type: "reply", readAt: null },
    { id: "2", type: "accepted", readAt: "2026-12-20T00:00:00Z" },
    { id: "3", type: "moderation", readAt: null },
    { id: "4", type: "future_type", readAt: null },
  ], Date.parse("2026-12-24T00:00:00Z"));
  assert.equal(digest.total, 4);
  assert.equal(digest.unread, 3);
  assert.equal(digest.byCategory.social, 2);
  assert.equal(digest.byCategory.seguridad, 1);
  assert.equal(digest.byCategory.sistema, 1);
  assert.equal(digest.byPriority.urgent, 1);
  assert.equal(digest.byPriority.important, 1);
  assert.equal(digest.byPriority.normal, 2);
  assert.equal(digest.digestEligible, 2);
});

test("notification API and inbox UI expose the adaptive policy without replacing legacy fields", () => {
  const route = readFileSync(new URL("../app/api/forum/notifications/route.ts", import.meta.url), "utf8");
  const component = readFileSync(new URL("../components/forum/forum-notifications.tsx", import.meta.url), "utf8");
  assert.match(route, /buildNotificationDigest\(result\.rows\)/);
  assert.match(route, /adaptive: classifyAdaptiveNotification\(row\)/);
  assert.match(route, /notifications,\s*unreadCount:/);
  assert.match(component, /payload\.digest/);
  assert.match(component, /item\.adaptive\.priority/);
  assert.match(component, /Urgentes/);
  assert.match(component, /Agrupables/);
});
