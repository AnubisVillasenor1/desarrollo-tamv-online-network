import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { JsonlCreatorGovernanceStore } from "../lib/governance/creator/store.ts";

test("creator governance store: append + verify chain", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cgr-"));
  const store = new JsonlCreatorGovernanceStore(path.join(dir, "cgr.jsonl"));
  const a = store.append({ id:"cg-1", phase:"proposal", decision:undefined, evidenceRef:undefined, actor:"owner", reason:"propuesta", at:"2026-12-21T00:00:00.000Z" });
  const b = store.append({ id:"cg-2", phase:"review", actor:"owner", decision:"allow", reason:"approved", at:"2026-12-21T00:01:00.000Z" });
  assert.equal(b.prevHash, a.hash);
  assert.throws(() => store.append({ ...a }), /Duplicate creator record/);
  const v = store.verify();
  assert.deepEqual(v, { ok:true, count:2, head:b.hash });
});
