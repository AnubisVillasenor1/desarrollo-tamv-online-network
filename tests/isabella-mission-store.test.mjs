import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { appendMissionRecord, getMissionRecord, listMissionRecords } from "../lib/isabella/mission-store.ts";

const rec = {
  schema: "tamv.isabella.native-mission.v1",
  missionId: "mission-store-1",
  requestId: "req-1",
  createdAt: "2026-03-01T00:00:00.000Z",
  finishedAt: "2026-03-01T00:00:00.001Z",
  status: "planned",
  replayContract: { note: "n", steps: [] },
  federation: { summary: { total: 0, implemented: 0, partial: 0, notImplemented: 0 }, assessment: { verdict: "permit", requiresHumanReview: false, scores: { risk: 0, riskLevel: "low", priority: 1 }, plannedSkill: "skill.orion", stages: [], auditHash: "x", limits: [] } },
  hypercore: { configured: false, verdict: null, receiptHash: null },
  latido: { requested: false, configured: false, status: null, code: null },
  steps: [],
  recordHash: "abc",
};

test("mission store: append/list/get con hash chain", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tamv-mission-"));
  const env = { ISABELLA_MISSION_STORE_FILE: path.join(dir, "missions.jsonl") };
  const row = appendMissionRecord(rec, env);
  assert.equal(row.seq, 1);
  assert.equal(row.previousHash, "GENESIS");
  const got = getMissionRecord("mission-store-1", env);
  assert.equal(got?.record.requestId, "req-1");
  const listed = listMissionRecords(env, 10);
  assert.equal(listed.integrity, "ok");
  assert.equal(listed.rows.length, 1);
});
