from .events import GovLedger
from .crypto import Ed25519Signer
from .incidents import IncidentRegistry
from .crown import CrownOffice
from .standards import StandardsRegistry
from .data import DataProvenance
from .capacity import CapacitySandbox
import json, datetime

class AuditReport:
    def __init__(self, conn, signer):
        self.conn = conn; self.signer = signer
        self.incidents = IncidentRegistry(conn, signer)
        self.crown = CrownOffice(conn, signer)
        self.standards = StandardsRegistry(conn, signer)
        self.data = DataProvenance(conn, signer)
        self.capacity = CapacitySandbox(conn, signer)
    def generate(self, tenant_id):
        return {
            "tenant_id": tenant_id,
            "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "chain_valid": self.incidents.log.verify_chain(),
            "merkle_root": self.incidents.log.merkle_root(),
            "risk_pulse": self.incidents.risk_pulse(),
            "heat_map": self.incidents.heat_map(),
            "crown_decisions": self.conn.execute("SELECT COUNT(*) FROM crown_decisions").fetchone()[0],
            "standards_gaps": self.standards.gaps(),
            "data_diversity": self.data.diversity_report(),
            "spanish_modules": self.capacity.spanish_modules(),
            "alc_alignment": self.capacity.alc_alignment(),
            "production_safe": False,
            "note": "Local reference audit. External independent audit required before PRODUCTION."
        }
