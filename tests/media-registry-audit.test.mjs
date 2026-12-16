import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { auditMediaRegistry } from "../scripts/check-media-registry.mjs";

const source = readFileSync(resolve("components/tamv-section-media.tsx"), "utf8");

test("media registry has unique slots, matching kinds, valid sources and existing local files", () => {
  const report = auditMediaRegistry(source, process.cwd());
  assert.equal(report.ok, true, report.errors.join("\\n"));
  assert.ok(report.slots >= 30, "media inventory should cover images, video and audio slots");
  assert.equal(report.pending, report.slots - report.published);
  assert.ok(report.byKind.image.total > 0);
  assert.ok(report.byKind.video.total > 0);
  assert.ok(report.byKind.audio.total > 0);
});

test("audio placeholders are identified as audio rather than incorrectly labeled as images", () => {
  assert.match(source, /isVideo \\? "video" : isAudio \\? "audio" : "imagen"/u);
});

test("audit fails closed when a published local media asset is missing", () => {
  const broken = source.replace('src: "/visuals/living-memory-atlas.svg"', 'src: "/visuals/not-present.svg"');
  const report = auditMediaRegistry(broken, process.cwd());
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((entry) => entry.includes("/visuals/not-present.svg")));
});
