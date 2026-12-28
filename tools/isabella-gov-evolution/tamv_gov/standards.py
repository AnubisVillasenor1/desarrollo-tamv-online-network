from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical
from .crypto import Ed25519Signer

class StandardsRegistry:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS standards("
            "standard_id TEXT PRIMARY KEY, source TEXT NOT NULL, title TEXT NOT NULL,"
            "status TEXT NOT NULL, gap TEXT, created_at TEXT NOT NULL, signature TEXT);"
        )
    def register(self, tenant_id, standard_id, source, title, status, gap, actor_did):
        event = GovEvent(event_id=standard_id, kind="standard.registered", tenant_id=tenant_id,
            payload={"source":source,"title":title,"status":status,"gap":gap},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO standards VALUES(?,?,?,?,?,?,?)",
            (standard_id, source, title, status, gap, datetime.now(timezone.utc).isoformat(), event.signature))
        return standard_id
    def gaps(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM standards WHERE gap IS NOT NULL AND gap != ''").fetchall()]
