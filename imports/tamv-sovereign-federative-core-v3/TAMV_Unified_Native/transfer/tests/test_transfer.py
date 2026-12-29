import tempfile,unittest
from pathlib import Path
from tamv_transfer.core import TransferCore,TransferError
class TransferTests(unittest.TestCase):
 def test_copy_replace_undo_and_encryption(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);src=root/'source';(src/'alpha').mkdir(parents=True);(src/'alpha'/'data.txt').write_text('alpha');(src/'alpha'/'auth.json').write_text('secret')
   core=TransferCore(root/'dest',b'k'*32)
   r=core.transfer(src);self.assertEqual(core.list_agents(),['alpha']);self.assertFalse((core.agents/'alpha'/'auth.json').exists())
   (src/'beta').mkdir();(src/'beta'/'data.txt').write_text('beta')
   r2=core.transfer(src,only=['beta']);self.assertEqual(core.list_agents(),['alpha','beta'])
   r3=core.transfer(src,only=['beta'],replace=True);self.assertEqual(core.list_agents(),['beta']);core.undo(r3.transfer_id);self.assertEqual(core.list_agents(),['alpha','beta'])
   self.assertNotIn(b'alpha', (core.backups/f'{r.backup}.json').read_bytes())
 def test_collision(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);s=p/'src';(s/'a').mkdir(parents=True);c=TransferCore(p/'home',b'k'*32);c.transfer(s)
   with self.assertRaises(TransferError):c.transfer(s)
if __name__=='__main__':unittest.main()
