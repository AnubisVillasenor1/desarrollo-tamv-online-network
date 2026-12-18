import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("forum notifications have a recipient-scoped persistent schema", () => {
  const migration = read("../migrations/0026_forum_notifications.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.forum_notifications/);
  assert.match(migration, /recipient_user_id text NOT NULL REFERENCES public\."user"\(id\) ON DELETE CASCADE/);
  assert.match(migration, /WHERE read_at IS NULL/);
  assert.match(migration, /ON DELETE CASCADE/);
});

test("notification API requires authentication and scopes reads and writes to the session user", () => {
  const route = read("../app/api/forum/notifications/route.ts");
  assert.match(route, /getRequestSession\(request\.headers\)/);
  assert.match(route, /if \(!session\?\.user\) return apiError/);
  assert.match(route, /WHERE n\.recipient_user_id = \$1/);
  assert.match(route, /WHERE recipient_user_id = \$1 AND id = ANY\(\$2::text\[\]\)/);
  assert.match(route, /isSameOriginRequest\(request\)/);
});

test("report resolution notifies reporters and hidden-content authors transactionally", () => {
  const reports = read("../lib/forum/reports.ts");
  const hide = reports.slice(reports.indexOf('if (action === "hide")'));
  const dismiss = reports.slice(reports.indexOf('    await client.query(\n      `UPDATE public.forum_reports\n          SET status = \'dismissed\''));
  assert.match(hide, /SELECT reporter_user_id AS "userId" FROM public\.forum_reports[\s\S]*status = 'open'/);
  assert.match(hide, /type: "moderation"/);
  assert.match(hide, /type: "report_resolved"/);
  assert.match(hide, /await client\.query\("COMMIT"\)/);
  assert.match(dismiss, /type: "report_resolved"/);
  assert.match(dismiss, /await client\.query\("COMMIT"\)/);
  assert.ok(dismiss.indexOf("notifyForumMember") < dismiss.indexOf('await client.query("COMMIT")'));
});

test("reply notifications are created transactionally and the forum UI exposes the inbox", () => {
  const route = read("../app/api/forum/topics/[id]/replies/route.ts");
  const board = read("../components/forum/forum-board.tsx");
  const inbox = read("../components/forum/forum-notifications.tsx");
  const notify = read("../lib/forum/notify.ts");
  assert.match(route, /await notifyForumMember\(client,/);
  assert.match(notify, /INSERT INTO public\.forum_notifications/);
  assert.match(notify, /input\.recipientId === input\.actorId\) return/);
  assert.match(route, /await client\.query\("COMMIT"\)/);
  assert.match(board, /authenticated && <ForumNotifications \/>/);
  assert.match(inbox, /method: "PATCH"/);
  assert.match(inbox, /aria-expanded=\{open\}/);
});
