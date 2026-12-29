import tempfile,unittest,sqlite3
from pathlib import Path
from tamv_federative.core import *
class RuntimeTests(unittest.TestCase):
 def test_hot_cold_and_crown(self):
  with tempfile.TemporaryDirectory() as d:
   r=FederativeRuntime(Path(d)/'book.db',b'k'*32)
   p=Principal('isabella','F1',frozenset({'infer'}))
   r.hot.register('execute',lambda x:{**x,'answer':'ok'})
   self.assertEqual(r.hyper.submit('turbo',p,'infer',{'question':'hi'}).result(timeout=5)['answer'],'ok')
   self.assertEqual(r.hyper.submit('batch',p,'infer',{'job':'index'}).result(timeout=5)['job'],'index')
   self.assertTrue(r.book.verify())
   with self.assertRaises(Denied):r.hyper.submit('guardian',p,'admin',{}).result(timeout=5)
   r.shutdown()
 def test_tamper_detection(self):
  with tempfile.TemporaryDirectory() as d:
   r=FederativeRuntime(Path(d)/'book.db',b'k'*32);r.book.append('F2','TEST',{'ok':True});self.assertTrue(r.book.verify())
   r.book.db.execute("UPDATE events SET payload='{}' WHERE seq=1");self.assertFalse(r.book.verify());r.shutdown()
if __name__=='__main__':unittest.main()
