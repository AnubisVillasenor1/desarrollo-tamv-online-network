import tempfile,unittest
from pathlib import Path
from tamv.core import Core,Forbidden
class MVP(unittest.TestCase):
 def test_identity_lineage_search_audit(self):
  with tempfile.TemporaryDirectory() as d:
   c=Core(Path(d)/'db.sqlite',b'a'*32);key=c.issue('tamv','edwin',['docs.read','docs.write','audit.read']);actor=c.auth(key['api_key'])
   a=c.create_doc(actor,'F7','Historia del patrimonio de Real del Monte');b=c.create_doc(actor,'F7','Resumen del patrimonio',a['id'])
   self.assertEqual(b['kind'],'DERIVED');self.assertEqual(b['parent'],a['id']);self.assertTrue(c.verify_doc(actor,a['id'])['valid']);self.assertTrue(c.search(actor,'patrimonio'));self.assertTrue(c.verify_audit())
   other=c.auth(c.issue('other','reader',['docs.read'])['api_key']);self.assertEqual(c.search(other,'patrimonio'),[])
   c.close()
 def test_tamper(self):
  with tempfile.TemporaryDirectory() as d:
   c=Core(Path(d)/'db.sqlite',b'a'*32);actor=c.auth(c.issue('t','s',['docs.read','docs.write'])['api_key']);doc=c.create_doc(actor,'F1','original');c.db.execute('UPDATE docs SET content=? WHERE id=?',('changed',doc['id']));self.assertFalse(c.verify_doc(actor,doc['id'])['valid']);c.close()
if __name__=='__main__':unittest.main()
