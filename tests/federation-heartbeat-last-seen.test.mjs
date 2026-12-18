import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../app/api/v1/federation/nodes/heartbeat/route.ts", import.meta.url),
  "utf8",
);

test("authenticated federation heartbeats persist last_seen_at in PostgreSQL", () => {
  const update = source.match(/UPDATE public\.tamv_federation_nodes([\s\S]*?)WHERE profile_id = \$1/u)?.[1];
  assert.ok(update, "heartbeat handler must update the registered federation node");
  assert.match(
    update,
    /last_seen_at\s*=\s*clock_timestamp\(\)/u,
    "the liveness timestamp must be persisted by the same update that accepts the heartbeat",
  );
});

test("heartbeat persistence remains restricted to active registered nodes", () => {
  assert.match(
    source,
    /WHERE profile_id = \$1 AND node_id = \$2 AND status = 'active'/u,
    "a heartbeat must not reactivate or update a revoked node",
  );
  assert.match(
    source,
    /if \(updated\.rowCount !== 1\)/u,
    "the handler must reject a node revoked during heartbeat processing",
  );
});
