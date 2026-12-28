import unittest, sqlite3, tempfile
from tamv_gov.incidents import IncidentRegistry
from tamv_gov.crown import CrownOffice
from tamv_gov.standards import StandardsRegistry
from tamv_gov.data import DataProvenance
from tamv_gov.capacity import CapacitySandbox
from tamv_gov.audit import AuditReport
from tamv_gov.forum import ForumTracker
from tamv_gov.crypto import Ed25519Signer

class GovTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.conn = sqlite3.connect(self.tmp.name + "/gov.db", isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.signer = Ed25519Signer()
        self.inc = IncidentRegistry(self.conn, self.signer)
        self.crown = CrownOffice(self.conn, self.signer)
        self.std = StandardsRegistry(self.conn, self.signer)
        self.data = DataProvenance(self.conn, self.signer)
        self.cap = CapacitySandbox(self.conn, self.signer)
        self.audit = AuditReport(self.conn, self.signer)
        self.forum = ForumTracker(self.conn, self.signer)
    def tearDown(self):
        self.conn.close(); self.tmp.cleanup()
    def test_incident_report_and_pulse(self):
        self.inc.report("t","bias",4,18,["marginalized"],"open","DENY","did:tamv:user")
        pulse = self.inc.risk_pulse()
        self.assertTrue(any(r["taxonomy"]=="bias" for r in pulse))
    def test_crown_fail_closed(self):
        result = self.crown.fail_closed("t","action","did:tamv:user","unsafe")
        self.assertEqual(result["verdict"],"DENY")
    def test_standards_gap(self):
        self.std.register("t","iso42001","ISO","AI Management","voluntary","no enforcement","did:tamv:user")
        self.assertTrue(len(self.std.gaps())>0)
    def test_data_diversity(self):
        self.data.register("t","a1","src","granted","es",0.8,"did:tamv:user")
        self.assertTrue(len(self.data.diversity_report())>0)
    def test_spanish_and_alc(self):
        self.cap.register("t","m1","Curso IA","es","SDG4",4,"did:tamv:user")
        self.assertTrue(len(self.cap.spanish_modules())>0)
        self.assertTrue(len(self.cap.alc_alignment())>0)
    def test_audit_report(self):
        self.inc.report("t","bias",4,18,["marginalized"],"open","DENY","did:tamv:user")
        report = self.audit.generate("t")
        self.assertTrue(report["chain_valid"])
        self.assertFalse(report["production_safe"])
    def test_forum_registration(self):
        self.forum.register("t","p1","UN Global Dialogue","registered","2027-05-04","did:tamv:user")
        self.assertTrue(len(self.forum.upcoming())>0)
if __name__ == "__main__":
    unittest.main(verbosity=2)
