import tempfile,unittest
from pathlib import Path
from tamv_evidence import gate,append_event,verify_chain,manifest
class TestEvidence(unittest.TestCase):
 def test_deny_by_default(self):self.assertFalse(gate()['allowed'])
 def test_allow_only_all(self):self.assertTrue(gate(True,True,True,True,True)['allowed'])
 def test_chain_tamper(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp)/'events.jsonl';append_event(p,{'test':1});append_event(p,{'test':2})
   self.assertEqual(verify_chain(p)['count'],2)
   p.write_text(p.read_text().replace('"test": 1','"test": 9'))
   self.assertFalse(verify_chain(p)['valid'])
 def test_manifest(self):
  with tempfile.TemporaryDirectory() as tmp:
   (Path(tmp)/'a.txt').write_text('hola')
   self.assertEqual(manifest(tmp)['count'],1)
if __name__=='__main__':unittest.main()
