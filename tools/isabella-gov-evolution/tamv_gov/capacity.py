from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical
from .crypto import Ed25519Signer

class CapacitySandbox:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS learning_modules("
            "module_id TEXT PRIMARY KEY, title TEXT NOT NULL, language TEXT NOT NULL,"
            "sdg TEXT, alc_relevance INTEGER, created_at TEXT NOT NULL, signature TEXT);"
        )
    def register(self, tenant_id, module_id, title, language, sdg, alc_relevance, actor_did):
        event = GovEvent(event_id=module_id, kind="capacity.registered", tenant_id=tenant_id,
            payload={"title":title,"language":language,"sdg":sdg,"alc_relevance":alc_relevance},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO learning_modules VALUES(?,?,?,?,?,?,?)",
            (module_id, title, language, sdg, alc_relevance, datetime.now(timezone.utc).isoformat(), event.signature))
        return module_id
    def spanish_modules(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM learning_modules WHERE language='es'").fetchall()]
    def alc_alignment(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM learning_modules WHERE alc_relevance>=3").fetchall()]
