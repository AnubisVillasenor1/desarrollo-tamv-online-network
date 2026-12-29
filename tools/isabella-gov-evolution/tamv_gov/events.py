from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
import hashlib, json

def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()

def sha256(data): return hashlib.sha256(data).hexdigest()
def sha3_512(data): return hashlib.sha3_512(data).hexdigest()

@dataclass
class GovEvent:
    event_id: str
    kind: str
    tenant_id: str
    payload: dict
    actor_did: str
    previous_hash: str
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    signature: str = ""
    def digest(self):
        body = {k: v for k, v in asdict(self).items() if k != "signature"}
        return sha256(canonical(body))
    def to_dict(self): return asdict(self)

class GovLedger:
    def __init__(self, conn):
        self.conn = conn
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS gov_events("
            "event_id TEXT PRIMARY KEY, kind TEXT NOT NULL, tenant_id TEXT NOT NULL,"
            "payload TEXT NOT NULL, actor_did TEXT NOT NULL, previous_hash TEXT NOT NULL,"
            "digest TEXT NOT NULL, timestamp TEXT NOT NULL, signature TEXT NOT NULL DEFAULT '');"
            "CREATE TABLE IF NOT EXISTS merkle_roots(root TEXT PRIMARY KEY, count INTEGER NOT NULL, created_at TEXT NOT NULL);"
        )
    def append(self, event):
        if self.conn.execute("SELECT 1 FROM gov_events WHERE event_id=?", (event.event_id,)).fetchone():
            raise ValueError("duplicate event_id")
        last = self.conn.execute("SELECT digest FROM gov_events ORDER BY rowid DESC LIMIT 1").fetchone()
        event.previous_hash = last[0] if last else "0"*64
        digest = event.digest()
        self.conn.execute("INSERT INTO gov_events VALUES(?,?,?,?,?,?,?,?,?)",
            (event.event_id, event.kind, event.tenant_id, json.dumps(event.payload, sort_keys=True, separators=(",",":")),
             event.actor_did, event.previous_hash, digest, event.timestamp, event.signature))
        return digest
    def verify_chain(self):
        prev = "0"*64
        for row in self.conn.execute("SELECT * FROM gov_events ORDER BY rowid"):
            if row["previous_hash"] != prev: return False
            e = GovEvent(row["event_id"], row["kind"], row["tenant_id"], json.loads(row["payload"]),
                         row["actor_did"], row["previous_hash"], row["timestamp"], row["signature"])
            if e.digest() != row["digest"]: return False
            prev = row["digest"]
        return True
    def merkle_root(self):
        digests = [r[0] for r in self.conn.execute("SELECT digest FROM gov_events ORDER BY rowid")]
        if not digests: return None
        level = digests[:]
        while len(level) > 1:
            if len(level) % 2: level.append(level[-1])
            level = [sha256((level[i]+level[i+1]).encode()) for i in range(0, len(level), 2)]
        root = level[0]
        self.conn.execute("INSERT OR IGNORE INTO merkle_roots VALUES(?,?,?)", (root, len(digests), datetime.now(timezone.utc).isoformat()))
        return root
