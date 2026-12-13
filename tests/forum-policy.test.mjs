import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  FORUM_ATTACHMENT_MIME_TYPES,
  FORUM_CATEGORY_IDS,
  FORUM_LIMITS,
  FORUM_REPORT_REASONS,
  FORUM_RULES,
  decodeStrictBase64,
  detectAttachmentMimeType,
  isForumCategory,
  isForumReportReason,
  sanitizeAttachmentFilename,
  sanitizeForumText,
} from "../lib/forum/policy.ts";

const bytes = (...values) => new Uint8Array(values);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0x00);
const PDF = new TextEncoder().encode("%PDF-1.7\n%test");
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50);

test("forum category ids match the database CHECK constraint exactly", () => {
  const migration = readFileSync("migrations/0012_community_forum.sql", "utf8");
  const match = migration.match(/category IN \(([^)]*)\)/);
  assert.ok(match, "migration 0012 must declare the category CHECK");
  const dbCategories = match[1].split(",").map((value) => value.trim().replace(/'/g, "")).sort();
  assert.deepEqual([...FORUM_CATEGORY_IDS].sort(), dbCategories);
});

test("category and report reason guards reject unknown values", () => {
  assert.equal(isForumCategory("research"), true);
  assert.equal(isForumCategory("admin"), false);
  assert.equal(isForumCategory(null), false);
  assert.equal(isForumReportReason("spam"), true);
  assert.equal(isForumReportReason("drop table"), false);
});

test("rules and report reasons are published with stable identifiers", () => {
  assert.ok(FORUM_RULES.length >= 5);
  assert.equal(new Set(FORUM_RULES.map((rule) => rule.id)).size, FORUM_RULES.length);
  assert.equal(new Set(FORUM_REPORT_REASONS.map((reason) => reason.id)).size, FORUM_REPORT_REASONS.length);
});

test("attachment limits are consistent with the platform body cap", () => {
  assert.ok(FORUM_LIMITS.attachmentMaxBytes * FORUM_LIMITS.attachmentsPerPost >= FORUM_LIMITS.attachmentsTotalMaxBytes);
  // Base64 expands the total by 4/3; the JSON body must stay under the configured cap.
  const worstCaseBase64 = Math.ceil(FORUM_LIMITS.attachmentsTotalMaxBytes / 3) * 4;
  assert.ok(worstCaseBase64 + 64 * 1024 < FORUM_LIMITS.postBodyMaxBytes);
  assert.ok(FORUM_LIMITS.postBodyMaxBytes < 4_500_000, "must stay under the 4.5 MB Vercel request body cap");
});

test("file type is decided by content, not by the declared type", () => {
  assert.deepEqual(detectAttachmentMimeType(PNG, "image/png"), { ok: true, mimeType: "image/png" });
  assert.deepEqual(detectAttachmentMimeType(JPEG, "image/jpeg"), { ok: true, mimeType: "image/jpeg" });
  assert.deepEqual(detectAttachmentMimeType(WEBP, "image/webp"), { ok: true, mimeType: "image/webp" });
  assert.deepEqual(detectAttachmentMimeType(PDF, "application/pdf"), { ok: true, mimeType: "application/pdf" });
  // A script disguised as a PNG, or a PNG declared as a PDF, is rejected.
  assert.equal(detectAttachmentMimeType(new TextEncoder().encode("<script>alert(1)</script>"), "image/png").ok, false);
  assert.equal(detectAttachmentMimeType(PNG, "application/pdf").ok, false);
  assert.equal(detectAttachmentMimeType(PNG, "text/html").ok, false);
});

test("text attachments must be valid UTF-8 without NUL bytes", () => {
  assert.equal(detectAttachmentMimeType(new TextEncoder().encode("Hola ✓"), "text/plain").ok, true);
  assert.equal(detectAttachmentMimeType(new TextEncoder().encode("# Nota"), "text/markdown").ok, true);
  assert.equal(detectAttachmentMimeType(bytes(0x61, 0x00, 0x62), "text/plain").ok, false);
  assert.equal(detectAttachmentMimeType(bytes(0xff, 0xfe, 0xfd), "text/plain").ok, false);
});

test("empty and oversized files are rejected before any content check", () => {
  assert.equal(detectAttachmentMimeType(new Uint8Array(0), "text/plain").ok, false);
  const oversized = new Uint8Array(FORUM_LIMITS.attachmentMaxBytes + 1);
  oversized.set(PNG.subarray(0, 8));
  assert.equal(detectAttachmentMimeType(oversized, "image/png").ok, false);
});

test("the allowed list is closed: no executable or markup types", () => {
  for (const type of FORUM_ATTACHMENT_MIME_TYPES) {
    assert.doesNotMatch(type, /html|javascript|svg|xml|octet|x-msdownload|zip/);
  }
});

test("strict base64 accepts canonical input and rejects malformed input", () => {
  assert.deepEqual([...decodeStrictBase64("aGVsbG8=")], [...new TextEncoder().encode("hello")]);
  assert.equal(decodeStrictBase64("aGVsbG8"), null, "missing padding");
  assert.equal(decodeStrictBase64("aGVs bG8="), null, "whitespace");
  assert.equal(decodeStrictBase64("bB=="), null, "non-canonical trailing bits (re-encodes as bA==)");
  assert.equal(decodeStrictBase64(""), null);
});

test("forum text is normalized and stripped of unsafe control characters", () => {
  assert.equal(sanitizeForumText("  Cafe\u0301\r\ncomentario\u0000\u0007\u007f  "), "Café\ncomentario");
  assert.equal(sanitizeForumText("<script>alert(1)</script>"), "<script>alert(1)</script>");
});

test("file names are stripped of path segments, control characters and reserved symbols", () => {
  assert.equal(sanitizeAttachmentFilename("../../etc/passwd"), "....etcpasswd");
  assert.equal(sanitizeAttachmentFilename("reporte\u0000 final?.pdf"), "reporte final.pdf");
  assert.equal(sanitizeAttachmentFilename("   "), "archivo");
  assert.ok(sanitizeAttachmentFilename("a".repeat(500)).length <= FORUM_LIMITS.filenameMaxLength);
});
