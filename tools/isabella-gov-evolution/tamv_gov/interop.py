from .events import GovLedger
from .crypto import Ed25519Signer
import json

class InteropExporter:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer
    def export_incidents(self, tenant_id):
        rows = self.conn.execute("SELECT * FROM incidents WHERE tenant_id IS NULL OR tenant_id=?", (tenant_id,)).fetchall()
        return [dict(r) for r in rows]
    def export_crown_decisions(self, tenant_id):
        rows = self.conn.execute("SELECT * FROM crown_decisions").fetchall()
        return [dict(r) for r in rows]
    def export_standards(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM standards").fetchall()]
    def export_data_assets(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM data_assets").fetchall()]
    def export_learning_modules(self):
        return [dict(r) for r in self.conn.execute("SELECT * FROM learning_modules").fetchall()]
