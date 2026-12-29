from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical, sha256
from .crypto import Ed25519Signer

class CrownOffice:
    """CROWN decide, no ejecuta. Coordina y registra."""
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS crown_decisions("
            "decision_id TEXT PRIMARY KEY, action TEXT NOT NULL, actor_did TEXT NOT NULL,"
            "identity TEXT NOT NULL, authority TEXT NOT NULL, policy TEXT NOT NULL,"
            "evidence TEXT NOT NULL, safety TEXT NOT NULL, verdict TEXT NOT NULL,"
            "override_human TEXT, created_at TEXT NOT NULL);"
        )
    def decide(self, tenant_id, action, actor_did, identity, authority, policy, evidence, safety, override_human=None):
        verdict = "ALLOW" if all([identity, authority, policy, evidence, safety]) else "DENY"
        decision_id = sha256(canonical({"a":action,"actor":actor_did,"v":verdict}))[:32]
        event = GovEvent(event_id=decision_id, kind="crown.decision", tenant_id=tenant_id,
            payload={"action":action,"verdict":verdict,"identity":identity,"authority":authority,
                     "policy":policy,"evidence":evidence,"safety":safety,"override_human":override_human},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO crown_decisions VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            (decision_id, action, actor_did, identity, authority, policy, evidence, safety, verdict, override_human,
             datetime.now(timezone.utc).isoformat()))
        return {"decision_id":decision_id,"verdict":verdict}
    def fail_closed(self, tenant_id, action, actor_did, reason):
        return self.decide(tenant_id, action, actor_did, identity=False, authority=False, policy=False, evidence=False, safety=False, override_human=reason)
