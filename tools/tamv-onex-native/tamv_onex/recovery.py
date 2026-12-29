import json, sqlite3, time, uuid
from .events import Event, EventLog, canonical, sha256
from .crypto import Ed25519Signer, stable_operation_id


class TAMVRecovery:
    def __init__(self, conn, signer):
        self.conn = conn
        self.signer = signer
        self.log = EventLog(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS operations("
            "operation_id TEXT PRIMARY KEY, payload TEXT NOT NULL, state TEXT NOT NULL,"
            "token TEXT, expires REAL DEFAULT 0, result TEXT);"
            "CREATE TABLE IF NOT EXISTS outbox("
            "event_id TEXT PRIMARY KEY, body TEXT NOT NULL, delivered INTEGER DEFAULT 0);"
        )

    def enqueue(self, tenant_id, workflow_id, step_id, payload, actor_did):
        operation_id = stable_operation_id(tenant_id, workflow_id, step_id, payload, actor_did)
        body = json.dumps(payload, sort_keys=True, separators=(",", ":"), allow_nan=False)
        self.conn.execute(
            "INSERT OR IGNORE INTO operations(operation_id,payload,state) VALUES(?,?,?)",
            (operation_id, body, "pending"),
        )
        stored = self.conn.execute("SELECT payload FROM operations WHERE operation_id=?", (operation_id,)).fetchone()[0]
        if stored != body:
            raise ValueError("operation_id reused with different payload")
        return operation_id

    def run(self, operation_id, provider, lease=60, crash=False):
        token = str(uuid.uuid4())
        now = time.time()
        self.conn.execute("BEGIN IMMEDIATE")
        try:
            row = self.conn.execute("SELECT * FROM operations WHERE operation_id=?", (operation_id,)).fetchone()
            if row is None:
                raise KeyError(operation_id)
            if row["state"] == "completed":
                self.conn.execute("COMMIT")
                return json.loads(row["result"])
            if row["state"] == "review":
                raise RuntimeError("manual reconciliation required")
            if row["expires"] > now:
                raise RuntimeError("lease held")
            prior = row["state"] == "running"
            self.conn.execute(
                "UPDATE operations SET state=?,token=?,expires=? WHERE operation_id=?",
                ("running", token, now + lease, operation_id),
            )
            self.conn.execute("COMMIT")
        except BaseException:
            if self.conn.in_transaction:
                self.conn.execute("ROLLBACK")
            raise

        try:
            found, result = provider.lookup(operation_id)
            if not found:
                if prior and not provider.idempotent:
                    self.conn.execute(
                        "UPDATE operations SET state='review',expires=0 WHERE operation_id=? AND token=?",
                        (operation_id, token),
                    )
                    raise RuntimeError("uncertain external effect; automatic retry refused")
                result = provider.execute(operation_id, json.loads(row["payload"]))
            if crash:
                raise SystemExit("injected crash after external effect")
            encoded = json.dumps(result, sort_keys=True, allow_nan=False)
            event = Event(
                event_id=operation_id + ":completed", kind="operation.completed",
                tenant_id="tenant", workflow_id="workflow", step_id="step",
                payload={"operation_id": operation_id, "result_hash": sha256(encoded.encode())},
                actor_did="did:tamv:worker", previous_hash="0" * 64,
            )
            event.signature = self.signer.sign(canonical(event.to_dict()))
            digest = self.log.append(event)
            self.conn.execute("BEGIN IMMEDIATE")
            changed = self.conn.execute(
                "UPDATE operations SET state='completed',result=?,expires=0 WHERE operation_id=? AND token=?",
                (encoded, operation_id, token),
            ).rowcount
            if not changed:
                raise RuntimeError("stale worker fenced")
            self.conn.execute(
                "INSERT OR IGNORE INTO outbox VALUES(?,?,0)",
                (operation_id + ":completed",
                 json.dumps({"operation_id": operation_id, "digest": digest, "merkle_root": self.log.merkle_root()})),
            )
            self.conn.execute("COMMIT")
            return result
        except BaseException:
            if self.conn.in_transaction:
                self.conn.execute("ROLLBACK")
            raise

    def relay(self, sink):
        for row in self.conn.execute("SELECT * FROM outbox WHERE delivered=0").fetchall():
            sink(row["event_id"], json.loads(row["body"]))
            self.conn.execute("UPDATE outbox SET delivered=1 WHERE event_id=?", (row["event_id"],))

    def compensate(self, operation_id, payload, approved=False):
        if not approved:
            raise PermissionError("explicit authorization required")
        row = self.conn.execute("SELECT state FROM operations WHERE operation_id=?", (operation_id,)).fetchone()
        if row is None or row[0] != "completed":
            raise ValueError("original effect not confirmed")
        return self.enqueue("tenant", "workflow", operation_id + ":compensate", payload, "did:tamv:worker")
