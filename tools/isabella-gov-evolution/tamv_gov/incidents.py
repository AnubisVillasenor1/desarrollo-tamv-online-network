from datetime import datetime, timezone
import json
from .events import GovEvent, GovLedger, canonical, sha256
from .crypto import Ed25519Signer

TAXONOMY = [
    "information_integrity","malicious_use","bias","human_rights",
    "unintended_autonomy","multi_agent","privacy","security",
    "environmental","labor_displacement","concentration","transparency",
    "accountability","safety"
]

class IncidentRegistry:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer; self.log = GovLedger(conn)
        conn.executescript(
            "CREATE TABLE IF NOT EXISTS incidents("
            "incident_id TEXT PRIMARY KEY, taxonomy TEXT NOT NULL, severity INTEGER NOT NULL,"
            "horizon_months INTEGER NOT NULL, vulnerable_groups TEXT NOT NULL, status TEXT NOT NULL,"
            "crown_decision TEXT, created_at TEXT NOT NULL, digest TEXT);"
        )
    def report(self, tenant_id, taxonomy, severity, horizon_months, vulnerable_groups, status, crown_decision, actor_did):
        if taxonomy not in TAXONOMY: raise ValueError("invalid taxonomy")
        if not 1 <= severity <= 5: raise ValueError("severity must be 1-5")
        incident_id = sha256(canonical({"t":tenant_id,"tax":taxonomy,"sev":severity,"h":horizon_months,"ts":status}))[:32]
        event = GovEvent(event_id=incident_id, kind="incident.reported", tenant_id=tenant_id,
            payload={"taxonomy":taxonomy,"severity":severity,"horizon_months":horizon_months,
                     "vulnerable_groups":vulnerable_groups,"status":status,"crown_decision":crown_decision},
            actor_did=actor_did, previous_hash="0"*64)
        event.signature = self.signer.sign(canonical(event.to_dict()))
        digest = self.log.append(event)
        self.conn.execute("INSERT OR IGNORE INTO incidents VALUES(?,?,?,?,?,?,?,?,?)",
            (incident_id, taxonomy, severity, horizon_months, json.dumps(vulnerable_groups), status, crown_decision,
             datetime.now(timezone.utc).isoformat(), digest))
        return incident_id
    def risk_pulse(self, horizon_months=18):
        rows = self.conn.execute("SELECT taxonomy, severity, COUNT(*) as c FROM incidents WHERE horizon_months<=? GROUP BY taxonomy, severity", (horizon_months,)).fetchall()
        return [dict(r) for r in rows]
    def heat_map(self):
        rows = self.conn.execute("SELECT taxonomy, severity, COUNT(*) as c FROM incidents GROUP BY taxonomy, severity").fetchall()
        return [dict(r) for r in rows]
