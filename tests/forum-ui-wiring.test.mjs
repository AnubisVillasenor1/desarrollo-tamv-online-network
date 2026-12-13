import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");
const board = read("components/forum/forum-board.tsx");
const topicView = read("components/forum/forum-topic-view.tsx");
const moderation = read("components/forum/forum-moderation-board.tsx");
const reportButton = read("components/forum/forum-report-button.tsx");
const attachments = read("components/forum/forum-attachments.tsx");
const rulesPage = read("app/foro/reglas/page.tsx");
const readLib = read("lib/forum/read.ts");
const shareButton = read("components/forum/forum-share-button.tsx");

test("the rules page is published and linked from the board and the topic view", () => {
  assert.ok(existsSync("app/foro/reglas/page.tsx"));
  assert.match(board, /href="\/foro\/reglas"/);
  assert.match(topicView, /href="\/foro\/reglas"/);
});

test("the rules page renders the shared policy instead of hard-coded copies", () => {
  assert.match(rulesPage, /FORUM_RULES/);
  assert.match(rulesPage, /FORUM_CATEGORY_POLICY/);
  assert.match(rulesPage, /FORUM_REPORT_REASONS/);
  assert.match(rulesPage, /FORUM_LIMITS/);
});

test("category ids come from the policy in both the server reader and the board", () => {
  assert.match(readLib, /FORUM_CATEGORY_IDS/);
  assert.match(board, /FORUM_CATEGORY_POLICY/);
});

test("reports can be sent from topics and replies and call the reports endpoint", () => {
  assert.match(board, /ReportButton targetType="topic"/);
  assert.match(board, /ReportButton targetType="reply"/);
  assert.match(topicView, /ReportButton targetType="topic"/);
  assert.match(topicView, /ReportButton targetType="reply"/);
  assert.match(reportButton, /fetch\("\/api\/forum\/reports"/);
});

test("reports are hidden from the author and self-reports are not offered", () => {
  assert.match(board, /authenticated && !topic\.isOwn && <ReportButton/);
  assert.match(board, /authenticated && !reply\.isOwn && <ReportButton/);
  assert.match(topicView, /authenticated && !isAuthor && <ReportButton/);
  assert.match(topicView, /authenticated && !reply\.isOwn && <ReportButton/);
});

test("the moderation console lists reports and resolves them through the PATCH route", () => {
  assert.match(moderation, /fetch\("\/api\/forum\/reports"/);
  assert.match(moderation, /fetch\(`\/api\/forum\/reports\/\$\{report\.id\}`/);
  assert.match(moderation, /method: "PATCH"/);
  assert.match(moderation, /note\.length < 10/);
});

test("attachments are validated on the client with the same limits as the server", () => {
  assert.match(attachments, /FORUM_LIMITS\.attachmentsPerPost/);
  assert.match(attachments, /FORUM_LIMITS\.attachmentMaxBytes/);
  assert.match(attachments, /FORUM_LIMITS\.attachmentsTotalMaxBytes/);
  assert.match(attachments, /FORUM_ATTACHMENT_MIME_TYPES/);
});

test("uploads are sent as JSON with base64 content and downloads use the server route", () => {
  assert.match(board, /body: JSON\.stringify\(\{[\s\S]*?\.\.\.\(attachments\.length > 0 \? \{ attachments \} : \{\}\)/);
  assert.match(topicView, /JSON\.stringify\(\{ body, \.\.\.\(attachments\.length > 0 \? \{ attachments \} : \{\}\)/);
  assert.match(attachments, /href=\{`\/api\/forum\/attachments\/\$\{file\.id\}`\}/);
});

test("forum topics can be shared from both the feed and the conversation page", () => {
  assert.match(board, /ForumShareButton topicId=\{topic\.id\}/);
  assert.match(topicView, /ForumShareButton topicId=\{topic\.id\}/);
  assert.match(shareButton, /navigator\.share/);
  assert.match(shareButton, /navigator\.clipboard\?\.writeText/);
  assert.match(shareButton, /role="status"/);
});
