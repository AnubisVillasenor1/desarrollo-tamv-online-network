import tempfile,unittest
from pathlib import Path
from tamv.security import Security
from tamv.accounts import Account,InstallRegistry
from tamv.inline import enter_inline_command
class Tests(unittest.TestCase):
 def test_key(self):
  s=Security(b'x'*32);kid,token,verifier=s.issue();self.assertTrue(s.check(token,verifier));self.assertFalse(s.check(token+'x',verifier))
 def test_ticket(self):
  s=Security(b'x'*32);ticket=s.ticket({'owner':'a','tenant':'t','scopes':['events.read']});self.assertEqual(s.parse_ticket(ticket)['tenant'],'t');self.assertIsNone(s.parse_ticket(ticket+'x'))
 def test_account_switch(self):
  with tempfile.TemporaryDirectory() as d:
   r=InstallRegistry(Path(d)/'cloud_install_accounts.json');a=Account('u','org','u|org');g=r.observe('default',a);r.settle('default',a,g);self.assertTrue(r.owns('default','u:org'));r.observe('default',None);self.assertIsNone(r.settle('default',a,g));self.assertFalse(r.is_current('default',a,g))
 def test_inline(self):
  class Buffer:
   def reset(self,**kwargs):self.cleared=True
  class App:
   def __init__(self):self.current_buffer=Buffer();self.invalidated=False
   def invalidate(self):self.invalidated=True
  class Event:
   def __init__(self):self.app=App()
  class CLI:
   def _should_handle_model_command_inline(self,t,has_images=False):return t=='/model'
   def process_command(self,t):self.text=t;return True
  c=CLI();e=Event();self.assertTrue(enter_inline_command(c,e,'/model',False));self.assertTrue(e.app.invalidated)
if __name__=='__main__':unittest.main()
