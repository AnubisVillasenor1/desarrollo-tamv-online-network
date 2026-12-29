import unittest,time
from tamv_cloud.registry import MachineRegistry
from tamv_cloud.passes import NativePasses
class TestNative(unittest.TestCase):
 def test_listing_reconcile_and_pass(self):
  listing=[{'id':'a','url':'https://a.example','status':'RUNNING'}]
  def provider(_):return list(listing)
  r=MachineRegistry(provider);r.hold('tenant');r.refresh('tenant');self.assertEqual(len(r.snapshot('tenant',False)['connections']),1)
  p=NativePasses(b'x'*32,r);t=p.mint('tenant','a','actor');self.assertEqual(p.verify(t,'a')['sub'],'actor')
  r.disconnect('tenant','a');self.assertRaises(PermissionError,p.mint,'tenant','a','actor')
  r.reconnect('tenant','a');self.assertEqual(len(r.snapshot('tenant',False)['connections']),1)
  r.detach('tenant');self.assertEqual(r.snapshot('tenant',False)['connections'],[])
 def test_failed_listing_preserves(self):
  broken=[False]
  def provider(_):
   if broken[0]:raise OSError('down')
   return [{'id':'a','url':'https://a.example','status':'RUNNING'}]
  r=MachineRegistry(provider);r.hold('t');r.refresh('t');broken[0]=True;r.refresh('t');self.assertEqual(len(r.snapshot('t',False)['machines']),1)
if __name__=='__main__':unittest.main()
