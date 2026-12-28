import json, sqlite3, tempfile, unittest
from tamv_onex.crypto import Ed25519Signer, stable_operation_id
from tamv_onex.recovery import TAMVRecovery


class Provider:
    idempotent = True

    def __init__(self):
        self.data = {}
        self.effects = 0

    def lookup(self, operation_id):
        return operation_id in self.data, self.data.get(operation_id)

    def execute(self, operation_id, payload):
        if operation_id not in self.data:
            self.effects += 1
            self.data[operation_id] = {"ok": payload}
        return self.data[operation_id]


class TAMVOnexTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = self.tmp.name + "/tamv.db"
        self.connect()
        self.p = Provider()
        self.op = self.r.enqueue("tenant", "workflow", "step", {"safe": "x"}, "did:tamv:user")

    def connect(self):
        self.conn = sqlite3.connect(self.path, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.signer = Ed25519Signer()
        self.r = TAMVRecovery(self.conn, self.signer)

    def tearDown(self):
        self.conn.close()
        self.tmp.cleanup()

    def test_stable_operation_id(self):
        self.assertEqual(
            stable_operation_id("tenant", "workflow", "step", {"safe": "x"}, "did:tamv:user"),
            self.op,
        )

    def test_crash_restart_does_not_duplicate_effect(self):
        with self.assertRaises(SystemExit):
            self.r.run(self.op, self.p, lease=0, crash=True)
        self.conn.close()
        self.connect()
        self.r.run(self.op, self.p)
        self.assertEqual(self.p.effects, 1)
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM outbox").fetchone()[0], 1)

    def test_hash_chain_and_merkle_root(self):
        self.r.run(self.op, self.p)
        self.assertTrue(self.r.log.verify_chain())
        self.assertIsNotNone(self.r.log.merkle_root())

    def test_event_signature_verifies(self):
        self.r.run(self.op, self.p)
        row = self.conn.execute("SELECT * FROM events").fetchone()
        from tamv_onex.events import Event
        event = Event(
            row["event_id"], row["kind"], row["tenant_id"], row["workflow_id"],
            row["step_id"], json.loads(row["payload"]), row["actor_did"],
            row["previous_hash"], row["timestamp"], row["signature"],
        )
        body = {key: value for key, value in event.to_dict().items() if key != "signature"}
        body["signature"] = ""
        from tamv_onex.events import canonical
        self.assertTrue(Ed25519Signer.verify(self.signer.public_hex(), canonical(body), row["signature"]))

    def test_uncertain_non_idempotent_effect_is_not_retried(self):
        self.p.idempotent = False
        self.conn.execute("UPDATE operations SET state='running' WHERE operation_id=?", (self.op,))
        with self.assertRaises(RuntimeError):
            self.r.run(self.op, self.p)
        self.assertEqual(self.p.effects, 0)

    def test_compensation_requires_authorization_and_confirmed_effect(self):
        with self.assertRaises(PermissionError):
            self.r.compensate(self.op, {}, approved=False)
        self.r.run(self.op, self.p)
        compensation_id = self.r.compensate(self.op, {"undo": True}, approved=True)
        self.r.run(compensation_id, self.p)
        self.assertEqual(self.p.effects, 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
