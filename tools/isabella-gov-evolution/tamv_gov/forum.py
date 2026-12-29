from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical
from .crypto import Ed25519Signer

class ForumTracker:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS forum_participation("
            "participation_id TEXT PRIMARY KEY, forum TEXT NOT NULL, status TEXT NOT NULL,"
            "deadline TEXT, created_at TEXT NOT NULL, signature TEXT);"
        )
    def register(self, tenant_id, participation_id, forum, status, deadline, actor_did):
        event = GovEvent(event_id=participation_id, kind="forum.registered", tenant_id=tenant_id,
            payload={"forum":forum,"status":status,"deadline":deadline},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO forum_participation VALUES(?,?,?,?,?,?)",
            (participation_id, forum, status, deadline, datetime.now(timezone.utc).isoformat(), event.signature))
        return participation_id
    def upcoming(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM forum_participation WHERE status IN ('registered','pending')").fetchall()]
