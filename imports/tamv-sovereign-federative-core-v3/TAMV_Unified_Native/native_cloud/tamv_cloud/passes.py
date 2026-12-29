"""Short-lived signed audience tickets, not Nous OAuth token exchange."""
import base64,hashlib,hmac,json,secrets,threading,time

def enc(b):return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
def dec(s):return base64.urlsafe_b64decode(s+'='*(-len(s)%4))

class NativePasses:
 def __init__(self,key,registry):
  if len(key)<32:raise ValueError('KEY_TOO_SHORT')
  self.key=key;self.registry=registry;self.lock=threading.RLock();self.cache={}
 def mint(self,account,machine_id,actor,background=False,rejected=''):
  with self.registry.lock:
   if account not in self.registry.active_accounts:raise PermissionError('ACCOUNT_NOT_HELD')
   listing=self.registry.listings.get(account)
   if listing is None or listing.listed_at is None or time.time()-listing.listed_at>60:raise PermissionError('LISTING_NOT_FRESH')
   machine=next((m for m in listing.machines if m['id']==machine_id),None)
   if not machine or machine_id==self.registry.self_id:raise PermissionError('INVALID_TARGET')
   if background and machine.get('status')!='RUNNING':raise PermissionError('MACHINE_ASLEEP')
   row=next((n for n in self.registry.nodes.values() if n.get('account')==account and n.get('machine_id')==machine_id),None)
   if not row or row['url']!=machine['url']:raise PermissionError('MOVED_TARGET')
  slot=(account,machine_id,actor)
  with self.lock:
   old=self.cache.get(slot)
   if old and old[1]>time.time()+60 and old[0]!=rejected:return old[0]
   payload=enc(json.dumps({'iss':'tamv','aud':'agent:'+machine_id,'sub':actor,'tenant':account,'exp':int(time.time()+300),'nonce':secrets.token_hex(16)},separators=(',',':')).encode())
   token=payload+'.'+enc(hmac.new(self.key,payload.encode(),hashlib.sha256).digest())
   self.cache[slot]=(token,time.time()+300);return token
 def verify(self,token,machine_id):
  try:
   payload,signature=token.split('.')
   if not hmac.compare_digest(enc(hmac.new(self.key,payload.encode(),hashlib.sha256).digest()),signature):return None
   obj=json.loads(dec(payload));return obj if obj.get('aud')=='agent:'+machine_id and obj.get('exp',0)>time.time() else None
  except (ValueError,KeyError,TypeError):return None
