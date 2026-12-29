from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical
from .crypto import Ed25519Signer

class DataProvenance:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS data_assets("
            "asset_id TEXT PRIMARY KEY, source TEXT NOT NULL, consent TEXT NOT NULL,"
            "language TEXT NOT NULL, diversity_score REAL, created_at TEXT NOT NULL, signature TEXT);"
        )
    def register(self, tenant_id, asset_id, source, consent, language, diversity_score, actor_did):
        event = GovEvent(event_id=asset_id, kind="data.registered", tenant_id=tenant_id,
            payload={"source":source,"consent":consent,"language":language,"diversity_score":diversity_score},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO data_assets VALUES(?,?,?,?,?,?,?)",
            (asset_id, source, consent, language, diversity_score, datetime.now(timezone.utc).isoformat(), event.signature))
        return asset_id
    def diversity_report(self):
        return [dict(r) for r in self.conn.execute("SELECT language, COUNT(*) as c, AVG(diversity_score) as avg FROM data_assets GROUP BY language").fetchall()]
