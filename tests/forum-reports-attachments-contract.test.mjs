import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FORUM_ATTACHMENT_MIME_TYPES, FORUM_LIMITS, FORUM_REPORT_REASONS } from "../lib/forum/policy.ts";

const read = (path) => readFileSync(path, "utf8");
const reportsMigration = read("migrations/0020_forum_reports.sql");
const attachmentsMigration = read("migrations/0021_forum_attachments.sql");
const reportsLib = read("lib/forum/reports.ts");
const attachmentsLib = read("lib/forum/attachments.ts");
const reportsRoute = read("app/api/forum/reports/route.ts");
const reportResolveRoute = read("app/api/forum/reports/[id]/route.ts");
const downloadRoute = read("app/api/forum/attachments/[id]/route.ts");
const topicsRoute = read("app/api/forum/topics/route.ts");
const repliesRoute = read("app/api/forum/topics/[id]/replies/route.ts");

test("report reasons in the database match the published reasons", () => {
  const match = reportsMigration.match(/reason IN \(([^)]*)\)/);
  assert.ok(match);
  const dbReasons = match[1].split(",").map((value) => value.trim().replace(/'/g, "")).sort();
  assert.deepEqual(FORUM_REPORT_REASONS.map((reason) => reason.id).sort(), dbReasons);
});

test("attachment types and size cap in the database match the policy", () => {
  const typeMatch = attachmentsMigration.match(/mime_type IN \(([^)]*)\)/);
  assert.ok(typeMatch);
  const dbTypes = typeMatch[1].split(",").map((value) => value.trim().replace(/'/g, "")).sort();
  assert.deepEqual([...FORUM_ATTACHMENT_MIME_TYPES].sort(), dbTypes);
  assert.ok(attachmentsMigration.includes(`byte_size BETWEEN 1 AND ${FORUM_LIMITS.attachmentMaxBytes}`));
});

test("reports cannot be duplicated while open and never store the reporter in public listings", () => {
  assert.match(reportsMigration, /UNIQUE INDEX IF NOT EXISTS forum_reports_one_open_per_reporter_idx[\s\S]*WHERE status = 'open'/);
  assert.match(reportsLib, /23505/, "a unique violation must map to a conflict answer");
  const listSelect = reportsLib.slice(reportsLib.indexOf("export async function listOpenForumReports"));
  assert.doesNotMatch(listSelect.slice(0, listSelect.indexOf("export async function resolveForumReport")), /reporter_user_id/);
});

test("report creation requires same-origin, a session and a visible target", () => {
  assert.match(reportsRoute, /isSameOriginRequest\(request\)/);
  assert.match(reportsRoute, /getRequestSession\(request\.headers\)/);
  assert.match(reportsLib, /moderation_status='visible'/);
  assert.match(reportsLib, /No puedes reportar tu propio contenido/);
});

test("the moderator queue and resolution are restricted to moderator roles", () => {
  assert.match(reportsRoute, /requireModeratorRequest\(request\.headers, session\)/);
  assert.match(reportResolveRoute, /isSameOriginRequest\(request\)/);
  assert.match(reportResolveRoute, /requireModeratorRequest\(request\.headers, session\)/);
  assert.match(reportsLib, /isForumModeratorRole\(actor\.role\)/);
});

test("hiding through a report writes the append-only audit in the same transaction", () => {
  const hide = reportsLib.slice(reportsLib.indexOf('if (action === "hide")'));
  const insertAt = hide.indexOf("INSERT INTO public.forum_moderation_events");
  const commitAt = hide.indexOf('await client.query("COMMIT")');
  assert.ok(insertAt > 0 && commitAt > insertAt, "audit insert must precede COMMIT");
  assert.match(hide, /'hidden',\$6::jsonb/);
  assert.match(hide, /moderation_status = 'visible'/, "hide only applies to content that is still visible");
});

test("report outcomes notify reporters inside the resolution transaction", () => {
  const hide = reportsLib.slice(reportsLib.indexOf('if (action === "hide")'));
  const dismissStart = reportsLib.indexOf('SET status = \'dismissed\'');
  const dismiss = reportsLib.slice(dismissStart);
  assert.match(hide, /type: "report_resolved"/);
  assert.match(hide, /type: "moderation"/);
  assert.match(dismiss, /type: "report_resolved"/);
  assert.ok(hide.indexOf("notifyForumMember") < hide.indexOf('await client.query("COMMIT")'));
  assert.ok(dismiss.indexOf("notifyForumMember") < dismiss.indexOf('await client.query("COMMIT")'));
});

test("a moderator must give a substantive reason before hiding content", () => {
  assert.match(reportsLib, /action === "hide" && note\.length < FORUM_LIMITS\.moderationNoteMin/);
});

test("topic and reply creation store attachments inside the same transaction as the post", () => {
  for (const [name, source] of [["topics", topicsRoute], ["replies", repliesRoute]]) {
    assert.match(source, /parsePendingAttachments\(/, `${name} must validate attachments`);
    const insertAt = source.indexOf("insertPendingAttachments(");
    const commitAt = source.indexOf('await client.query("COMMIT")', insertAt);
    assert.ok(insertAt > 0 && commitAt > insertAt, `${name} must store attachments before COMMIT`);
  }
});

test("download responses force attachment disposition and block content sniffing", () => {
  assert.match(downloadRoute, /attachment; filename=/);
  assert.match(downloadRoute, /X-Content-Type-Options": "nosniff"/);
  assert.match(downloadRoute, /sandbox/);
  assert.match(attachmentsLib, /JOIN public\.forum_topics t ON t\.id = a\.topic_id AND t\.moderation_status = 'visible'/);
  assert.match(attachmentsLib, /a\.reply_id IS NULL OR r\.moderation_status = 'visible'/);
});

test("public attachment listings return metadata only, never the bytes", () => {
  const listing = attachmentsLib.slice(attachmentsLib.indexOf("export async function listTopicAttachments"), attachmentsLib.indexOf("export async function getPublicAttachment"));
  assert.doesNotMatch(listing, /\\bcontent\\b/);
  assert.match(listing, /listTopicAttachmentsByTopic/);
  assert.match(listing, /reply_id IS NULL/);
  assert.match(topicsRoute, /listTopicAttachmentsByTopic/);
  assert.match(topicsRoute, /attachments: attachmentsByTopic/);
});

test("route modules export only HTTP handlers and route config", () => {
  for (const source of [reportsRoute, reportResolveRoute, downloadRoute, topicsRoute, repliesRoute]) {
    const exports = [...source.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map((m) => m[1]);
    for (const name of exports) {
      assert.ok(["GET", "POST", "PATCH", "DELETE", "PUT", "dynamic", "runtime"].includes(name), `unexpected route export: ${name}`);
    }
  }
});

test("request bodies with attachments stay under the platform cap", () => {
  assert.ok(FORUM_LIMITS.postBodyMaxBytes < 4_500_000);
  assert.match(topicsRoute, /readJsonBody\(request, FORUM_LIMITS\.postBodyMaxBytes\)/);
  assert.match(repliesRoute, /readJsonBody\(request, FORUM_LIMITS\.postBodyMaxBytes\)/);
});
